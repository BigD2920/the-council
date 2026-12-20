import test from "node:test";
import assert from "node:assert/strict";
import { describeTaskError, taskErrorCard } from "../src/error-card.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("fouten worden in gewone taal benoemd", () => {
  assert.equal(describeTaskError("429 Too Many Requests: rate limit reached").kind, "limiet");
  assert.equal(describeTaskError("GitHub CLI is niet aangemeld. Open een terminal en voer `gh auth login` uit.").kind, "github-login");
  assert.equal(describeTaskError("Je GitHub-account heeft geen schrijfrechten op BigD2920/the-council.").kind, "github-rechten");
  assert.equal(describeTaskError("Git of een gekozen lokale/cloud-AI ontbreekt.").kind, "git-ontbreekt");
  assert.equal(describeTaskError("fetch failed: getaddrinfo ENOTFOUND github.com").kind, "verbinding");
  const onbekend = describeTaskError("iets vreemds");
  assert.equal(onbekend.kind, "onbekend");
  assert.equal(onbekend.title, "Er ging iets mis");
});

test("een lege fouttekst valt veilig terug", () => {
  for (const leeg of ["", "   ", null, undefined]) {
    const e = describeTaskError(leeg);
    assert.equal(e.kind, "onbekend");
    assert.match(e.advice, /zonder foutmelding/);
  }
});

test("de foutkaart heeft één primaire knop, een advies en ingeklapte details", () => {
  const raw = "429 Too Many Requests: rate limit reached";
  const html = taskErrorCard({ id: "t1" }, raw, esc);
  assert.match(html, /De AI heeft zijn tijdslimiet bereikt/);
  assert.match(html, /Je werk is bewaard/);
  assert.equal((html.match(/class="primary"/g) || []).length, 1, "precies één primaire knop");
  assert.match(html, /data-task-retry="t1"/);
  assert.match(html, /<details><summary[^>]*>Technische details<\/summary><pre class="sw-pre">429 Too Many Requests/);

  const zichtbaar = html.split("<details>")[0];
  assert.equal(zichtbaar.includes("429 Too Many Requests"), false, "de ruwe fout staat alleen onder de details");
});

test("technische details zijn ge-escaped", () => {
  const html = taskErrorCard({ id: "t2" }, "fout <script>alert(1)</script> & meer", esc);
  assert.equal(html.includes("<script>"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; meer/);
});

test("zonder fouttekst zijn er geen lege technische details", () => {
  const html = taskErrorCard({ id: "t3" }, "", esc);
  assert.equal(html.includes("<details>"), false);
  assert.match(html, /Er ging iets mis/);
  assert.match(html, /data-task-retry="t3"/);
});
