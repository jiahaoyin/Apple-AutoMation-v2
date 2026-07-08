import { centerOfBox, queryVisibleElement, readInputValue } from "./chrome-cdp/dom.js";
import { clickAt, typeText } from "./chrome-cdp/input.js";

const DEFAULT_SIGN_IN_URL = "https://appleid.apple.com/sign-in";
const EMAIL_SELECTORS = [
  "#account_name_text_field",
  'input[name="accountName"]',
  'input[autocomplete="username"]',
  'input[type="email"]',
];
const PASSWORD_SELECTORS = [
  "#password_text_field",
  'input[name="password"]',
  'input[type="password"]',
  'input[autocomplete="current-password"]',
];
const SUBMIT_SELECTORS = ["#sign-in", "button#sign-in", 'button[type="submit"]'];
const SECURITY_CODE_SELECTORS = [
  ".form-security-code-input input",
  'input[autocomplete="one-time-code"]',
  'input[inputmode="numeric"]',
  'input[type="tel"]',
];

function requireFound(hit, label) {
  if (!hit?.found || !hit.box) throw new Error(`未找到 ${label}`);
  return hit;
}

export function createChromeAccountAdapter(options) {
  const client = options.client;
  const sessionId = options.sessionId;
  const dom = options.dom ?? { queryVisibleElement, readInputValue };
  const input = options.input ?? { clickAt, typeText };
  const signInUrl = options.signInUrl ?? DEFAULT_SIGN_IN_URL;

  async function clickElement(hit) {
    const center = centerOfBox(hit.box);
    await input.clickAt(client, sessionId, center.x, center.y);
  }

  async function focusAndType(selectors, value, label) {
    const hit = requireFound(await dom.queryVisibleElement(client, sessionId, selectors), label);
    await clickElement(hit);
    await input.typeText(client, sessionId, value);
    return hit;
  }

  return {
    async openSignIn() {
      await client.send("Page.navigate", { url: signInUrl }, sessionId);
    },

    async fillEmail(value) {
      return focusAndType(EMAIL_SELECTORS, value, "邮箱输入框");
    },

    async submitEmail() {
      const hit = requireFound(await dom.queryVisibleElement(client, sessionId, SUBMIT_SELECTORS), "继续按钮");
      await clickElement(hit);
    },

    async fillPassword(value) {
      return focusAndType(PASSWORD_SELECTORS, value, "密码输入框");
    },

    async submitPassword() {
      const hit = requireFound(await dom.queryVisibleElement(client, sessionId, SUBMIT_SELECTORS), "登录按钮");
      await clickElement(hit);
    },

    async waitFor2FAInput() {
      const deadline = Date.now() + 45_000;
      while (Date.now() < deadline) {
        const hit = await dom.queryVisibleElement(client, sessionId, SECURITY_CODE_SELECTORS);
        if (hit?.found) return hit;
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      throw new Error("等待网页 2FA 输入框超时");
    },

    async fill2FACode(code) {
      const hit = requireFound(await dom.queryVisibleElement(client, sessionId, SECURITY_CODE_SELECTORS), "2FA 输入框");
      await clickElement(hit);
      await input.typeText(client, sessionId, code);
      const readback = await dom.readInputValue(client, sessionId, hit.selector);
      return { readback };
    },

    async trustBrowserIfNeeded() {
      return false;
    },

    async assertSession() {
      const raw = await client.send("Runtime.evaluate", {
        expression: `JSON.stringify({ href: location.href, signedIn: /account\\/manage/.test(location.href) || !/sign-in/.test(location.href) })`,
        awaitPromise: true,
        returnByValue: true,
      }, sessionId);
      const value = raw?.result?.value;
      const parsed = typeof value === "string" ? JSON.parse(value) : value ?? {};
      return { signedIn: parsed.signedIn === true, href: parsed.href ?? "" };
    },
  };
}
