import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBrowserTarget, browserView } from "../src/browser.js";

test("normalizes bare hostnames to HTTPS", () => {
  assert.equal(normalizeBrowserTarget("github.com"), "https://github.com/");
});

test("turns plain text into a DuckDuckGo search", () => {
  assert.equal(normalizeBrowserTarget("Tauri embedded browser"), "https://duckduckgo.com/?q=Tauri%20embedded%20browser");
});

test("accepts HTTPS URLs with paths and query strings", () => {
  assert.equal(normalizeBrowserTarget("https://github.com/BigD2920/the-council?tab=pulls"), "https://github.com/BigD2920/the-council?tab=pulls");
});

test("rejects insecure, credential-bearing and executable URLs", () => {
  for (const value of [
    "http://example.com",
    "javascript:alert(1)",
    "data:text/html,hello",
    "file:///C:/Windows/win.ini",
    "https://user:pass@example.com"
  ]) assert.throws(() => normalizeBrowserTarget(value));
});

test("renders address controls and an isolated browser viewport", () => {
  const html = browserView();
  assert.match(html, /browser-address-form/);
  assert.match(html, /browser-viewport/);
  assert.match(html, /geen toegang tot Council-bestanden of AI-sleutels/);
});
