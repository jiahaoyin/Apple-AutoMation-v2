#!/usr/bin/env node
import assert from "node:assert/strict";

import { waitForMac2FACode } from "./lib/mac-2fa/actor.js";

const calls = [];
let readCount = 0;
const mac = {
  async snapshotVisibleCodes() { calls.push("snapshot"); return [{ code: "111111", raw: "111 111", windowId: 1 }]; },
  async dismissStaleCodes() { calls.push("dismissStale"); },
  async waitForAllowDialog() { calls.push("waitAllow"); return { windowId: 9 }; },
  async clickAllow() { calls.push("clickAllow"); return { strategy: "return" }; },
  async readCodeWindow() {
    calls.push("readCode");
    readCount += 1;
    if (readCount === 1) return { code: "111111", raw: "111 111", windowId: 2 };
    return { code: "222222", raw: "222 222", windowId: 3 };
  },
  async dismissCodeWindow() { calls.push("dismissCode"); },
};

const result = await waitForMac2FACode({ mac, timeoutMs: 1000, pollMs: 1 });
assert.equal(result.code, "222222");
assert.equal(result.raw, "222 222");
assert.deepEqual(calls, ["snapshot", "dismissStale", "waitAllow", "clickAllow", "readCode", "readCode", "readCode", "dismissCode"]);
assert(result.events.some((event) => event.type === "code_rejected" && event.reason === "old_code"));

console.log("2fa actor tests passed");
