import test from "node:test";
import assert from "node:assert/strict";
import {
  EUROPEAN_LOCAL_CATALOG,
  isLocalModelInstalled,
  assessHardwareFit,
  filterEuropeanCatalog,
  europeanCatalogPanel,
} from "../src/observatory.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("Europese lokale modelbibliotheek (Issue #31): herkomst, geverifieerde bronnen en geen ongeteste pulls", () => {
  assert.ok(EUROPEAN_LOCAL_CATALOG.length >= 6);
  const ids = new Set(EUROPEAN_LOCAL_CATALOG.map(e => e.id));
  for (const required of ["mistral-7b", "apertus-8b", "eurollm-9b", "salamandra-7b", "bielik-11b", "teuken-7b"]) {
    assert.ok(ids.has(required), `verwacht Europees model ${required}`);
  }
  for (const e of EUROPEAN_LOCAL_CATALOG) {
    assert.ok(e.developer && e.country && e.originType && e.license && e.sourceUrl.startsWith("https://") && e.checkedAt);
    if (e.downloadable) {
      assert.ok(e.pullTag.length > 0, `${e.id} is downloadbaar maar mist pullTag`);
    } else {
      assert.ok(e.unavailableReason && e.pullTag === "", `${e.id} moet eerlijke reden tonen als het niet downloadbaar is`);
    }
  }
});

test("filterEuropeanCatalog, assessHardwareFit en isLocalModelInstalled (geen valse installatie)", () => {
  assert.equal(filterEuropeanCatalog({ country: "Zwitserland" }).length, 1);
  assert.equal(filterEuropeanCatalog({ query: "salamandra" })[0].country, "Spanje");
  assert.ok(filterEuropeanCatalog({ maxDiskGb: 5 }).every(e => e.diskGb <= 5));
  assert.ok(filterEuropeanCatalog({ onlyDownloadable: true }).every(e => e.downloadable));
  assert.ok(filterEuropeanCatalog({ onlyDownloadable: true }).every(e => e.id !== "poro-34b"));

  const apertus = EUROPEAN_LOCAL_CATALOG.find(e => e.id === "apertus-8b");
  const bielik = EUROPEAN_LOCAL_CATALOG.find(e => e.id === "bielik-11b");
  assert.equal(assessHardwareFit(apertus, 16).tier, "good");
  assert.equal(assessHardwareFit(bielik, 8).tier, "heavy");

  // Geen valse installatiemelding zolang Ollama het model niet bevestigt.
  assert.equal(isLocalModelInstalled(apertus, []), false);
  assert.equal(isLocalModelInstalled(apertus, ["llama3.1:8b"]), false);
  assert.equal(isLocalModelInstalled(apertus, ["hf.co/unsloth/Apertus-8B-Instruct-2509-GGUF:UD-Q4_K_XL"]), true);

  const html = europeanCatalogPanel({}, { models: { ollama: ["mistral:7b"] }, busy: {}, results: {} }, esc);
  assert.match(html, /eu-library-panel/);
  assert.match(html, /Geïnstalleerd in Ollama/);
  assert.match(html, /data-eu-pull="apertus-8b"/);
  assert.match(html, /Niet direct via Ollama/);
});
