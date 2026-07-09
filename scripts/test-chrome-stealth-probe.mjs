#!/usr/bin/env node
import assert from "node:assert/strict";

import { applyChromeStealth } from "./lib/chrome-cdp/stealth.js";
import { runLocalProbeGate } from "./lib/local-probe-gate.js";

const calls = [];
const client = { async send(method, params, sessionId) { calls.push({ method, params, sessionId }); return {}; } };
await applyChromeStealth(client, "s1");
const addScript = calls.find((c) => c.method === "Page.addScriptToEvaluateOnNewDocument");
assert(addScript, "stealth injects before page scripts");
assert.match(addScript.params.source, /webdriver/);
assert.match(addScript.params.source, /window\.chrome/);
assert.match(addScript.params.source, /languages/);

let spawned = null;
const gate = await runLocalProbeGate({
  enabled: true,
  chromeTestDir: "/tmp/ChromeTest",
  engine: "chrome",
  minScore: 80,
  interact: true,
  execFile: async (cmd, args, options) => {
    spawned = { cmd, args, cwd: options.cwd, env: options.env };
    return { stdout: "━━━ 探针门禁 ✓ PASS ━━━\n审查链接: http://127.0.0.1:8787/session/abc", stderr: "" };
  },
});
assert.equal(gate.skipped, false);
assert.equal(gate.passed, true);
assert.equal(spawned.cwd, "/tmp/ChromeTest");
assert(spawned.args.includes("scripts/run-probe-gate.mjs"));
assert(spawned.args.includes("--engine"));
assert.equal(spawned.env.GATE_MIN_SCORE, "80");

const skipped = await runLocalProbeGate({ enabled: false });
assert.equal(skipped.skipped, true);

console.log("chrome stealth and local probe tests passed");
