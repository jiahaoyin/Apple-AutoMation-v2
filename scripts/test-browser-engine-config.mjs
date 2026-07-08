#!/usr/bin/env node
import assert from "node:assert/strict";
import { getBrowserEngineConfig, parseBrowserEngineArg } from "./lib/browser-engine.js";

assert.equal(parseBrowserEngineArg(["node", "flow", "--browser=chrome"]), "chrome");
assert.equal(parseBrowserEngineArg(["node", "flow", "--browser", "firefox"]), "firefox");
assert.equal(parseBrowserEngineArg(["node", "flow"]), null);

const baseEnv = {
  FIREFOX_EXECUTABLE: "/tmp/firefox",
  FIREFOX_PROFILE_DIR: "./ff-profile",
  CHROME_EXECUTABLE: "/tmp/chrome",
  CHROME_PROFILE_DIR: "./chrome-profile",
  PROBE_BASE: "https://probe.example.com",
};

assert.deepEqual(
  getBrowserEngineConfig({ argv: ["node", "flow"], env: baseEnv }),
  {
    engine: "chrome",
    firefoxExecutable: "/tmp/firefox",
    firefoxProfileDir: "./ff-profile",
    chromeExecutable: "/tmp/chrome",
    chromeProfileDir: "./chrome-profile",
    probeBase: "https://probe.example.com",
  }
);

assert.equal(
  getBrowserEngineConfig({ argv: ["node", "flow"], env: { ...baseEnv, BROWSER_ENGINE: "firefox" } }).engine,
  "firefox"
);
assert.equal(
  getBrowserEngineConfig({ argv: ["node", "flow", "--browser=chrome"], env: { ...baseEnv, BROWSER_ENGINE: "firefox" } }).engine,
  "chrome"
);
assert.throws(
  () => getBrowserEngineConfig({ argv: ["node", "flow", "--browser=safari"], env: baseEnv }),
  /不支持的浏览器引擎/
);
assert.throws(
  () => getBrowserEngineConfig({ argv: ["node", "flow"], env: { ...baseEnv, BROWSER_ENGINE: "safari" } }),
  /不支持的浏览器引擎/
);

console.log("browser engine config tests passed");
