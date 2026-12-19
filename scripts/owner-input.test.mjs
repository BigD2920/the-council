// Tests voor scripts/owner-input.mjs — node --test scripts/owner-input.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ROOT,
  MAX_ATTACHMENT_BYTES,
  validateData,
  validatePrivateData,
  buildEntry,
  buildPrivateEntry,
  importAttachment,
  renderMarkdown,
  renderPrivateMarkdown,
  loadData,
  loadPrivateData,
  slugify,
  isInsideRepo,
  priveDataPath,
  priveAttachmentsDir,
} from "./owner-input.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, "owner-input.mjs");
const SHIPPED_DATA = join(ROOT, "docs", "owner-input", "input.json");
const SHIPPED_REPORT = join(ROOT, "docs", "owner-input", "OWNER_INPUT.md");

function entry(over = {}) {
  return {
    id: "in-2026-12-19-voorbeeld",
    date: "2026-12-19",
    bron: "eigenaar via chat",
    samenvatting: "Geschoonde samenvatting van een eigenaarverzoek over het rapport.",
    goedgekeurd: true,
    ...over,
  };
}
const dataOf = (...entries) => ({ version: 2, entries });

test("slugify maakt veilige korte slugs", () => {
  assert.equal(slugify("AI-rapport link!"), "ai-rapport-link");
  assert.equal(slugify("  "), "invoer");
  assert.equal(slugify("Eén, twee, drie"), "een-twee-drie");
  assert.ok(slugify("x".repeat(200)).length <= 40);
});

