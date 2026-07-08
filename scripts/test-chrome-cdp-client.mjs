#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";

import { readDevToolsActivePort, makeBrowserWsUrl } from "./lib/chrome-cdp/launch.js";
import { ChromeCdpClient } from "./lib/chrome-cdp/client.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-profile-"));
fs.writeFileSync(path.join(tmp, "DevToolsActivePort"), "54321\n/devtools/browser/abc\n");
assert.deepEqual(readDevToolsActivePort(tmp), { port: 54321, browserPath: "/devtools/browser/abc" });
assert.equal(makeBrowserWsUrl({ port: 54321, browserPath: "/devtools/browser/abc" }), "ws://127.0.0.1:54321/devtools/browser/abc");

class FakeSocket extends EventEmitter {
  readyState = 1;
  sent = [];
  send(payload) {
    this.sent.push(JSON.parse(payload));
  }
  close() {
    this.readyState = 3;
  }
}

const socket = new FakeSocket();
const client = new ChromeCdpClient("ws://127.0.0.1:1/devtools/browser/test", { socket, timeoutMs: 1000 });
const pending = client.send("Browser.getVersion", { x: 1 });
assert.deepEqual(socket.sent[0], { id: 1, method: "Browser.getVersion", params: { x: 1 } });
socket.emit("message", JSON.stringify({ id: 1, result: { product: "Chrome/1" } }));
assert.deepEqual(await pending, { product: "Chrome/1" });

const failing = client.send("Browser.fail");
socket.emit("message", JSON.stringify({ id: 2, error: { message: "boom" } }));
await assert.rejects(failing, /boom/);

const timeoutClient = new ChromeCdpClient("ws://127.0.0.1:1/devtools/browser/test", { socket: new FakeSocket(), timeoutMs: 20 });
await assert.rejects(timeoutClient.send("Never.responds"), /CDP timeout: Never.responds/);

console.log("chrome cdp client tests passed");
