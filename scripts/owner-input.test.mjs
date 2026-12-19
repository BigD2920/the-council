// Tests voor scripts/owner-input.mjs — node --test scripts/owner-input.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  MAX_ATTACHMENT_BYTES,
  validateData,
  buildEntry,
  importAttachment,
  renderMarkdown,
  loadData,
  slugify,
} from "./owner-input.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const SCRIPT = join(HERE, "owner-input.mjs");
const SHIPPED_DATA = join(ROOT, "docs", "owner-input", "input.json");
const SHIPPED_REPORT = join(ROOT, "docs", "owner-input", "OWNER_INPUT.md");

function entry(over = {}) {
  return {
    id: "in-2026-12-19-voorbeeld",
    date: "2026-12-19",
    bron: "eigenaar via chat",
    tekst: "Alles wat ik zeg moet in de repo ter referentie.",
    bijlagen: [],
    ...over,
  };
}
const dataOf = (...entries) => ({ version: 1, entries });

test("slugify maakt veilige korte slugs", () => {
  assert.equal(slugify("AI-rapport link!"), "ai-rapport-link");
  assert.equal(slugify("  "), "invoer");
  assert.equal(slugify("Eén, twee, drie"), "een-twee-drie");
  assert.ok(slugify("x".repeat(200)).length <= 40);
});

