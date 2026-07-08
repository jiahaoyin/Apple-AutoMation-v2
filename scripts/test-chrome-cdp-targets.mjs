#!/usr/bin/env node
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";

import { ChromeCdpClient } from "./lib/chrome-cdp/client.js";
import { listPageTargets, attachToPageTarget } from "./lib/chrome-cdp/targets.js";

class FakeSocket extends EventEmitter {
  readyState = 1;
  sent = [];
  send(payload) {
    const msg = JSON.parse(payload);
    this.sent.push(msg);
    queueMicrotask(() => {
      if (msg.method === "Target.getTargets") {
        this.emit("message", JSON.stringify({ id: msg.id, result: { targetInfos: [
          { targetId: "browser", type: "browser", url: "" },
          { targetId: "page-1", type: "page", url: "https://account.apple.com/" },
          { targetId: "iframe-1", type: "iframe", url: "https://idmsa.apple.com/" },
        ] } }));
      }
      if (msg.method === "Target.attachToTarget") {
        this.emit("message", JSON.stringify({ id: msg.id, result: { sessionId: "session-1" } }));
      }
    });
  }
}

const client = new ChromeCdpClient("ws://127.0.0.1:1/devtools/browser/test", { socket: new FakeSocket(), timeoutMs: 1000 });
const pages = await listPageTargets(client);
assert.deepEqual(pages.map((p) => p.targetId), ["page-1"]);
const attached = await attachToPageTarget(client, /account\.apple\.com/);
assert.deepEqual(attached, { targetId: "page-1", sessionId: "session-1", url: "https://account.apple.com/" });
assert.equal(client.ws.sent.at(-1).params.flatten, true);

console.log("chrome cdp target tests passed");
