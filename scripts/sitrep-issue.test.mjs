import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  MARKER, parseInstructionIssue, applyInstruction, applyIssueFile, TITLE_MAX, TEXT_MAX,
} from "./sitrep-issue.mjs";

const owner = { author_association: "OWNER", labels: [{ name: "instructie" }] };
const pageBody = title => `${MARKER}\n### Titel\n${title}\n\n### Instructie\nDoe X en meld het resultaat.\n\n---\nSoort: instructie voor AI's\nVan: eigenaar\nEen AI: neem deze instructie over.`;

test("parseInstructionIssue leest een issue vanaf de sitrep-pagina", () => {
  const parsed = parseInstructionIssue({ number: 170, title: "Instructie", body: pageBody("Alles reviewen"), ...owner }, { date: "2026-12-19" });
  assert.equal(parsed.isInstruction, true);
  assert.equal(parsed.instruction.id, "inst-issue-170");
  assert.equal(parsed.instruction.title, "Alles reviewen");
  assert.equal(parsed.instruction.text, "Doe X en meld het resultaat.");
  assert.equal(parsed.instruction.date, "2026-12-19");
  assert.equal(parsed.instruction.status, "open");
});

test("parseInstructionIssue leest een ingevuld GitHub-issueformulier", () => {
  const body = "### Titel\n\nAlle PR's afwerken\n\n### Instructie\n\nLos conflicten op en draai de tests.\n\n### Controle\n\n- [X] Geen sleutels";
  const parsed = parseInstructionIssue({ number: 171, title: "[Instructie] Alle PR's afwerken", body, author_association: "OWNER", labels: [] });
  assert.equal(parsed.isInstruction, true);
  assert.equal(parsed.instruction.title, "Alle PR's afwerken");
  assert.equal(parsed.instruction.text, "Los conflicten op en draai de tests.");
});

test("parseInstructionIssue valt terug op de issue-titel als de secties ontbreken", () => {
  const body = "[Instructie] Test alles\n\n\n---\nSoort: instructie voor AI's\nVan: eigenaar";
  const parsed = parseInstructionIssue({ number: 172, title: "[Instructie] Test alles", body: `${MARKER}\n${body}`, author_association: "MEMBER", labels: [] });
  assert.equal(parsed.instruction.title, "Test alles");
  assert.equal(parsed.instruction.text, "[Instructie] Test alles");
});

test("parseInstructionIssue negeert een gewoon issue en issues van buitenstaanders", () => {
  assert.deepEqual(parseInstructionIssue({ number: 5, title: "Bug", body: "Iets stuk", labels: [{ name: "bug" }], author_association: "NONE" }), { isInstruction: false });
  const outsider = parseInstructionIssue({ number: 6, title: "Hack", body: pageBody("Doe kwaads"), labels: [{ name: "instructie" }], author_association: "NONE" });
  assert.equal(outsider.isInstruction, true);
  assert.equal(outsider.ignored, true);
  assert.equal(outsider.instruction, undefined);
});

test("parseInstructionIssue weigert lege of te lange invoer", () => {
  const noTitle = parseInstructionIssue({ number: 7, title: "", body: `${MARKER}\n### Instructie\nDoe X`, labels: [], author_association: "OWNER" });
  assert.match(noTitle.error, /titel/i);
  const noText = parseInstructionIssue({ number: 7, title: "Titel", body: `${MARKER}\n### Titel\nTitel`, labels: [], author_association: "OWNER" });
  assert.match(noText.error, /tekst/i);
  const longTitle = parseInstructionIssue({ number: 7, title: "x".repeat(TITLE_MAX + 1), body: pageBody("x".repeat(TITLE_MAX + 1)), labels: [], author_association: "OWNER" });
  assert.match(longTitle.error, /te lang/i);
  const longText = parseInstructionIssue({ number: 7, title: "Titel", body: `${MARKER}\n### Titel\nTitel\n\n### Instructie\n${"x".repeat(TEXT_MAX + 1)}`, labels: [], author_association: "OWNER" });
  assert.match(longText.error, /te lang/i);
});

