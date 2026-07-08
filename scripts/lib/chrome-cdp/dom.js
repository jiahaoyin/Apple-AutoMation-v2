function unwrapRuntimeValue(result) {
  const value = result?.result?.value;
  return value == null ? null : value;
}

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
    for (const selector of selectors) {
      const candidates = Array.from(document.querySelectorAll(selector));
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
    return { found: false };
  })())`;
  return evaluateJson(client, sessionId, expression);
}

export async function readInputValue(client, sessionId, selector) {
  const expression = `(function readInputValue() {
    const el = document.querySelector(${JSON.stringify(selector)});
    return el ? String(el.value || "") : "";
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