test("validateData: geldige records en foute invoer", () => {
  assert.deepEqual(validateData(dataOf(entry(), entry({ id: "in-2026-12-19-tweede" }))), []);
  assert.deepEqual(validateData(dataOf(entry({ bijlagen: ["foto.png"] }))), []);
  const has = (d, fragment) => {
    const errs = validateData(d);
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht '${fragment}', kreeg ${JSON.stringify(errs)}`);
  };
  assert.ok(validateData({ version: 2, entries: [] }).some(e => e.includes("version moet 1")));
  has(dataOf(entry({ id: "x" })), "id ongeldig");
  has(dataOf(entry(), entry()), "dubbele id");
  has(dataOf(entry({ date: "19-12-2026" })), "date moet JJJJ-MM-DD");
  has(dataOf(entry({ bron: " " })), "bron ontbreekt");
  has(dataOf(entry({ tekst: " " })), "tekst ontbreekt");
  has(dataOf(entry({ tekst: "token ghp_abcdefghijklmnopqrstuvwxyz0123456789" })), "mogelijk een geheim");
  has(dataOf(entry({ bijlagen: ["../geheim.png"] })), "ongeldige bijlagennaam");
  has(dataOf(entry({ bijlagen: ["a.png", "a.png"] })), "dubbele bijlage");
  assert.ok(validateData(dataOf(entry({ bijlagen: ["foto.png"] })), { attachments: [] }).some(e => e.includes("ontbreekt")));
  assert.deepEqual(validateData(dataOf(entry({ bijlagen: ["foto.png"] })), { attachments: ["foto.png"] }), []);
});

test("buildEntry: unieke ids per datum/titel", () => {
  const a = buildEntry({ bron: "eigenaar", titel: "AI-rapport link", tekst: "Hallo wereld", date: "2026-12-19" });
  assert.equal(a.id, "in-2026-12-19-ai-rapport-link");
  const b = buildEntry({ bron: "eigenaar", titel: "AI-rapport link", tekst: "Hallo wereld", date: "2026-12-19", existingIds: [a.id] });
  assert.equal(b.id, "in-2026-12-19-ai-rapport-link-2");
  assert.deepEqual(b.bijlagen, []);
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

test("renderMarkdown: verbatim tekst, afbeeldings-embed, link en lege staat", () => {
  const md = renderMarkdown(dataOf(
    entry({ tekst: "Regel een\nRegel twee", bijlagen: ["upload.png", "notitie.pdf"] }),
    entry({ id: "in-2026-12-20-tweede", date: "2026-12-20", tekst: "Tweede opmerking" }),
  ), { datum: "2026-12-19" });
  for (const fragment of [
    "# Eigenaar-invoerarchief",
    "Peildatum: 2026-12-19 · Records: 2 · Bijlagen: 2",
    "Uitzondering:** een kleine bugfix",
    "### 2026-12-19 — `in-2026-12-19-voorbeeld`",
    "> Regel een\n> Regel twee",
    "![upload.png](bijlagen/upload.png)",
    "- [notitie.pdf](bijlagen/notitie.pdf)",
    "### 2026-12-20 — `in-2026-12-20-tweede`",
    "node scripts/owner-input.mjs add --tekst",
  ]) assert.ok(md.includes(fragment), `mist: ${fragment}`);
  assert.ok(md.endsWith("\n"));
  assert.match(renderMarkdown(dataOf(), { datum: "2026-12-19" }), /Nog geen eigenaar-invoer vastgelegd/);
});

test("CLI: add, bijlagen, list, verify en render end-to-end in een tijdelijke map", () => {
  const dir = mkdtempSync(join(tmpdir(), "owner-input-cli-"));
  const dataFile = join(dir, "input.json");
  const outFile = join(dir, "OWNER_INPUT.md");
  const attDir = join(dir, "bijlagen");
  const env = { ...process.env, AI_OWNER_INPUT_DATA: dataFile, AI_OWNER_INPUT_OUTPUT: outFile };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  try {
    const upload = join(dir, "upload.png");
    writeFileSync(upload, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    assert.match(run("verify"), /OK: 0 eigenaar-invoerrecords/);
    assert.match(run("list"), /Nog geen eigenaar-invoer/);

    const added = run("add", "--tekst", "Onthoud dit voorlater.", "--bron", "opencode-v2", "--titel", "test-upload", "--bijlage", upload, "--datum", "2026-12-19");
    assert.match(added, /Vastgelegd: in-2026-12-19-test-upload \(\+1 bijlage\(n\): upload\.png\)/);
    assert.ok(existsSync(dataFile));
    assert.ok(existsSync(outFile));
    assert.deepEqual(readdirSync(attDir), ["upload.png"]);
    const data = JSON.parse(readFileSync(dataFile, "utf8"));
    assert.equal(data.version, 1);
    assert.equal(data.entries.length, 1);
    assert.equal(data.entries[0].tekst, "Onthoud dit voorlater.");
    assert.equal(data.entries[0].bron, "opencode-v2");
    assert.deepEqual(data.entries[0].bijlagen, ["upload.png"]);
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(data));

    // Zelfde tekst nog eens: uniek id (met -2) en identiek bestand wordt hergebruikt
    const again = run("add", "--tekst", "Onthoud dit voorlater.", "--bron", "opencode-v2", "--titel", "test-upload", "--bijlage", upload, "--datum", "2026-12-19");
    assert.match(again, /Vastgelegd: in-2026-12-19-test-upload-2/);
    assert.deepEqual(readdirSync(attDir), ["upload.png"]);

    // Foute invoer schrijft niets weg
    const before = readFileSync(dataFile, "utf8");
    runFail("add", "--tekst", "x");
    runFail("add", "--tekst", "Mijn token ghp_abcdefghijklmnopqrstuvwxyz0123456789");
    runFail("add", "--tekst", "Met ontbrekende bijlage", "--bijlage", join(dir, "bestaat-niet.png"));
    runFail("add", "--tekst", "Met foute datum", "--datum", "19-12-2026");
    assert.equal(readFileSync(dataFile, "utf8"), before);
    assert.deepEqual(readdirSync(attDir), ["upload.png"]);

    assert.match(run("verify"), /OK: 2 eigenaar-invoerrecords, 2 bijlagen/);
    assert.match(run("list"), /in-2026-12-19-test-upload · 2026-12-19 · opencode-v2 · 1 bijlage\(n\) :: Onthoud dit voorlater\./);
    assert.match(run("render"), /Geschreven:/);
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(loadData(dataFile)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("de echte invoerdata is geldig en OWNER_INPUT.md is exact in sync", () => {
  const data = loadData(SHIPPED_DATA);
  assert.equal(data.version, 1);
  const dir = dirname(SHIPPED_DATA);
  const attDir = join(dir, "bijlagen");
  const attachments = existsSync(attDir) ? readdirSync(attDir) : [];
  assert.deepEqual(validateData(data, { attachments }), []);
  const shipped = readFileSync(SHIPPED_REPORT, "utf8").replace(/\r\n/g, "\n");
  assert.equal(shipped, renderMarkdown(data), "draai `node scripts/owner-input.mjs render` na elke wijziging");
  assert.ok(data.entries.length >= 2, "minstens de twee eigenaarinstructies van vandaag zijn vastgelegd");
});

test("validateData: weigert geheimen en persoonsgegevens in tekst en bron", () => {
  const has = (d, fragment = "mogelijk een geheim") => {
    const errs = validateData(d);
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht '${fragment}', kreeg ${JSON.stringify(errs)}`);
  };
  has(dataOf(entry({ tekst: "Token: " + "sk-proj-" + "A".repeat(30) })));
  has(dataOf(entry({ tekst: "Sessie: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnopqrstuvwxyz" })));
  has(dataOf(entry({ tekst: "Token gho_" + "a".repeat(30) })));
  has(dataOf(entry({ tekst: "Mail me op jan.jansen@example.com" })));
  has(dataOf(entry({ tekst: "Mijn wachtwoord is geheim123" })));
  has(dataOf(entry({ bron: "ghp_" + "b".repeat(30) })));
  assert.deepEqual(validateData(dataOf(entry({ tekst: "Onthoud dit voorlater." }))), []);
});

