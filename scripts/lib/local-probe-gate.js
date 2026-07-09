import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

export async function runLocalProbeGate(options = {}) {
  if (!options.enabled) return { skipped: true, reason: "local probe gate disabled" };
  const chromeTestDir = options.chromeTestDir ?? process.env.CHROMETEST_DIR ?? "/Users/yu/ChromeTest";
  const exec = options.execFile ?? execFileAsync;
  const args = ["scripts/run-probe-gate.mjs", "--engine", options.engine ?? "chrome", "--mode", options.mode ?? "stealth", "--min-score", String(options.minScore ?? process.env.GATE_MIN_SCORE ?? 80)];
  if (options.interact ?? true) args.push("--interact");
  const env = {
    ...process.env,
    PROBE_BASE: options.probeBase ?? process.env.PROBE_BASE ?? "http://127.0.0.1:8787",
    GATE_MIN_SCORE: String(options.minScore ?? process.env.GATE_MIN_SCORE ?? 80),
    GATE_MIN_INTERACTION_SCORE: String(options.minInteractionScore ?? process.env.GATE_MIN_INTERACTION_SCORE ?? 70),
    CHROME_EXECUTABLE: options.chromeExecutable ?? process.env.CHROME_EXECUTABLE ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  };
  const result = await exec(process.execPath, args, { cwd: path.resolve(chromeTestDir), env, timeout: options.timeoutMs ?? 180_000, maxBuffer: 1024 * 1024 });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  return {
    skipped: false,
    passed: /PASS|✓\s*PASS/.test(output),
    output,
  };
}
