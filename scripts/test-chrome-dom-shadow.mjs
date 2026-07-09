#!/usr/bin/env node
import assert from "node:assert/strict";

import { queryVisibleElement } from "./lib/chrome-cdp/dom.js";

const client = {
  async send(method, params, sessionId) {
    assert.equal(method, "Runtime.evaluate");
    assert.equal(sessionId, "s1");
    const hasShadowTraversal = params.expression.includes("shadowRoot") && params.expression.includes("collectRoots");
    if (!hasShadowTraversal) return { result: { value: JSON.stringify({ found: false }) } };
    return { result: { value: JSON.stringify({ found: true, selector: 'input[aria-label*="电子邮件" i]', box: { x: 1, y: 2, width: 3, height: 4 }, value: "" }) } };
  },
};

const hit = await queryVisibleElement(client, "s1", ['input[aria-label*="电子邮件" i]']);
assert.equal(hit.found, true);
assert.equal(hit.selector, 'input[aria-label*="电子邮件" i]');
console.log("chrome dom shadow tests passed");
