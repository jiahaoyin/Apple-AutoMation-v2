#!/usr/bin/env node
import assert from "node:assert/strict";
import { createChromeAccountAdapter } from "./lib/chrome-account-adapter.js";

const calls = [];
let queryCount = 0;
const adapter = createChromeAccountAdapter({
  client: {
    async send(method, params, sessionId) {
      calls.push(["send", method, params, sessionId]);
      if (method === "Runtime.evaluate" && params.expression.includes("document.readyState")) {
        return { result: { value: JSON.stringify({ readyState: "complete", url: "https://appleid.apple.com/sign-in" }) } };
      }
      return { result: { value: JSON.stringify({ signedIn: true, href: "https://account.apple.com/account/manage" }) } };
    },
  },
  sessionId: "s1",
  timing: { pollMs: 1, pageReadyTimeoutMs: 50, elementTimeoutMs: 50, thinkMinMs: 0, thinkMaxMs: 0 },
  dom: {
    async waitForPageReady() { calls.push(["ready"]); return { readyState: "complete" }; },
    async queryVisibleElement(_client, sessionId, selectors) {
      calls.push(["query", sessionId, selectors]);
      queryCount += 1;
      if (queryCount === 1) return { found: false };
      return { found: true, selector: selectors[0], box: { x: 10, y: 10, width: 100, height: 30 }, value: "" };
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
assert(calls.some((c) => c[0] === "ready"), "waits for page ready after navigation");
assert(queryCount >= 2, "polls for delayed email input");
assert(calls.some((c) => c[0] === "type" && c[2] === "u@example.com"));
console.log("chrome account wait tests passed");
