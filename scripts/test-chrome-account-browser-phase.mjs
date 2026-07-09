#!/usr/bin/env node
import assert from "node:assert/strict";

import { runChromeAccountBrowserPhase } from "./lib/account-browser-flow.js";

let stopChromeCalled = false;
let stealthCalled = false;
let localProbeCalled = false;
const result = await runChromeAccountBrowserPhase({
  creds: { appleId: "user@example.com", password: "secret" },
  reportDir: "/tmp/report",
  browserConfig: { engine: "chrome", probeBase: null },
  deps: {
    async launchChrome() { return { wsUrl: "ws://test", process: { killed: false, kill() {} }, profileDir: "/tmp/profile" }; },
    ChromeCdpClient: class {
      constructor() { this.closed = false; }
      async connect() { return this; }
      async send() { return { result: { value: JSON.stringify({ signedIn: true, href: "https://account.apple.com/account/manage" }) } }; }
      async close() { this.closed = true; }
    },
    async attachToPageTarget() { return { sessionId: "s1", targetId: "t1", url: "about:blank" }; },
    createAdapter() {
      return {
        async openSignIn() {},
        async fillEmail() {},
        async submitEmail() {},
        async ensureRememberAccount() {},
        async fillPassword() {},
        async submitPassword() {},
        async waitFor2FAInput() {},
        async fill2FACode(code) { return { readback: code }; },
        async trustBrowserIfNeeded() {},
        async assertSession() { return { signedIn: true }; },
      };
    },
    createMacAdapter() {
      return {
        async snapshotVisibleCodes() { return []; },
        async dismissStaleCodes() {},
        async waitForAllowDialog() { return {}; },
        async clickAllow() { return { strategy: "fake" }; },
        async readCodeWindow() { return { code: "123456", raw: "123 456", windowId: 1 }; },
        async dismissCodeWindow() {},
      };
    },
    async stopChrome() { stopChromeCalled = true; },
    async runProbeGateCheck() { return { skipped: true }; },
    async runLocalProbeGate() { localProbeCalled = true; return { skipped: true }; },
    async applyChromeStealth() { stealthCalled = true; },
  },
});

assert.equal(result.success, true);
assert.equal(result.engine, "chrome");
assert.equal(result.session.signedIn, true);
assert.equal(result.twoFaCode, "123456");
assert.equal(result.browserKeptOpen, true);
assert.equal(stopChromeCalled, false);
assert.equal(stealthCalled, true);
assert.equal(localProbeCalled, true);

console.log("chrome account browser phase tests passed");
