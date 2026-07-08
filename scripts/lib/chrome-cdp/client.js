export class ChromeCdpClient {
  constructor(wsUrl, options = {}) {
    this.wsUrl = wsUrl;
    this.ws = options.socket ?? null;
    this.timeoutMs = options.timeoutMs ?? 120_000;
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

  async connect() {
    if (this.ws) return this;
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error(`CDP WebSocket connection failed: ${this.wsUrl}`));
    });
    this.installMessageHandler();
    return this;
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
    if (!this.ws || this.ws.readyState !== 1) {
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
