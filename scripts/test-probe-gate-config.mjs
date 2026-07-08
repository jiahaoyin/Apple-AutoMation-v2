#!/usr/bin/env node
import assert from "node:assert/strict";

import { shouldRunProbeGate, assertProbeGatePassed, probeGateUrl } from "./lib/probe-gate.js";

assert.equal(shouldRunProbeGate({ probeBase: null, formal: false }), false);
assert.equal(shouldRunProbeGate({ probeBase: "https://probe.example.com", formal: false }), true);
assert.throws(() => shouldRunProbeGate({ probeBase: null, formal: true }), /PROBE_BASE/);
assert.equal(
  probeGateUrl({ probeBase: "https://probe.example.com/", sessionId: "abc", engine: "chrome", requireBehavior: true, minProbeScore: 80 }),
  "https://probe.example.com/api/sessions/abc/gate?engine=chrome&requireBehavior=1&minProbeScore=80"
);
assert.deepEqual(assertProbeGatePassed({ passed: true, links: { dashboard: "https://probe/session/abc" } }), { dashboardUrl: "https://probe/session/abc" });
assert.throws(
  () => assertProbeGatePassed({ passed: false, blockers: [{ id: "nav.webdriver", detail: "webdriver=true" }], links: { dashboard: "u" } }),
  /nav\.webdriver.*webdriver=true.*u/s
);

console.log("probe gate config tests passed");
