import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JARGON_TIPS, jargonText, jargonTip } from "../src/jargon.js";
import { statusPanel } from "../src/status-ui.js";
import { governancePanelView } from "../src/governance-ui.js";
import { recruitDetail } from "../src/recruitment.js";
import { createRuntime, connectionsView } from "../src/connections.js";
import { selfWorkCard } from "../src/selfwork-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("de woordenlijst dekt de vier NL-jargontermen uit het verbeterplan", () => {
  assert.deepEqual(Object.keys(JARGON_TIPS).sort(), ["bank", "rotatie", "selfwork", "veto"]);
  assert.match(JARGON_TIPS.bank, /^Reservebank:/);
  assert.match(JARGON_TIPS.rotatie, /^Rotatie:/);
  assert.match(JARGON_TIPS.veto, /^Veto:/);
  assert.match(JARGON_TIPS.selfwork, /^Zelfwerk:/);
  for (const tip of Object.values(JARGON_TIPS)) {
    assert.ok(tip.length >= 40 && tip.length <= 250, "uitleg is kort maar duidelijk");
    assert.doesNotMatch(tip, /<|>/, "uitleg bevat geen HTML");
  }
  assert.equal(jargonText("VETO"), JARGON_TIPS.veto, "hoofdletters mogen");
  assert.equal(jargonText(" bank "), JARGON_TIPS.bank);
  assert.equal(jargonText("onbekend"), "");
  assert.equal(jargonText(null), "");
});

test("jargonTip rendert een toegankelijke inline tooltip en escapet de inhoud", () => {
  const html = jargonTip("veto", "Veto's");
  assert.match(html, /^<span class="jargon" tabindex="0" role="note"/);
  assert.match(html, /data-jargon="veto"/);
  assert.match(html, /data-tip="Veto: een lid of aanbieder dat jij blokkeert\./);
  assert.match(html, /aria-label="Veto&#39;s: Veto: /);
  assert.match(html, />Veto&#39;s<\/span>$/);
  assert.match(jargonTip("bank", "<bank>"), /&lt;bank&gt;/);
  assert.equal(jargonTip("onbekend", "<b>term</b>"), "&lt;b&gt;term&lt;/b&gt;", "onbekende term valt terug op alleen escapete tekst");
});

test("de statustegels tonen een tooltip op Bank en de raadstegels niet", () => {
  const html = statusPanel({
    preferences: {
      councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }],
      bench: [{ provider: "mistral", model: "mistral-small-latest" }],
    },
    metrics: [],
  }, esc);
  assert.match(html, /Status van je raad/);
  assert.match(html, /data-jargon="bank"[^>]*>Bank<\/span> · /);
  assert.match(html, /Reservebank: leden die je even niet actief inzet/);
  assert.equal((html.match(/data-jargon="bank"/g) || []).length, 1, "alleen de banktegel krijgt de uitleg");
});

test("concentratiebeleid en de veto-knop van een kandidaat leggen Veto uit", () => {
  const govHtml = governancePanelView({ seats: [], candidates: [], benchmarks: {}, governance: {}, preferences: {} }, esc);
  assert.match(govHtml, /Concentratiebeleid & <span class="jargon"[^>]*data-jargon="veto"[^>]*>veto&#39;s<\/span>/);
  assert.match(govHtml, /data-jargon="veto"[^>]*>Veto&#39;s actief<\/span>/);
  assert.match(govHtml, /Veto: een lid of aanbieder dat jij blokkeert/);

  const data = {
    candidates: [{ id: "a", name: "Alpha", provider: "Groq", origin: "VS", bloc: "Amerika's", notes: "" }],
    seats: [],
    benchmarks: {},
    governance: { vetoedCandidateIds: [], vetoedProviders: [] },
    proposals: [],
    preferences: {},
  };
  const detail = recruitDetail(data, { selected: "a" }, esc);
  assert.match(detail, /data-veto="a" title="Veto: een lid of aanbieder dat jij blokkeert\./);
});

test("de opruimknop voor onbereikbare leden legt de reservebank uit", () => {
  const data = {
    preferences: {
      councilMembers: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "mistral", model: "mistral-small-latest" },
      ],
      bench: [],
    },
  };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [{ id: "groq", has_key: true }, { id: "mistral", has_key: false }];
  rt.models = { groq: ["llama-3.3-70b-versatile"] };
  rt.cli = [{ tool: "claude", available: true }, { tool: "gemini", available: true }];
  const html = connectionsView(data, rt, esc);
  assert.match(html, /id="conn-prune-dead" title="Reservebank: leden die je even niet actief inzet\./);
});

test("de zelfwerkkaart toont de term zelfwerk met uitleg", () => {
  const card = selfWorkCard({
    status: { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: true, gemini: true, cloned: true },
    preferredAgent: "auto",
  }, s => String(s));
  assert.match(card, /The Council werkt aan zichzelf \(<span class="jargon"[^>]*data-jargon="selfwork"[^>]*>zelfwerk<\/span>\)/);
  assert.match(card, /data-tip="Zelfwerk: The Council werkt stap voor stap aan zijn eigen code\./);
});

test("de rotatie-uitleg staat op de Council-ledenpagina en de tooltipstijl is aanwezig", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(main, /import \{ jargonTip \} from "\.\/jargon\.js"/);
  assert.match(main, /20 vaste geografische zetels \(5\/5\/5\/5\) met \$\{jargonTip\("rotatie", "rotatie"\)\}\./);
  const apps = readFileSync(new URL("../src/apps.js", import.meta.url), "utf8");
  assert.match(apps, /id="studio-council-task"[^`]*title="\$\{esc\(jargonText\("selfwork"\)\)\}"/);
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.jargon\{[^}]*cursor:help/);
  assert.match(css, /\.jargon::after\{[^}]*content:attr\(data-tip\)/);
  assert.match(css, /\.jargon:hover::after,\.jargon:focus::after,\.jargon:focus-visible::after\{[^}]*opacity:1;visibility:visible\}/);
});
