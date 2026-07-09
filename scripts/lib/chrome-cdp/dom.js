function unwrapRuntimeValue(result) {
  const value = result?.result?.value;
  return value == null ? null : value;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function evaluateJson(client, sessionId, expression) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId);
  const value = unwrapRuntimeValue(result);
  if (typeof value !== "string") return value;
  return JSON.parse(value);
}

export async function waitForPageReady(client, sessionId, options = {}) {
  const timeoutMs = options.timeoutMs ?? 45_000;
  const pollMs = options.pollMs ?? 250;
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    const result = await client.send("Runtime.evaluate", {
      expression: 'JSON.stringify({ readyState: document.readyState, url: location.href, title: document.title })',
      awaitPromise: true,
      returnByValue: true,
    }, sessionId);
    const value = unwrapRuntimeValue(result);
    last = typeof value === "string" ? JSON.parse(value) : value;
    if (last?.readyState === "interactive" || last?.readyState === "complete") return last;
    await sleep(pollMs);
  }
  throw new Error(`页面加载等待超时: ${last?.url ?? "unknown"}`);
}

export async function queryVisibleElement(client, sessionId, selectors) {
  const expression = `JSON.stringify((function queryVisibleElement() {
    const selectors = ${JSON.stringify(selectors)};
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      const opacity = parseFloat(style.opacity || "1");
      return rect.width > 2 && rect.height > 2 && rect.bottom > 0 && rect.right > 0 &&
        rect.top < window.innerHeight && rect.left < window.innerWidth &&
        style.display !== "none" && style.visibility !== "hidden" && opacity > 0.1 &&
        !el.disabled && el.tabIndex !== -1;
    };
    const collectRoots = (root, seen = new Set()) => {
      if (!root || seen.has(root)) return [];
      seen.add(root);
      const roots = [root];
      const nodes = root.querySelectorAll ? Array.from(root.querySelectorAll("*")) : [];
      for (const node of nodes) {
        if (node.shadowRoot) roots.push(...collectRoots(node.shadowRoot, seen));
      }
      return roots;
    };
    const roots = collectRoots(document);
    for (const frame of Array.from(document.querySelectorAll("iframe"))) {
      try {
        if (frame.contentDocument) roots.push(...collectRoots(frame.contentDocument));
      } catch (_) {}
    }
    for (const root of roots) {
      for (const selector of selectors) {
        const candidates = Array.from(root.querySelectorAll(selector));
        const el = candidates.find(visible);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        return {
          found: true,
          selector,
          value: el.value || "",
          text: (el.innerText || el.textContent || "").trim(),
          box: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        };
      }
    }
    return { found: false };
  })())`;
  return evaluateJson(client, sessionId, expression);
}

export async function waitForVisibleElement(client, sessionId, selectors, options = {}) {
  const timeoutMs = options.timeoutMs ?? 45_000;
  const pollMs = options.pollMs ?? 300;
  const label = options.label ?? selectors.join(", ");
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await queryVisibleElement(client, sessionId, selectors);
    if (last?.found) return last;
    await sleep(pollMs);
  }
  throw new Error(`未找到 ${label}（等待 ${timeoutMs}ms，最后结果: ${JSON.stringify(last)}）`);
}

export async function readInputValue(client, sessionId, selector) {
  const expression = `(function readInputValue() {
    const collectRoots = (root, seen = new Set()) => {
      if (!root || seen.has(root)) return [];
      seen.add(root);
      const roots = [root];
      const nodes = root.querySelectorAll ? Array.from(root.querySelectorAll("*")) : [];
      for (const node of nodes) {
        if (node.shadowRoot) roots.push(...collectRoots(node.shadowRoot, seen));
      }
      return roots;
    };
    const roots = collectRoots(document);
    for (const frame of Array.from(document.querySelectorAll("iframe"))) {
      try { if (frame.contentDocument) roots.push(...collectRoots(frame.contentDocument)); } catch (_) {}
    }
    for (const root of roots) {
      const el = root.querySelector(${JSON.stringify(selector)});
      if (el) return String(el.value || "");
    }
    return "";
  })()`;
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId);
  return String(unwrapRuntimeValue(result) ?? "");
}

export function centerOfBox(box) {
  return {
    x: Math.round(box.x + box.width / 2),
    y: Math.round(box.y + box.height / 2),
  };
}
