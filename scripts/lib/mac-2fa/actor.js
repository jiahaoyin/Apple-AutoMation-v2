import { create2FAStateMachine } from "./state.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requireMethod(target, name) {
  if (!target || typeof target[name] !== "function") {
    throw new Error(`mac 2FA actor 缺少方法: ${name}`);
  }
}

export async function waitForMac2FACode({ mac, timeoutMs = 45_000, pollMs = 500, stateMachine } = {}) {
  for (const method of [
    "snapshotVisibleCodes",
    "dismissStaleCodes",
    "waitForAllowDialog",
    "clickAllow",
    "readCodeWindow",
    "dismissCodeWindow",
  ]) {
    requireMethod(mac, method);
  }

  const sm = stateMachine ?? create2FAStateMachine();
  const startedAt = Date.now();
  const oldCodes = await mac.snapshotVisibleCodes();
  for (const item of oldCodes ?? []) sm.recordOldCode(item);
  await mac.dismissStaleCodes();

  const allow = await mac.waitForAllowDialog({ timeoutMs });
  sm.observeAllowDialog(allow ?? {});
  const clicked = await mac.clickAllow(allow ?? {});
  sm.confirmAllow(clicked ?? {});

  while (Date.now() - startedAt < timeoutMs) {
    const observed = await mac.readCodeWindow();
    if (observed?.code) {
      const result = sm.observeCodeWindow(observed);
      if (result.accepted) {
        await mac.dismissCodeWindow(observed);
        sm.dismissCodeWindow({ at: Date.now() });
        return {
          code: result.code,
          raw: result.raw,
          windowId: result.windowId,
          events: sm.events,
        };
      }
    }
    await sleep(pollMs);
  }

  throw new Error("等待 macOS 2FA 验证码超时");
}
