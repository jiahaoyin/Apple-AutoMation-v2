#!/usr/bin/env node
import assert from "node:assert/strict";

import { runAppleAccountLogin } from "./lib/apple-account-flow.js";

const calls = [];
const adapter = {
  async openSignIn() { calls.push("openSignIn"); },
  async fillEmail(value) { calls.push(["fillEmail", value]); },
  async submitEmail() { calls.push("submitEmail"); },
  async ensureRememberAccount() { calls.push("ensureRememberAccount"); },
  async fillPassword(value) { calls.push(["fillPassword", value]); },
  async submitPassword() { calls.push("submitPassword"); },
  async waitFor2FAInput() { calls.push("waitFor2FAInput"); return { ready: true }; },
  async fill2FACode(code) { calls.push(["fill2FACode", code]); return { readback: code }; },
  async trustBrowserIfNeeded() { calls.push("trustBrowserIfNeeded"); },
  async assertSession() { calls.push("assertSession"); return { signedIn: true }; },
};
const twoFa = {
  async waitForCode() { calls.push("waitForCode"); return "123456"; },
};

const result = await runAppleAccountLogin({
  adapter,
  twoFa,
  creds: { appleId: "user@example.com", password: "secret" },
});

assert.deepEqual(result, { signedIn: true, twoFaMethod: "popup" });
assert.deepEqual(calls, [
  "openSignIn",
  ["fillEmail", "user@example.com"],
  "submitEmail",
  "ensureRememberAccount",
  ["fillPassword", "secret"],
  "submitPassword",
  "waitFor2FAInput",
  "waitForCode",
  ["fill2FACode", "123456"],
  "trustBrowserIfNeeded",
  "assertSession",
]);

await assert.rejects(
  () => runAppleAccountLogin({ adapter, twoFa, creds: { appleId: "x", password: "" } }),
  /缺少 Apple ID 或密码/
);

console.log("apple account flow tests passed");