test("applyInstruction voegt toe, werkt bij en opent een gewijzigde instructie opnieuw", () => {
  const first = parseInstructionIssue({ number: 170, title: "x", body: pageBody("Doe X"), ...owner }, { date: "2026-12-19" }).instruction;
  let result = applyInstruction({ instructions: [], updates: [] }, first, { date: "2026-12-19" });
  assert.equal(result.changed, true);
  assert.equal(result.data.instructions.length, 1);
  assert.equal(result.data.instructions[0].status, "open");
  assert.equal(result.data.updates[0].by, "sitrep-actie");
  assert.equal(result.data.updates[0].text, "Instructie uit issue #170 toegevoegd aan de sitrep.");

  const again = applyInstruction(result.data, first, { date: "2026-12-20" });
  assert.equal(again.changed, false, "identieke instructie verandert niets");

  const done = JSON.parse(JSON.stringify(result.data));
  done.instructions[0].status = "uitgevoerd";
  const changedInput = { ...first, text: "Doe Y" };
  const updated = applyInstruction(done, changedInput, { date: "2026-12-21" });
  assert.equal(updated.changed, true);
  assert.equal(updated.data.instructions.length, 1, "zelfde issue-id blijft één instructie");
  assert.equal(updated.data.instructions[0].text, "Doe Y");
  assert.equal(updated.data.instructions[0].status, "open", "gewijzigde instructie moet opnieuw gedaan worden");
  assert.equal(new Set(updated.data.updates.map(u => u.text)).size, updated.data.updates.length);
});

test("applyIssueFile schrijft data.json en slaat niet-instructies over", () => {
  const dir = mkdtempSync(join(tmpdir(), "sitrep-issue-"));
  try {
    const issueFile = join(dir, "issue.json");
    const dataFile = join(dir, "data.json");
    const resultFile = join(dir, "result.json");
    writeFileSync(dataFile, JSON.stringify({ version: 1, updatedBy: "x", instructions: [] }));
    writeFileSync(issueFile, JSON.stringify({ number: 173, title: "x", body: pageBody("Nieuwe taak"), ...owner }));
    const res = applyIssueFile(issueFile, { dataFile, resultFile });
    assert.equal(res.status, "ok");
    assert.equal(res.changed, true);
    const data = JSON.parse(readFileSync(dataFile, "utf8"));
    assert.equal(data.instructions[0].id, "inst-issue-173");
    assert.equal(data.updatedBy, "sitrep-actie");
    assert.equal(JSON.parse(readFileSync(resultFile, "utf8")).changed, true);

    writeFileSync(issueFile, JSON.stringify({ number: 174, title: "Bug", body: "stuk", labels: [{ name: "bug" }], author_association: "NONE" }));
    const skip = applyIssueFile(issueFile, { dataFile, resultFile });
    assert.equal(skip.status, "skip");
    assert.deepEqual(JSON.parse(readFileSync(resultFile, "utf8")), { instruction: false, changed: false });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("de workflow, het issueformulier en de sitrep-pagina zijn op elkaar aangesloten", () => {
  const workflow = readFileSync(new URL("../.github/workflows/sitrep-instructies.yml", import.meta.url), "utf8");
  assert.ok(workflow.includes("issues:"), "de workflow start bij een issue");
  assert.ok(workflow.includes("contents: write") && workflow.includes("pull-requests: write"), "de workflow kan een branch en PR maken");
  assert.ok(!workflow.includes("pull_request_target"), "geen pull_request_target");
  assert.ok(!/secrets\./i.test(workflow), "de workflow gebruikt geen geheimen");
  assert.ok(workflow.includes("scripts/sitrep-issue.mjs apply"), "de workflow draait het verwerkscript");
  assert.ok(workflow.includes("node scripts/sitrep.mjs build"), "de workflow werkt de sitrep bij");

  const template = readFileSync(new URL("../.github/ISSUE_TEMPLATE/instructie.yml", import.meta.url), "utf8");
  assert.ok(template.includes("label: Titel") && template.includes("label: Instructie"), "formuliervelden passen bij het script");
  assert.ok(template.includes("instructie"), "het formulier krijgt het label instructie");

  const html = readFileSync(new URL("../docs/sitrep/index.html", import.meta.url), "utf8");
  assert.ok(html.includes(`<!-- sitrep-instructie -->`), "de pagina zet de marker in het issue");
  assert.ok(html.includes("Sitrep-instructies"), "de pagina noemt de automatische workflow");
});
