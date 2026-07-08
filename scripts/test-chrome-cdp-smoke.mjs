#!/usr/bin/env node
import { launchChrome, stopChrome } from "./lib/chrome-cdp/launch.js";
import { ChromeCdpClient } from "./lib/chrome-cdp/client.js";
import { attachToPageTarget } from "./lib/chrome-cdp/targets.js";

const shouldRun = process.argv.includes("--run") || process.env.RUN_CHROME_SMOKE === "1";
if (!shouldRun) {
  console.log("chrome cdp smoke skipped (pass --run or RUN_CHROME_SMOKE=1)");
  process.exit(0);
}

let launched;
let client;
try {
  launched = await launchChrome({ url: "about:blank" });
  client = new ChromeCdpClient(launched.wsUrl);
  await client.connect();
  const target = await attachToPageTarget(client);
  await client.send("Page.enable", {}, target.sessionId);
  await client.send("Page.navigate", { url: "https://account.apple.com/" }, target.sessionId);
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const shot = await client.send("Page.captureScreenshot", { format: "png" }, target.sessionId);
  if (!shot.data) throw new Error("Page.captureScreenshot returned no data");
  console.log("chrome cdp smoke passed");
} finally {
  if (client) await client.close().catch(() => {});
  if (launched?.process) await stopChrome(launched.process).catch(() => {});
}
