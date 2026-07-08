#!/usr/bin/env node
import assert from "node:assert/strict";

import { create2FAStateMachine } from "./lib/mac-2fa/state.js";

const sm = create2FAStateMachine();
sm.recordOldCode({ code: "111111", windowId: 1 });
assert.equal(sm.observeCodeWindow({ code: "222222", raw: "222 222", windowId: 2, at: 10 }).accepted, false);
assert.equal(sm.state, "WaitingAllow");

sm.observeAllowDialog({ windowId: 9, at: 20 });
sm.confirmAllow({ strategy: "manual", at: 30 });
assert.equal(sm.state, "AllowConfirmed");
assert.equal(sm.observeCodeWindow({ code: "111111", raw: "111 111", windowId: 3, at: 40 }).accepted, false);
assert.equal(sm.observeCodeWindow({ code: "333333", raw: "333333", windowId: 4, at: 41 }).accepted, false);

let first = sm.observeCodeWindow({ code: "444444", raw: "444 444", windowId: 4, at: 42 });
assert.deepEqual(first, { accepted: false, reason: "unstable", stableHits: 1 });
let second = sm.observeCodeWindow({ code: "444444", raw: "444 444", windowId: 4, at: 43 });
assert.deepEqual(second, { accepted: true, code: "444444", raw: "444 444", windowId: 4 });
assert.equal(sm.state, "CodeStable");

sm.dismissCodeWindow({ at: 44 });
assert.equal(sm.state, "CodeDismissed");
assert.equal(sm.code, "444444");
assert(sm.events.length >= 6);

console.log("2fa state machine tests passed");
