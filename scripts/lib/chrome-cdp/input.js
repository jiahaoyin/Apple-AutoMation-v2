const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function clickAt(client, sessionId, x, y, options = {}) {
  const pauseMs = options.pauseMs ?? 80;
  await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }, sessionId);
  await client.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x,
    y,
    button: "left",
    clickCount: 1,
  }, sessionId);
  if (pauseMs > 0) await sleep(pauseMs);
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x,
    y,
    button: "left",
    clickCount: 1,
  }, sessionId);
}

export async function typeText(client, sessionId, text, options = {}) {
  const delayMs = options.delayMs ?? 45;
  for (const char of String(text)) {
    await client.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      text: char,
      unmodifiedText: char,
      key: char,
    }, sessionId);
    await client.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      text: char,
      unmodifiedText: char,
      key: char,
    }, sessionId);
    if (delayMs > 0) await sleep(delayMs);
  }
}
