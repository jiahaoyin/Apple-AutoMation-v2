import { dismissCodePopupForWebFill, dismissStale2FAPopups } from "../mac-2fa-popup.js";
import { waitForAllowClick, readPopupCode } from "../mac-2fa-allow.js";

export function createMac2FASystemAdapter(options = {}) {
  const reportDir = options.reportDir;
  const readTimeoutSec = options.readTimeoutSec ?? 6;
  const allowTimeoutMs = options.allowTimeoutMs ?? 120_000;

  return {
    async snapshotVisibleCodes() {
      const hit = await readPopupCode(2, {
        preferOcr: true,
        debugDir: options.debugDir,
        requireFormattedRaw: true,
      });
      return hit?.code ? [{ ...hit, windowId: hit.source ?? "popup" }] : [];
    },

    async dismissStaleCodes() {
      return dismissStale2FAPopups(options.maxStaleRounds ?? 6);
    },

    async waitForAllowDialog() {
      return { windowId: "system-2fa", timeoutMs: allowTimeoutMs };
    },

    async clickAllow() {
      const allow = await waitForAllowClick({ timeoutMs: allowTimeoutMs });
      if (!allow.clicked) throw new Error("未能点击 macOS 2FA 允许按钮");
      return { strategy: allow.strategy ?? "auto", source: allow.source ?? null };
    },

    async readCodeWindow() {
      const hit = await readPopupCode(readTimeoutSec, {
        preferOcr: true,
        debugDir: options.debugDir ?? (reportDir ? `${reportDir}/screenshots` : undefined),
        requireFormattedRaw: true,
      });
      return hit?.code ? { ...hit, windowId: hit.source ?? "popup" } : null;
    },

    async dismissCodeWindow() {
      await dismissCodePopupForWebFill(options.dismissTimeoutSec ?? 4);
    },
  };
}
