#!/usr/bin/env node
import assert from "node:assert/strict";
import { createMac2FASystemAdapter } from "./lib/mac-2fa/system-adapter.js";

const adapter = createMac2FASystemAdapter({ reportDir: "/tmp/report" });
for (const method of ["snapshotVisibleCodes", "dismissStaleCodes", "waitForAllowDialog", "clickAllow", "readCodeWindow", "dismissCodeWindow"]) {
  assert.equal(typeof adapter[method], "function");
}
console.log("2fa system adapter tests passed");