test("validateData: publiek schema v2 met alleen goedgekeurde samenvattingen", () => {
  assert.deepEqual(validateData(dataOf(entry(), entry({ id: "in-2026-12-19-tweede" }))), []);
  assert.deepEqual(validateData(dataOf()), []);
  const has = (d, fragment) => {
    const errs = validateData(d);
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht '${fragment}', kreeg ${JSON.stringify(errs)}`);
  };
  has({ version: 1, entries: [] }, "version moet 2");
  has({ version: 2, entries: "x" }, "entries ontbreekt");
  has(dataOf(entry({ id: "x" })), "id ongeldig");
  has(dataOf(entry(), entry()), "dubbele id");
  has(dataOf(entry({ date: "19-12-2026" })), "date moet JJJJ-MM-DD");
  has(dataOf(entry({ bron: " " })), "bron ontbreekt");
  has(dataOf(entry({ samenvatting: " " })), "samenvatting ontbreekt");
  has(dataOf(entry({ goedgekeurd: false })), "goedgekeurd moet true zijn");
  has(dataOf(entry({ goedgekeurd: "ja" })), "goedgekeurd moet true zijn");
  has(dataOf(entry({ tekst: "ruwe eigenaarstekst" })), "geen ruwe tekst of bijlagen");
  has(dataOf(entry({ bijlagen: ["foto.png"] })), "geen ruwe tekst of bijlagen");
  has(dataOf(entry({ extra: 1 })), "onbekend veld");
  has(dataOf(entry({ samenvatting: "Token: " + "sk-proj-" + "A".repeat(30) })), "mogelijk een geheim");
  has(dataOf(entry({ samenvatting: "Sessie: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnopqrstuvwxyz" })), "mogelijk een geheim");
  has(dataOf(entry({ samenvatting: "Token gho_" + "a".repeat(30) })), "mogelijk een geheim");
  has(dataOf(entry({ samenvatting: "Mail me op jan.jansen@example.com" })), "mogelijk een geheim");
  has(dataOf(entry({ bron: "ghp_" + "b".repeat(30) })), "mogelijk een geheim");
  assert.deepEqual(validateData(dataOf(entry({ samenvatting: "Gewone goedgekeurde samenvatting." }))), []);
});

test("buildEntry: unieke ids per datum/titel en altijd goedgekeurd", () => {
  const a = buildEntry({ bron: "eigenaar", titel: "AI-rapport link", samenvatting: "Hallo wereld", date: "2026-12-19" });
  assert.equal(a.id, "in-2026-12-19-ai-rapport-link");
  assert.equal(a.goedgekeurd, true);
  assert.deepEqual(Object.keys(a).sort(), ["bron", "date", "goedgekeurd", "id", "samenvatting"]);
  const b = buildEntry({ bron: "eigenaar", titel: "AI-rapport link", samenvatting: "Hallo wereld", date: "2026-12-19", existingIds: [a.id] });
  assert.equal(b.id, "in-2026-12-19-ai-rapport-link-2");
});

test("importAttachment: kopieert, hergebruikt identieke bestanden en maakt unieke namen", () => {
  const dir = mkdtempSync(join(tmpdir(), "owner-input-att-"));
  try {
    const src = join(dir, "bron");
    mkdirSync(src);
    const a = join(src, "foto.png");
    const b = join(src, "sub");
    mkdirSync(b);
    writeFileSync(a, Buffer.from([1, 2, 3, 4]));
    const out = join(dir, "bijlagen");
    assert.deepEqual(importAttachment(a, out), { name: "foto.png", copied: true });
    assert.deepEqual(importAttachment(a, out), { name: "foto.png", copied: false });
    assert.equal(readFileSync(join(out, "foto.png")).length, 4);

    const other = join(b, "foto.png");
    writeFileSync(other, Buffer.from([9, 9, 9]));
    assert.deepEqual(importAttachment(other, out), { name: "foto-2.png", copied: true });
    assert.equal(readFileSync(join(out, "foto-2.png"))[0], 9);

    assert.throws(() => importAttachment(join(src, "bestaat-niet.png"), out), /niet gevonden/);
    const big = join(src, "groot.bin");
    writeFileSync(big, Buffer.alloc(MAX_ATTACHMENT_BYTES + 1));
    assert.throws(() => importAttachment(big, out), /te groot/);
    assert.deepEqual(readdirSync(out).sort(), ["foto-2.png", "foto.png"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("renderMarkdown: alleen goedgekeurde samenvattingen, geen uploads of ruwe tekst", () => {
  const md = renderMarkdown(dataOf(
    entry({ samenvatting: "Regel een\nRegel twee" }),
    entry({ id: "in-2026-12-20-tweede", date: "2026-12-20", samenvatting: "Tweede samenvatting" }),
  ), { datum: "2026-12-19" });
  for (const fragment of [
    "# Eigenaar-invoerarchief — goedgekeurde samenvattingen",
    "Peildatum: 2026-12-19 · Goedgekeurde samenvattingen: 2",
    "Alleen **expliciet goedgekeurde, geschoonde samenvattingen**",
    "### 2026-12-19 — `in-2026-12-19-voorbeeld`",
    "**Bron:** eigenaar via chat · **Goedgekeurd voor publicatie:** ja",
    "> Regel een\n> Regel twee",
    "### 2026-12-20 — `in-2026-12-20-tweede`",
    "node scripts/owner-input.mjs publiceer --samenvatting",
    "node scripts/owner-input.mjs archiveer --tekst",
  ]) assert.ok(md.includes(fragment), `mist: ${fragment}`);
  assert.ok(!md.includes("!["));
  assert.ok(md.endsWith("\n"));
  assert.match(renderMarkdown(dataOf(), { datum: "2026-12-19" }), /Nog geen goedgekeurde samenvattingen vastgelegd/);
});

test("CLI: publiceer publiceert alleen expliciet goedgekeurde, geschoonde samenvattingen", () => {
  const dir = mkdtempSync(join(tmpdir(), "owner-input-pub-"));
  const dataFile = join(dir, "input.json");
  const outFile = join(dir, "OWNER_INPUT.md");
  const env = { ...process.env, AI_OWNER_INPUT_DATA: dataFile, AI_OWNER_INPUT_OUTPUT: outFile };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  try {
    assert.match(run("verify"), /OK: 0 goedgekeurde samenvattingen/);
    assert.match(run("list"), /Nog geen goedgekeurde samenvattingen/);

    // Zonder --goedgekeurd, met ruwe tekst of met een bijlage weigert het commando en schrijft niets.
    runFail("publiceer", "--samenvatting", "Eigenaar wil X.", "--datum", "2026-12-19");
    runFail("publiceer", "--goedgekeurd", "--tekst", "Ruwe eigenaarstekst.", "--datum", "2026-12-19");
    const upload = join(dir, "upload.png");
    writeFileSync(upload, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    runFail("publiceer", "--goedgekeurd", "--samenvatting", "Samenvatting met upload.", "--bijlage", upload, "--datum", "2026-12-19");
    assert.ok(!existsSync(dataFile), "geen publiek databestand");
    assert.ok(!existsSync(outFile), "geen publiek rapport");

    const ok = run("publiceer", "--samenvatting", "Eigenaar vraagt om een vaste rapportlink onderaan elk bericht.", "--goedgekeurd", "--bron", "opencode-v2", "--titel", "test-samenvatting", "--datum", "2026-12-19");
    assert.match(ok, /Gepubliceerd: in-2026-12-19-test-samenvatting \(goedgekeurde samenvatting\)/);
    const data = JSON.parse(readFileSync(dataFile, "utf8"));
    assert.equal(data.version, 2);
    assert.equal(data.entries.length, 1);
    assert.equal(data.entries[0].samenvatting, "Eigenaar vraagt om een vaste rapportlink onderaan elk bericht.");
    assert.equal(data.entries[0].goedgekeurd, true);
    assert.equal("tekst" in data.entries[0], false);
    assert.equal("bijlagen" in data.entries[0], false);
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(data));

    // Zelfde titel nogmaals: uniek id (-2)
    const again = run("publiceer", "--samenvatting", "Tweede goedgekeurde samenvatting.", "--goedgekeurd", "--bron", "opencode-v2", "--titel", "test-samenvatting", "--datum", "2026-12-19");
    assert.match(again, /Gepubliceerd: in-2026-12-19-test-samenvatting-2/);
    assert.match(run("verify"), /OK: 2 goedgekeurde samenvattingen/);
    assert.match(run("list"), /in-2026-12-19-test-samenvatting · 2026-12-19 · opencode-v2 :: Eigenaar vraagt/);
    assert.match(run("render"), /Geschreven:/);
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(loadData(dataFile)));

    // Geheimen, persoonsgegevens en foute datum worden geweigerd zonder te schrijven.
    const before = readFileSync(dataFile, "utf8");
    runFail("publiceer", "--samenvatting", "Mijn mail is jan.jansen@example.com", "--goedgekeurd", "--datum", "2026-12-19");
    runFail("publiceer", "--goedgekeurd", "--samenvatting", "Token ghp_" + "a".repeat(30), "--datum", "2026-12-19");
    runFail("publiceer", "--goedgekeurd", "--samenvatting", "Foute datum", "--datum", "19-12-2026");
    assert.equal(readFileSync(dataFile, "utf8"), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("validatePrivateData: ruwe records met bijlagen; geheimen en persoonsgegevens geweigerd", () => {
  const priv = { version: 1, entries: [{ id: "in-2026-12-19-prive", date: "2026-12-19", bron: "eigenaar", tekst: "Ruwe tekst.", bijlagen: ["upload.png"] }] };
  assert.deepEqual(validatePrivateData(priv, { attachments: ["upload.png"] }), []);
  assert.ok(validatePrivateData(priv, { attachments: [] }).some(e => e.includes("ontbreekt")));
  assert.ok(validatePrivateData({ version: 1, entries: [{ ...priv.entries[0], tekst: "Mijn mail is jan.jansen@example.com" }] }).some(e => e.includes("mogelijk een geheim")));
  assert.ok(validatePrivateData({ version: 1, entries: [{ ...priv.entries[0], bijlagen: ["../geheim.png"] }] }).some(e => e.includes("ongeldige bijlagennaam")));
  const built = buildPrivateEntry({ bron: "eigenaar", titel: "Ruw", tekst: "Hallo", bijlagen: ["upload.png"], date: "2026-12-19" });
  assert.equal(built.id, "in-2026-12-19-ruw");
  assert.equal(built.goedgekeurd, undefined);
});

test("CLI: archiveer bewaart ruwe invoer en uploads lokaal/privé buiten de repo", () => {
  const base = mkdtempSync(join(tmpdir(), "owner-input-prive-"));
  const privDir = join(base, "prive");
  const pubData = join(base, "publiek-input.json");
  const pubOut = join(base, "publiek-OWNER_INPUT.md");
  const env = { ...process.env, AI_OWNER_INPUT_PRIVE_DIR: privDir, AI_OWNER_INPUT_DATA: pubData, AI_OWNER_INPUT_OUTPUT: pubOut };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  try {
    const upload = join(base, "upload.png");
    writeFileSync(upload, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const ok = run("archiveer", "--tekst", "Ruwe eigenaarstekst voor het priv\u00e9-archief.", "--bron", "opencode-v2", "--titel", "ruw", "--bijlage", upload, "--datum", "2026-12-19");
    assert.match(ok, /Priv\u00e9 vastgelegd: in-2026-12-19-ruw \(\+1 bijlage\(n\): upload\.png\)/);
    assert.match(ok, /niet committen/);
    assert.ok(existsSync(priveDataPath(privDir)));
    assert.deepEqual(readdirSync(priveAttachmentsDir(privDir)), ["upload.png"]);
    assert.ok(existsSync(join(privDir, "PRIVE_ARCHIEF.md")));
    const priv = loadPrivateData(privDir);
    assert.equal(priv.entries[0].tekst, "Ruwe eigenaarstekst voor het priv\u00e9-archief.");
    assert.deepEqual(priv.entries[0].bijlagen, ["upload.png"]);
    assert.equal("goedgekeurd" in priv.entries[0], false);
    assert.equal(readFileSync(join(privDir, "PRIVE_ARCHIEF.md"), "utf8"), renderPrivateMarkdown(priv));
    // De publieke repo-bestanden zijn niet aangeraakt.
    assert.ok(!existsSync(pubData), "geen publiek databestand");
    assert.ok(!existsSync(pubOut), "geen publiek rapport");

    // Geheimen worden ook privé geweigerd en een ontbrekende bijlage schrijft niets.
    runFail("archiveer", "--tekst", "Token ghp_" + "a".repeat(30), "--datum", "2026-12-19");
    runFail("archiveer", "--tekst", "Met ontbrekende bijlage", "--bijlage", join(base, "bestaat-niet.png"), "--datum", "2026-12-19");
    assert.equal(loadPrivateData(privDir).entries.length, 1);

    // Het privé-archief mag nooit in de publieke repo staan.
    assert.ok(isInsideRepo(join(ROOT, "docs", "owner-input")));
    const envInside = { ...env, AI_OWNER_INPUT_PRIVE_DIR: join(ROOT, "docs", "owner-input", "prive-test") };
    assert.throws(() => execFileSync(process.execPath, [SCRIPT, "archiveer", "--tekst", "Mag niet in de repo.", "--datum", "2026-12-19"], { env: envInside, encoding: "utf8", stdio: "pipe" }));
    assert.ok(!existsSync(join(ROOT, "docs", "owner-input", "prive-test")), "niets in de publieke repo geschreven");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("de echte invoerdata is publiek v2, goedgekeurd en OWNER_INPUT.md is exact in sync", () => {
  const data = loadData(SHIPPED_DATA);
  assert.equal(data.version, 2);
  assert.deepEqual(validateData(data), []);
  for (const e of data.entries) {
    assert.equal(e.goedgekeurd, true);
    assert.ok(!("tekst" in e) && !("bijlagen" in e), "geen ruwe tekst of bijlagen in het publieke archief");
  }
  assert.ok(data.entries.length >= 2, "minstens de eerste eigenaarinstructies zijn als goedgekeurde samenvatting vastgelegd");
  const shipped = readFileSync(SHIPPED_REPORT, "utf8").replace(/\r\n/g, "\n");
  assert.equal(shipped, renderMarkdown(data), "draai `node scripts/owner-input.mjs render` na elke wijziging");
  assert.ok(!existsSync(join(dirname(SHIPPED_DATA), "bijlagen")), "geen publieke bijlagenmap");
});

test("renderMarkdown: escapet ruwe HTML, pijp en ampersand in de weergave", () => {
  const md = renderMarkdown(dataOf(entry({ bron: "bron|met<p>", samenvatting: "Kijk <!-- verborgen --> en a|b & c" })), { datum: "2026-12-19" });
  assert.ok(md.includes("> Kijk &lt;!-- verborgen --> en a\\|b &amp; c"), "samenvatting escapen");
  assert.ok(md.includes("**Bron:** bron\\|met&lt;p>"), "bron escapen");
  assert.ok(!md.includes("<!-- verborgen -->"), "ruwe HTML-comment mag niet als commentaar in de md staan");
});
