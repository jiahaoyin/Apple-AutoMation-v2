const FORMATTED_CODE_RE = /^\d{3}\s\d{3}$/;

function normalizeCode(code) {
  const digits = String(code ?? "").replace(/\D/g, "");
  return digits.length === 6 ? digits : null;
}

export function create2FAStateMachine(options = {}) {
  const requiredStableHits = options.requiredStableHits ?? 2;
  const state = {
    state: "WaitingAllow",
    code: null,
    raw: null,
    windowId: null,
    events: [],
    oldCodes: new Set(),
    lastCandidate: null,
    stableHits: 0,

    event(type, detail = {}) {
      this.events.push({ type, ...detail });
    },

    recordOldCode({ code, windowId, at = Date.now() }) {
      const normalized = normalizeCode(code);
      if (normalized) this.oldCodes.add(normalized);
      this.event("old_code", { code: normalized, windowId, at });
    },

    observeAllowDialog({ windowId, at = Date.now() } = {}) {
      if (this.state === "WaitingAllow") this.state = "AllowVisible";
      this.event("allow_visible", { windowId, at });
    },

    confirmAllow({ strategy, at = Date.now() } = {}) {
      if (this.state !== "AllowVisible" && this.state !== "WaitingAllow") {
        this.event("allow_confirm_ignored", { strategy, at, state: this.state });
        return false;
      }
      this.state = "AllowConfirmed";
      this.event("allow_confirmed", { strategy, at });
      return true;
    },

    observeCodeWindow({ code, raw, windowId, at = Date.now() }) {
      const normalized = normalizeCode(code);
      const formatted = FORMATTED_CODE_RE.test(String(raw ?? ""));
      if (this.state !== "AllowConfirmed" && this.state !== "CodeCandidate") {
        this.event("code_rejected", { reason: "before_allow", code: normalized, raw, windowId, at });
        return { accepted: false, reason: "before_allow" };
      }
      if (!normalized || !formatted) {
        this.event("code_rejected", { reason: "format", code: normalized, raw, windowId, at });
        return { accepted: false, reason: "format" };
      }
      if (this.oldCodes.has(normalized)) {
        this.event("code_rejected", { reason: "old_code", code: normalized, raw, windowId, at });
        return { accepted: false, reason: "old_code" };
      }

      const candidateKey = `${windowId}:${normalized}`;
      if (this.lastCandidate === candidateKey) {
        this.stableHits += 1;
      } else {
        this.lastCandidate = candidateKey;
        this.stableHits = 1;
      }
      this.state = "CodeCandidate";
      this.event("code_candidate", { code: normalized, raw, windowId, at, stableHits: this.stableHits });

      if (this.stableHits < requiredStableHits) {
        return { accepted: false, reason: "unstable", stableHits: this.stableHits };
      }

      this.state = "CodeStable";
      this.code = normalized;
      this.raw = raw;
      this.windowId = windowId;
      this.event("code_stable", { code: normalized, raw, windowId, at });
      return { accepted: true, code: normalized, raw, windowId };
    },

    dismissCodeWindow({ at = Date.now() } = {}) {
      if (this.state === "CodeStable") this.state = "CodeDismissed";
      this.event("code_dismissed", { code: this.code, windowId: this.windowId, at });
    },
  };
  return state;
}
