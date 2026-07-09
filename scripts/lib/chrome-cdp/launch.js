import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

import { getBrowserEngineConfig, resolveProfileDir } from "../browser-engine.js";

export function readDevToolsActivePort(profileDir) {
  const file = path.join(profileDir, "DevToolsActivePort");
  const raw = fs.readFileSync(file, "utf-8").trim().split(/\r?\n/);
  const port = Number(raw[0]);
  const browserPath = raw[1];
  if (!Number.isFinite(port) || !browserPath) {
    throw new Error(`DevToolsActivePort 格式无效: ${file}`);
  }
  return { port, browserPath };
}

export function makeBrowserWsUrl({ port, browserPath }) {
  return `ws://127.0.0.1:${port}${browserPath}`;
}

export function clearDevToolsActivePort(profileDir) {
  const file = path.join(profileDir, "DevToolsActivePort");
  if (fs.existsSync(file)) fs.rmSync(file, { force: true });
}

async function waitForActivePort(profileDir, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const file = path.join(profileDir, "DevToolsActivePort");
  while (Date.now() < deadline) {
    if (fs.existsSync(file)) return readDevToolsActivePort(profileDir);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Chrome DevToolsActivePort 等待超时: ${file}`);
}

export async function launchChrome(options = {}) {
  const cfg = getBrowserEngineConfig(options);
  const executable = options.executablePath ?? cfg.chromeExecutable;
  const profileDir = resolveProfileDir(options.profileDir ?? cfg.chromeProfileDir, options.root ?? process.cwd());
  fs.mkdirSync(profileDir, { recursive: true });
  clearDevToolsActivePort(profileDir);

  const args = [
    `--user-data-dir=${profileDir}`,
    "--remote-debugging-port=0",
    "--disable-blink-features=AutomationControlled",
    "--disable-infobars",
    `--window-size=${options.width ?? 1440},${options.height ?? 900}`,
  ];
  if (options.url) args.push(options.url);

  const child = spawn(executable, args, {
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env },
  });

  let stderr = "";
  child.stderr?.on("data", (buf) => {
    stderr += buf.toString();
  });

  child.once("exit", (code) => {
    if (code !== 0 && code != null) {
      stderr += `\nChrome exited before CDP connect (code=${code})`;
    }
  });

  try {
    const active = await waitForActivePort(profileDir, options.launchTimeoutMs ?? 20_000);
    return { process: child, wsUrl: makeBrowserWsUrl(active), profileDir, stderr };
  } catch (err) {
    const detail = stderr.trim() ? `\nChrome stderr:\n${stderr.trim().slice(-2000)}` : "";
    throw new Error(`${err instanceof Error ? err.message : String(err)}${detail}`);
  }
}

export function stopChrome(proc, timeoutMs = 5000) {
  if (!proc || proc.killed) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      try { proc.kill("SIGKILL"); } catch {}
      resolve();
    }, timeoutMs);
    proc.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    try { proc.kill("SIGTERM"); } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}
