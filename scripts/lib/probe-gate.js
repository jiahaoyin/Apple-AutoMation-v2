export function shouldRunProbeGate({ probeBase, formal = false } = {}) {
  if (probeBase) return true;
  if (formal) {
    throw new Error("正式 Chrome 流程需要设置 PROBE_BASE，先通过 ChromeTest gate 再继续");
  }
  return false;
}

export function probeGateUrl({ probeBase, sessionId, engine = "chrome", requireBehavior = true, minProbeScore = 80 }) {
  if (!probeBase) throw new Error("PROBE_BASE 未设置");
  if (!sessionId) throw new Error("probe sessionId 未设置");
  const base = String(probeBase).replace(/\/$/, "");
  const params = new URLSearchParams();
  params.set("engine", engine);
  if (requireBehavior) params.set("requireBehavior", "1");
  if (minProbeScore != null) params.set("minProbeScore", String(minProbeScore));
  return `${base}/api/sessions/${encodeURIComponent(sessionId)}/gate?${params.toString()}`;
}

export function assertProbeGatePassed(gate) {
  if (gate?.passed) {
    return { dashboardUrl: gate.links?.dashboard ?? null };
  }
  const blockers = gate?.blockers?.length
    ? gate.blockers.map((b) => `${b.id}: ${b.detail ?? b.name ?? "BLOCK"}`).join("; ")
    : "未知阻断项";
  const dashboard = gate?.links?.dashboard ? `\nDashboard: ${gate.links.dashboard}` : "";
  throw new Error(`ChromeTest gate BLOCK: ${blockers}${dashboard}`);
}

export async function fetchProbeGate({ probeBase, sessionId, engine = "chrome", requireBehavior = true, minProbeScore = 80 }) {
  const url = probeGateUrl({ probeBase, sessionId, engine, requireBehavior, minProbeScore });
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`ChromeTest gate API 失败: HTTP ${response.status}`);
  }
  return response.json();
}

export async function runProbeGateCheck(options) {
  if (!shouldRunProbeGate(options)) {
    return { skipped: true, reason: "PROBE_BASE not configured" };
  }
  const gate = await fetchProbeGate(options);
  return { skipped: false, gate, ...assertProbeGatePassed(gate) };
}
