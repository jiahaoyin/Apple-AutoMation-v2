#!/usr/bin/env node
import assert from "node:assert/strict";

import { queryVisibleElement, readInputValue } from "./lib/chrome-cdp/dom.js";
import { clickAt, typeText } from "./lib/chrome-cdp/input.js";

class FakeClient {
  sent = [];
  async send(method, params = {}, sessionId) {
    this.sent.push({ method, params, sessionId });
    if (method === "Runtime.evaluate" && params.expression.includes("queryVisibleElement")) {
      return { result: { type: "string", value: JSON.stringify({ found: true, selector: "input", box: { x: 10, y: 20, width: 100, height: 30 }, value: "" }) } };
    }
    if (method === "Runtime.evaluate" && params.expression.includes("readInputValue")) {
      return { result: { type: "string", value: "abc" } };
    }
    return {};
  }
}

const client = new FakeClient();
const found = await queryVisibleElement(client, "session-1", ["#missing", "input"]);
assert.deepEqual(found, { found: true, selector: "input", box: { x: 10, y: 20, width: 100, height: 30 }, value: "" });
assert.equal(await readInputValue(client, "session-1", "input"), "abc");

const beforeClick = client.sent.length;
await clickAt(client, "session-1", 50, 60, { pauseMs: 0, steps: 8, box: { x: 0, y: 0, width: 100, height: 80 } });
const mouseEvents = client.sent.slice(beforeClick).filter((x) => x.method === "Input.dispatchMouseEvent");
assert(mouseEvents.filter((x) => x.params.type === "mouseMoved").length >= 8, "bezier mouse movement emits multiple move samples");
assert.deepEqual(mouseEvents.at(-2).params.type, "mousePressed");
assert.deepEqual(mouseEvents.at(-1).params.type, "mouseReleased");

await typeText(client, "session-1", "A1", { delayMs: 0 });
const keyEvents = client.sent.filter((x) => x.method === "Input.dispatchKeyEvent");
assert.equal(keyEvents.length, 4);
assert.equal(keyEvents[0].params.text, "A");
assert.equal(keyEvents[2].params.text, "1");

console.log("chrome cdp dom/input tests passed");
