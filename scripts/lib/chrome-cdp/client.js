const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function socketOpenState(WebSocketImpl) {
  return WebSocketImpl?.OPEN ?? 1;
}

export class ChromeCdpClient {
  constructor(wsUrl, options = {}) {
    this.wsUrl = wsUrl;
    this.ws = options.socket ?? null;
    this.WebSocketImpl = options.WebSocketImpl ?? WebSocket;
    this.timeoutMs = options.timeoutMs ?? 120_000;
    this.connectTimeoutMs = options.connectTimeoutMs ?? 2_000;
    this.connectRetryDelayMs = options.connectRetryDelayMs ?? 250;
    this.maxConnectAttempts = options.maxConnectAttempts ?? 20;
    this.nextId = 0;
    this.pending = new Map();
    if (this.ws) this.installMessageHandler();
  }

  installMessageHandler() {
    const onMessage = (data) => this.handleMessage(data);
    if (typeof this.ws.addEventListener === "function") {
      this.ws.addEventListener("message", (event) => onMessage(event.data));
    } else if (typeof this.ws.on === "function") {
      this.ws.on("message", onMessage);
    } else {
      this.ws.onmessage = (event) => onMessage(event.data);
    }
  }

  connectOnce() {
    const ws = new this.WebSocketImpl(this.wsUrl);
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(value);
      };
      const timer = setTimeout(() => {
        try { ws.close?.(); } catch {}
        finish(reject, new Error(`CDP WebSocket connection timed out: ${this.wsUrl}`));
      }, this.connectTimeoutMs);
      ws.onopen = () => {
        this.ws = ws;
        finish(resolve, this);
      };
      ws.onerror = (err) => {
        try { ws.close?.(); } catch {}
        const detail = err?.message ? ` (${err.message})` : "";
        finish(reject, new Error(`CDP WebSocket connection failed: ${this.wsUrl}${detail}`));
      };
    });
  }

  async connect() {
    if (this.ws) return this;
    let lastError;
    for (let attempt = 1; attempt <= this.maxConnectAttempts; attempt++) {
      try {
        await this.connectOnce();
        this.installMessageHandler();
        return this;
      } catch (err) {
        lastError = err;
        if (attempt < this.maxConnectAttempts) await sleep(this.connectRetryDelayMs);
      }
    }
    throw new Error(
      `CDP WebSocket connection failed after ${this.maxConnectAttempts} attempts: ${this.wsUrl}. ` +
        `Chrome may not have finished opening its DevTools endpoint, or the profile is locked. ` +
        `Last error: ${lastError?.message ?? lastError}`
    );
  }

  handleMessage(data) {
    let msg;
    try {
      msg = typeof data === "string" ? JSON.parse(data) : JSON.parse(String(data));
    } catch {
      return;
    }
    if (msg.id == null || !this.pending.has(msg.id)) return;
    const pending = this.pending.get(msg.id);
    this.pending.delete(msg.id);
    clearTimeout(pending.timer);
    if (msg.error) {
      pending.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      return;
    }
    pending.resolve(msg.result ?? {});
  }

  send(method, params = {}, sessionId = undefined) {
    if (!this.ws || this.ws.readyState !== socketOpenState(this.WebSocketImpl)) {
      return Promise.reject(new Error("CDP WebSocket is not open"));
    }
    const id = ++this.nextId;
    const payload = { id, method };
    if (params && Object.keys(params).length > 0) payload.params = params;
    if (sessionId) payload.sessionId = sessionId;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async close() {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error("CDP client closed"));
      this.pending.delete(id);
    }
    if (this.ws && typeof this.ws.close === "function") this.ws.close();
    this.ws = null;
  }
}
