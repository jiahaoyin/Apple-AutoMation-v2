#!/usr/bin/env node
import assert from "node:assert/strict";

import { createChromeAccountAdapter } from "./lib/chrome-account-adapter.js";

const calls = [];
const cdp = {
  async send(method, params, sessionId) {
    calls.push(["send", method, params, sessionId]);
    if (method === "Runtime.evaluate" && params.expression.includes("readInputValue")) {
      return { result: { value: "123456" } };
    }
    return {};
  },
};
const adapter = createChromeAccountAdapter({
  client: cdp,
  sessionId: "s1",
  signInUrl: "https://appleid.apple.com/sign-in",
  dom: {
    async queryVisibleElement(_client, sessionId, selectors) {
      calls.push(["query", sessionId, selectors]);
      return { found: true, selector: selectors[0], box: { x: 10, y: 10, width: 100, height: 30 } };
    },
    async readInputValue() { return "123456"; },
  },
  input: {
    async clickAt(_client, sessionId, x, y) { calls.push(["click", sessionId, x, y]); },
    async typeText(_client, sessionId, text) { calls.push(["type", sessionId, text]); },
  },
});

await adapter.openSignIn();
await adapter.fillEmail("u@example.com");
await adapter.submitEmail();
await adapter.fillPassword("secret");
await adapter.submitPassword();
await adapter.waitFor2FAInput();
const fill = await adapter.fill2FACode("123456");
assert.equal(fill.readback, "123456");
assert(calls.some((c) => c[1] === "Page.navigate"));
assert(calls.some((c) => c[0] === "type" && c[2] === "u@example.com"));
assert(calls.some((c) => c[0] === "type" && c[2] === "secret"));
assert(calls.some((c) => c[0] === "type" && c[2] === "123456"));

console.log("chrome account adapter tests passed");


const mismatchAdapter = createChromeAccountAdapter({
  client: cdp,
  sessionId: "s1",
  timing: { pollMs: 1, elementTimeoutMs: 10, thinkMinMs: 0, thinkMaxMs: 0 },
  dom: {
    async waitForVisibleElement(_client, _sessionId, selectors) {
      return { found: true, selector: selectors[0], box: { x: 1, y: 1, width: 20, height: 20 } };
    },
    async queryVisibleElement(_client, _sessionId, selectors) {
      return { found: true, selector: selectors[0], box: { x: 1, y: 1, width: 20, height: 20 } };
    },
    async readInputValue() { return "000000"; },
  },
  input: {
    async clickAt() {},
    async typeText() {},
  },
});
await assert.rejects(() => mismatchAdapter.fill2FACode("123456"), /2FA readback mismatch/);
