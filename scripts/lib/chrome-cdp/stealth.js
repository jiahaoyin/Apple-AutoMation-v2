export const STEALTH_SCRIPT = `(() => {
  try { Object.defineProperty(navigator, "webdriver", { get: () => undefined, configurable: true }); } catch (_) {}
  try { window.chrome = window.chrome || { runtime: {}, app: {} }; } catch (_) {}
  try { Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en"], configurable: true }); } catch (_) {}
  try {
    Object.defineProperty(navigator, "plugins", {
      get: () => [{ name: "Chrome PDF Plugin" }, { name: "Chrome PDF Viewer" }, { name: "Native Client" }],
      configurable: true,
    });
  } catch (_) {}
  try {
    const originalQuery = navigator.permissions && navigator.permissions.query;
    if (originalQuery) {
      navigator.permissions.query = (parameters) => (
        parameters && parameters.name === "notifications"
          ? Promise.resolve({ state: Notification.permission })
          : originalQuery.call(navigator.permissions, parameters)
      );
    }
  } catch (_) {}
})();`;

export async function applyChromeStealth(client, sessionId) {
  await client.send("Page.addScriptToEvaluateOnNewDocument", { source: STEALTH_SCRIPT }, sessionId);
  await client.send("Runtime.evaluate", { expression: STEALTH_SCRIPT, awaitPromise: true, returnByValue: true }, sessionId);
}
