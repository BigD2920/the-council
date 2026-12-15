import test from "node:test";
import assert from "node:assert/strict";
import { createUpdateRuntime, looksLikeGithubToken, updatesCard, TOKENS_MANAGE_URL } from "../src/updates-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("updatesCard toont eerlijke privé-repo instructies voor zowel the-council als the-council-data en hergebruik van bestaande sleutel", () => {
  const data = { preferences: {} };
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.15", has_token: false };
  const html = updatesCard(data, rt, esc);

  assert.match(html, /the-council<\/b> én <b>the-council-data/);
  assert.match(html, /Contents: Read and write/);
  assert.match(html, /Heb je al een sleutel op een andere PC\/laptop/);
  assert.ok(html.includes(TOKENS_MANAGE_URL), "link naar bestaande GitHub tokens moet aanwezig zijn");
  assert.equal(/Updates werken zonder deze sleutel/i.test(html), false, "verouderde onjuiste bewering over publieke updates mag niet meer voorkomen");
  assert.equal(/openbaar opgehaald/i.test(html), false);
});

test("looksLikeGithubToken valideert fine-grained en classic tokens", () => {
  assert.equal(looksLikeGithubToken("github_pat_11ABCDEFGHIJKL_0123456789abcdef"), true);
  assert.equal(looksLikeGithubToken("ghp_1234567890abcdefghij1234567890"), true);
  assert.equal(looksLikeGithubToken("niet-geldig"), false);
  assert.equal(looksLikeGithubToken(""), false);
});