test("CLI: weigert geheimen in tekst, bron en bijlage zonder weesbestanden", () => {
  const dir = mkdtempSync(join(tmpdir(), "owner-input-secret-"));
  const dataFile = join(dir, "input.json");
  const outFile = join(dir, "OWNER_INPUT.md");
  const attDir = join(dir, "bijlagen");
  const env = { ...process.env, AI_OWNER_INPUT_DATA: dataFile, AI_OWNER_INPUT_OUTPUT: outFile };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  try {
    const secretFile = join(dir, "notitie.txt");
    writeFileSync(secretFile, "Hier staat een sleutel: sk-proj-" + "A".repeat(30) + "\n");
    runFail("add", "--tekst", "Bekijk deze notitie", "--bijlage", secretFile, "--datum", "2026-12-19");
    assert.ok(!existsSync(dataFile), "geen record weggeschreven");
    assert.ok(!existsSync(attDir) || readdirSync(attDir).length === 0, "geen bijlage gekopieerd");
    runFail("add", "--tekst", "Mijn mail is jan.jansen@example.com", "--datum", "2026-12-19");
    runFail("add", "--tekst", "Normale tekst", "--bron", "ghp_" + "b".repeat(30), "--datum", "2026-12-19");
    assert.ok(!existsSync(dataFile));
    const ok = run("add", "--tekst", "Gewone herinnering zonder geheimen.", "--datum", "2026-12-19");
    assert.match(ok, /Vastgelegd: in-2026-12-19-/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("renderMarkdown: escapet ruwe HTML, pijp en ampersand in de weergave", () => {
  const md = renderMarkdown(dataOf(entry({ bron: "bron|met<p>", tekst: "Kijk <!-- verborgen --> en a|b & c" })), { datum: "2026-12-19" });
  assert.ok(md.includes("> Kijk &lt;!-- verborgen --> en a\\|b &amp; c"), "tekst escapen");
  assert.ok(md.includes("**Bron:** bron\\|met&lt;p>"), "bron escapen");
  assert.ok(!md.includes("<!-- verborgen -->"), "ruwe HTML-comment mag niet als commentaar in de md staan");
});
