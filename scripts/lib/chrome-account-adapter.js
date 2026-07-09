import { centerOfBox, queryVisibleElement, readInputValue, waitForPageReady, waitForVisibleElement } from "./chrome-cdp/dom.js";
import { clickAt, typeText } from "./chrome-cdp/input.js";

const DEFAULT_SIGN_IN_URL = "https://appleid.apple.com/sign-in";
const EMAIL_SELECTORS = [
  "#account_name_text_field",
  'input[name="accountName"]',
  'input[autocomplete="username"]',
  'input[type="email"]',
  'input[aria-label*="email" i]',
  'input[aria-label*="Apple" i]',
  'input[aria-label*="电子邮件" i]',
  'input[placeholder*="电子邮件" i]',
  'input[placeholder*="邮件" i]',
  'input[placeholder*="Apple ID" i]',
  'input[placeholder*="手机号" i]',
];
const PASSWORD_SELECTORS = ["#password_text_field", 'input[name="password"]', 'input[type="password"]', 'input[autocomplete="current-password"]'];
const SUBMIT_SELECTORS = ["#sign-in", "button#sign-in", 'button[type="submit"]'];
const REMEMBER_SELECTORS = ['input[type="checkbox"][name*="remember" i]', 'input[type="checkbox"][id*="remember" i]', 'label[for*="remember" i]', '[data-testid*="remember" i]'];
const SECURITY_CODE_SELECTORS = ['input[name="securityCode"]', ".form-security-code-input input", 'input[autocomplete="one-time-code"]', 'input[inputmode="numeric"]', 'input[type="tel"]'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomBetween = (min, max) => min + Math.random() * (max - min);

function requireFound(hit, label) {
  if (!hit?.found || !hit.box) throw new Error(`未找到 ${label}`);
  return hit;
}

export function createChromeAccountAdapter(options) {
  const client = options.client;
  const sessionId = options.sessionId;
  const dom = options.dom ?? { queryVisibleElement, readInputValue, waitForPageReady, waitForVisibleElement };
  const input = options.input ?? { clickAt, typeText };
  const timing = options.timing ?? {};
  const signInUrl = options.signInUrl ?? DEFAULT_SIGN_IN_URL;

  async function think(min = timing.thinkMinMs ?? 350, max = timing.thinkMaxMs ?? 1100) {
    if (max <= 0) return;
    await sleep(Math.round(randomBetween(min, max)));
  }

  async function clickElement(hit) {
    const center = centerOfBox(hit.box);
    await input.clickAt(client, sessionId, center.x, center.y, { box: hit.box, steps: timing.mouseSteps, pauseMs: timing.mousePauseMs });
  }

  async function waitElement(selectors, label) {
    const timeoutMs = timing.elementTimeoutMs ?? 60_000;
    const pollMs = timing.pollMs ?? 350;
    if (typeof dom.waitForVisibleElement === "function") {
      return requireFound(await dom.waitForVisibleElement(client, sessionId, selectors, { label, timeoutMs, pollMs }), label);
    }
    const deadline = Date.now() + timeoutMs;
    let last = null;
    while (Date.now() < deadline) {
      last = await dom.queryVisibleElement(client, sessionId, selectors);
      if (last?.found) return requireFound(last, label);
      await sleep(pollMs);
    }
    throw new Error(`未找到 ${label}（等待 ${timeoutMs}ms，最后结果: ${JSON.stringify(last)}）`);
  }

  async function focusAndType(selectors, value, label) {
    const hit = await waitElement(selectors, label);
    await clickElement(hit);
    await think(80, 220);
    await input.typeText(client, sessionId, value, { delayMinMs: timing.typeDelayMinMs, delayMaxMs: timing.typeDelayMaxMs });
    return hit;
  }

  return {
    async openSignIn() {
      await client.send("Page.navigate", { url: signInUrl }, sessionId);
      if (typeof dom.waitForPageReady === "function") {
        await dom.waitForPageReady(client, sessionId, { timeoutMs: timing.pageReadyTimeoutMs ?? 60_000, pollMs: timing.pollMs ?? 250 });
      }
      await think(timing.pageSettleMinMs ?? 1800, timing.pageSettleMaxMs ?? 4200);
    },
    async fillEmail(value) { return focusAndType(EMAIL_SELECTORS, value, "邮箱输入框"); },
    async submitEmail() { const hit = await waitElement(SUBMIT_SELECTORS, "继续按钮"); await think(); await clickElement(hit); },
    async ensureRememberAccount() {
      await think(300, 900);
      const hit = await dom.queryVisibleElement(client, sessionId, REMEMBER_SELECTORS);
      if (hit?.found && hit.box) { await clickElement(hit); return true; }
      return false;
    },
    async fillPassword(value) { return focusAndType(PASSWORD_SELECTORS, value, "密码输入框"); },
    async submitPassword() { const hit = await waitElement(SUBMIT_SELECTORS, "登录按钮"); await think(); await clickElement(hit); },
    async waitFor2FAInput() { return waitElement(SECURITY_CODE_SELECTORS, "网页 2FA 输入框"); },
    async fill2FACode(code) {
      const hit = await waitElement(SECURITY_CODE_SELECTORS, "2FA 输入框");
      await clickElement(hit);
      await think(80, 220);
      await input.typeText(client, sessionId, code, { delayMinMs: timing.typeDelayMinMs, delayMaxMs: timing.typeDelayMaxMs });
      const readback = await dom.readInputValue(client, sessionId, hit.selector);
      const expected = String(code).replace(/\D/g, "");
      const actual = String(readback).replace(/\D/g, "");
      if (actual && actual !== expected) {
        throw new Error(`2FA readback mismatch: expected ${expected}, got ${actual}`);
      }
      return { readback };
    },
    async trustBrowserIfNeeded() { return false; },
    async assertSession() {
      const raw = await client.send("Runtime.evaluate", { expression: `JSON.stringify({ href: location.href, signedIn: /account\\/manage/.test(location.href) || !/sign-in/.test(location.href) })`, awaitPromise: true, returnByValue: true }, sessionId);
      const value = raw?.result?.value;
      const parsed = typeof value === "string" ? JSON.parse(value) : value ?? {};
      return { signedIn: parsed.signedIn === true, href: parsed.href ?? "" };
    },
  };
}
