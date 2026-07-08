import path from "node:path";

const DEFAULT_FIREFOX_EXECUTABLE = "/Applications/Firefox.app/Contents/MacOS/firefox";
const DEFAULT_CHROME_EXECUTABLE = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DEFAULT_FIREFOX_PROFILE = "./data/firefox-apple-automation";
const DEFAULT_CHROME_PROFILE = "./data/chrome-apple-automation";
const VALID_ENGINES = new Set(["firefox", "chrome"]);

function normalizeEngine(value) {
  if (value == null || value === "") return null;
  const engine = String(value).trim().toLowerCase();
  if (!VALID_ENGINES.has(engine)) {
    throw new Error(`不支持的浏览器引擎: ${value}（仅支持 firefox/chrome）`);
  }
  return engine;
}

export function parseBrowserEngineArg(argv = process.argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--browser" && argv[i + 1]) return normalizeEngine(argv[i + 1]);
    if (arg?.startsWith("--browser=")) return normalizeEngine(arg.slice("--browser=".length));
  }
  return null;
}

export function getBrowserEngineConfig(options = {}) {
  const argv = options.argv ?? process.argv;
  const env = options.env ?? process.env;
  const cliEngine = parseBrowserEngineArg(argv);
  const envEngine = normalizeEngine(env.BROWSER_ENGINE);
  const engine = cliEngine ?? envEngine ?? "chrome";

  return {
    engine,
    firefoxExecutable: env.FIREFOX_EXECUTABLE || DEFAULT_FIREFOX_EXECUTABLE,
    firefoxProfileDir: env.FIREFOX_PROFILE_DIR || DEFAULT_FIREFOX_PROFILE,
    chromeExecutable: env.CHROME_EXECUTABLE || DEFAULT_CHROME_EXECUTABLE,
    chromeProfileDir: env.CHROME_PROFILE_DIR || DEFAULT_CHROME_PROFILE,
    probeBase: env.PROBE_BASE || null,
  };
}

export function browserEngineLabel(engine) {
  return engine === "chrome" ? "Chrome CDP" : "Firefox BiDi";
}

export function resolveProfileDir(profileDir, root = process.cwd()) {
  if (!profileDir) return null;
  return path.isAbsolute(profileDir) ? profileDir : path.resolve(root, profileDir);
}
