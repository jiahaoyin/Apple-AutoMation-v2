const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomBetween = (min, max) => min + Math.random() * (max - min);
const easeInOut = (t) => t * t * (3 - 2 * t);

let lastMouse = { x: 720, y: 450 };

function pointOnCubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function targetPoint(x, y, options) {
  const box = options.box;
  if (!box) return { x, y };
  return {
    x: Math.round(box.x + box.width * randomBetween(0.38, 0.62)),
    y: Math.round(box.y + box.height * randomBetween(0.38, 0.62)),
  };
}

export async function moveMouseHuman(client, sessionId, targetX, targetY, options = {}) {
  const steps = options.steps ?? Math.round(randomBetween(14, 24));
  const start = options.start ?? lastMouse;
  const end = { x: targetX, y: targetY };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const p1 = { x: start.x + dx * 0.35 + randomBetween(-35, 35), y: start.y + dy * 0.12 + randomBetween(-25, 25) };
  const p2 = { x: start.x + dx * 0.70 + randomBetween(-35, 35), y: start.y + dy * 0.88 + randomBetween(-25, 25) };
  for (let i = 1; i <= steps; i++) {
    const t = easeInOut(i / steps);
    const p = pointOnCubicBezier(start, p1, p2, end, t);
    await client.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: Math.round(p.x),
      y: Math.round(p.y),
    }, sessionId);
    if ((options.moveDelayMs ?? 8) > 0) await sleep(Math.round(randomBetween(4, options.moveDelayMs ?? 18)));
  }
  lastMouse = end;
}

export async function clickAt(client, sessionId, x, y, options = {}) {
  const pauseMs = options.pauseMs ?? Math.round(randomBetween(45, 130));
  const target = targetPoint(x, y, options);
  await moveMouseHuman(client, sessionId, target.x, target.y, options);
  await client.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: target.x,
    y: target.y,
    button: "left",
    clickCount: 1,
  }, sessionId);
  if (pauseMs > 0) await sleep(pauseMs);
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: target.x,
    y: target.y,
    button: "left",
    clickCount: 1,
  }, sessionId);
}

export async function typeText(client, sessionId, text, options = {}) {
  const min = options.delayMinMs ?? 45;
  const max = options.delayMaxMs ?? 130;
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
    if (max > 0) await sleep(Math.round(randomBetween(min, max)));
  }
}
