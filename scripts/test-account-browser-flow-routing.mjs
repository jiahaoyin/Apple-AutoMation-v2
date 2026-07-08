#!/usr/bin/env node
import assert from "node:assert/strict";
import { selectBrowserEngine } from "./lib/account-browser-flow.js";

assert.equal(selectBrowserEngine({ browserConfig: { engine: "chrome" } }), "chrome");
assert.equal(selectBrowserEngine({ browserConfig: { engine: "firefox" } }), "firefox");
assert.equal(selectBrowserEngine({}), "chrome");
assert.throws(() => selectBrowserEngine({ browserConfig: { engine: "safari" } }), /不支持的浏览器引擎/);

console.log("account browser flow routing tests passed");
