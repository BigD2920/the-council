import test from "node:test";
import assert from "node:assert/strict";
import { createUpdateRuntime, looksLikeGithubToken, updatesCard, TOKENS_MANAGE_URL } from "../src/updates-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("updatesCard toont least-privilege instructies (alleen the-council-data, geen schrijfrechten op code-repo, eigen token per apparaat)", () => {
  const data = { preferences: {} };
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.15", has_token: false };
  const html = updatesCard(data, rt, esc);

  assert.match(html, /alleen the-council-data/);
  assert.match(html, /Contents: Read and write/);
  assert.match(html, /eigen<\/b> fine-grained token/);
  assert.ok(html.includes(TOKENS_MANAGE_URL), "link naar bestaande GitHub tokens moet aanwezig zijn");
  assert.equal(/Updates werken zonder deze sleutel/i.test(html), false, "verouderde onjuiste bewering over publieke updates mag niet meer voorkomen");
  assert.equal(/vink <b>the-council<\/b> én <b>the-council-data<\/b>/i.test(html), false, "nooit schrijfrechten op code-repo aanbevelen");
});

test("looksLikeGithubToken valideert fine-grained en classic tokens", () => {
  assert.equal(looksLikeGithubToken("github_pat_11ABCDEFGHIJKL_0123456789abcdef"), true);
  assert.equal(looksLikeGithubToken("ghp_1234567890abcdefghij1234567890"), true);
  assert.equal(looksLikeGithubToken("niet-geldig"), false);
  assert.equal(looksLikeGithubToken(""), false);
});
