// Tests voor de Samenwerkingsbewaker (scripts/guard-check.sh), met nadruk op roadmap R2:
// een PR van The Council (branch ai/council/<taak> of de oude naam council/<taak>) mag
// nooit een verboden pad uit docs/council-selfwork-policy.json raken.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadClaimAreas, checkAgentsTable, extractClaimTable } from "./claim-areas.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const script = resolve(here, "guard-check.sh");
const policy = resolve(here, "..", "docs", "council-selfwork-policy.json");
const claimAreas = resolve(here, "..", "docs", "claim-areas.json");
const agentsPath = resolve(here, "..", "AGENTS.md");

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, `git ${args.join(" ")} faalde: ${r.stderr}`);
  return r.stdout.trim();
}

/** Maakt een klein git-repo: een basiscommit en een tweede commit met de opgegeven bestanden. */
function maakRepo(files) {
  const dir = mkdtempSync(join(tmpdir(), "guard-check-"));
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "test@example.com"]);
  git(dir, ["config", "user.name", "Test"]);
  mkdirSync(join(dir, "docs"), { recursive: true });
  copyFileSync(policy, join(dir, "docs", "council-selfwork-policy.json"));
  copyFileSync(claimAreas, join(dir, "docs", "claim-areas.json"));
  writeFileSync(join(dir, "basis.txt"), "basis\n");
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "basis"]);
  const base = git(dir, ["rev-parse", "HEAD"]);
  for (const [pad, inhoud] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, pad)), { recursive: true });
    writeFileSync(join(dir, pad), inhoud);
  }
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "wijziging"]);
  const head = git(dir, ["rev-parse", "HEAD"]);
  // Nep-gh: geeft de open PR's terug uit open-prs.json (standaard een lege lijst).
  const bin = join(dir, ".fakebin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "open-prs.json"), "[]\n");
  writeFileSync(join(bin, "gh"), '#!/usr/bin/env bash\ncat "${FAKE_GH_OPEN_PRS:-/dev/null}" 2>/dev/null || echo \'[]\'\n');
  chmodSync(join(bin, "gh"), 0o755);
  return { dir, base, head, bin };
}

const posix = pad => String(pad).replace(/\\/g, "/");

function draai(repo, { headRef, body = "", openPrs = [] }) {
  const openPrsPad = join(repo.bin, "open-prs.json");
  writeFileSync(openPrsPad, `${JSON.stringify(openPrs)}\n`);
  const scheiding = process.platform === "win32" ? ";" : ":";
  const r = spawnSync("bash", [script], {
    cwd: repo.dir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${repo.bin}${scheiding}${process.env.PATH || ""}`,
      FAKE_GH_OPEN_PRS: posix(openPrsPad),
      PR_NUMBER: "999",
      PR_BODY: body,
      PR_BASE_REF: "main",
      PR_HEAD_REF: headRef,
      BASE_SHA: repo.base,
      HEAD_SHA: repo.head,
      REPO: "BigD2920/the-council",
    },
  });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

const HERKOMST = "Gemaakt door: The Council-app 0.2.130 op Windows\nTestbewijs: npm test -> 519/519\n";

test("herkomst: een ai/council-PR zonder herkomst of testbewijs faalt, andere AI's blijven vrij", t => {
  const repo = maakRepo({ "app/src/voorbeeld.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const zonder = draai(repo, { headRef: "ai/council/taak", body: "geen herkomst\n" });
  assert.equal(zonder.status, 1);
  assert.match(zonder.out, /::error::Herkomst ontbreekt/);
  assert.match(zonder.out, /::error::Testbewijs ontbreekt/);
  const leegBewijs = draai(repo, { headRef: "ai/council/taak", body: "Gemaakt door: The Council-app 0.2.130 op Windows\nTestbewijs:\n" });
  assert.equal(leegBewijs.status, 1, leegBewijs.out);
  assert.doesNotMatch(leegBewijs.out, /Herkomst ontbreekt/);
  // De website van GitHub bewaart regeleinden als CRLF.
  assert.equal(draai(repo, { headRef: "ai/council/taak", body: HERKOMST.replace(/\n/g, "\r\n") }).status, 0);
  assert.equal(draai(repo, { headRef: "ai/buffy/taak", body: "" }).status, 0);
});

test("controle-tekens: fout bij The Council, waarschuwing bij andere AI's, gewone tekst is goed", t => {
  const repo = maakRepo({ "app/src/voorbeeld.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const council = draai(repo, { headRef: "ai/council/taak", body: `${HERKOMST}\u0007pp/src\n` });
  assert.equal(council.status, 1);
  assert.match(council.out, /::error::.*controle-tekens/);
  const ander = draai(repo, { headRef: "ai/kilo/taak", body: "\u0007pp/src\n" });
  assert.equal(ander.status, 0, ander.out);
  assert.match(ander.out, /::warning::.*controle-tekens/);
  assert.doesNotMatch(draai(repo, { headRef: "ai/kilo/taak", body: "é → 🎙️\ttab\r\n" }).out, /controle-tekens/);
});

test("R2: een ai/council-PR mag geen verboden pad raken", t => {
  const repo = maakRepo({ "app/src-tauri/src/updater.rs": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/council/kleine-taak", body: "claim: updater\n" });
  assert.equal(r.status, 1);
  assert.match(r.out, /verboden pad 'app\/src-tauri\/src\/updater\.rs'/);
});

test("R2: de oude branchnaam council/ valt ook onder de regel", t => {
  const repo = maakRepo({ ".github/workflows/release.yml": "name: test\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "council/taak-1", body: "claim: updater\n" });
  assert.equal(r.status, 1);
  assert.match(r.out, /verboden pad '\.github\/workflows\/release\.yml'/);
});

test("R2: een verboden map geldt voor alles eronder (app/scripts/)", t => {
  const repo = maakRepo({ "app/scripts/sign-windows.mjs": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/council/taak-2", body: "claim: updater\n" });
  assert.equal(r.status, 1);
  assert.match(r.out, /verboden pad 'app\/scripts\/sign-windows\.mjs'/);
});

test("R2: een ai/council-PR mag docs/COUNCIL_SELF_WORK.md niet wijzigen", t => {
  const repo = maakRepo({ "docs/COUNCIL_SELF_WORK.md": "# wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/council/taak-3", body: "claim: council-self\n" });
  assert.equal(r.status, 1);
  assert.match(r.out, /verboden pad 'docs\/COUNCIL_SELF_WORK\.md'/);
});

test("R2: een ai/council-PR op een gewoon pad is in orde", t => {
  const repo = maakRepo({ "app/src/voorbeeld.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/council/taak-4", body: HERKOMST });
  assert.equal(r.status, 0);
  assert.match(r.out, /alles in orde/);
});

test("R2: een PR van een andere AI op dat pad mag wel, mits geclaimd", t => {
  const repo = maakRepo({ "app/src-tauri/src/updater.rs": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/buffy/update-fix", body: "claim: updater\n" });
  assert.equal(r.status, 0);
  assert.match(r.out, /alles in orde/);
});

test("pariteit: docs/claim-areas.json en de claimtabel in AGENTS.md zijn exact gelijk", () => {
  const data = loadClaimAreas(claimAreas);
  const ids = data.gebieden.map(g => g.id);
  assert.ok(ids.includes("memory"), "memory hoort bij de beschermde gebieden");
  assert.ok(ids.includes("changelog") && ids.includes("handoff"), "changelog en handoff zijn eigen gebieden");
  assert.equal(data.gebieden.find(g => g.id === "changelog").gedeeld, true);
  assert.equal(data.gebieden.find(g => g.id === "handoff").gedeeld, true);
  assert.notEqual(data.gebieden.find(g => g.id === "rules").gedeeld, true, "rules blijft exclusief");
  const agents = readFileSync(agentsPath, "utf8");
  const res = checkAgentsTable(agents, data);
  assert.equal(res.ok, true, `AGENTS.md wijkt af van docs/claim-areas.json:\n${res.problemen.join("\n")}`);
  assert.equal(extractClaimTable(agents).filter(l => /^\| `/.test(l)).length, ids.length);
  // De checker zelf moet een afwijking ook echt zien.
  const kapot = agents.replace("| `memory` |", "| `memory-oud` |");
  assert.equal(checkAgentsTable(kapot, data).ok, false);
});

test("memory: de bewaker eist claim: memory (stond wel in AGENTS.md, niet in de guard)", t => {
  const repo = maakRepo({ "app/src/personal-memory.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const zonder = draai(repo, { headRef: "ai/opencode-v2/memory-fix", body: "" });
  assert.equal(zonder.status, 1, zonder.out);
  assert.match(zonder.out, /Gewijzigde gebieden: memory/);
  assert.match(zonder.out, /gebied 'memory' maar claimt het niet/);
  const met = draai(repo, { headRef: "ai/opencode-v2/memory-fix", body: "claim: memory\n" });
  assert.equal(met.status, 0, met.out);
});

test("changelog en handoff zijn eigen gedeelde gebieden, niet langer onderdeel van rules", t => {
  const repo = maakRepo({ "CHANGELOG.md": "## Unreleased\n- eigen regel\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const zonder = draai(repo, { headRef: "ai/opencode-v2/docs", body: "" });
  assert.equal(zonder.status, 1, zonder.out);
  assert.match(zonder.out, /gebied 'changelog' maar claimt het niet/);
  assert.doesNotMatch(zonder.out, /gebied 'rules'/);
  const met = draai(repo, { headRef: "ai/opencode-v2/docs", body: "claim: changelog\n" });
  assert.equal(met.status, 0, met.out);

  const repo2 = maakRepo({ "AGENT_HANDOFF.md": "# handoff\n" });
  t.after(() => rmSync(repo2.dir, { recursive: true, force: true }));
  const handoffZonder = draai(repo2, { headRef: "ai/opencode-v2/docs", body: "" });
  assert.equal(handoffZonder.status, 1, handoffZonder.out);
  assert.match(handoffZonder.out, /gebied 'handoff' maar claimt het niet/);
  const handoffMet = draai(repo2, { headRef: "ai/opencode-v2/docs", body: "claim: handoff\n" });
  assert.equal(handoffMet.status, 0, handoffMet.out);
});

test("rules dekt ook LEES_DIT_EERST.md, automerge.yml, de guardtest en de claimgebieden-tooling", t => {
  const repo = maakRepo({
    "LEES_DIT_EERST.md": "# x\n",
    ".github/workflows/automerge.yml": "name: x\n",
    "scripts/claim-areas.mjs": "// x\n",
    "scripts/guard-check.test.mjs": "// x\n",
  });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const zonder = draai(repo, { headRef: "ai/opencode-v2/regels", body: "" });
  assert.equal(zonder.status, 1, zonder.out);
  assert.match(zonder.out, /Gewijzigde gebieden: rules/);
  assert.match(zonder.out, /gebied 'rules' maar claimt het niet/);
  const met = draai(repo, { headRef: "ai/opencode-v2/regels", body: "claim: rules\n" });
  assert.equal(met.status, 0, met.out);
});

test("gedeelde gebieden blokkeren andere open PR's niet; rules blijft exclusief", t => {
  const ander = [{
    number: 123,
    body: "claim: changelog\nclaim: handoff\nclaim: rules\n",
    head: { ref: "ai/andere-ai/regels", repo: { full_name: "BigD2920/the-council" } },
  }];

  // Alleen CHANGELOG gewijzigd: twee open PR's die allebei changelog claimen botsen niet.
  const repoA = maakRepo({ "CHANGELOG.md": "## Unreleased\n- eigen regel\n" });
  t.after(() => rmSync(repoA.dir, { recursive: true, force: true }));
  const gedeeld = draai(repoA, { headRef: "ai/opencode-v2/docs", body: "claim: changelog\n", openPrs: ander });
  assert.equal(gedeeld.status, 0, gedeeld.out);
  assert.match(gedeeld.out, /Gebied 'changelog' is gedeeld/);

  // De situatie uit werkorder 6: een andere open PR claimt changelog/handoff, deze PR
  // wijzigt naast de CHANGELOG ook regels (claim: rules). Geen blokkade meer.
  const anderDocs = [{ ...ander[0], number: 124, body: "claim: changelog\nclaim: handoff\n" }];
  const repoB = maakRepo({ "CHANGELOG.md": "## Unreleased\n- eigen regel\n", "AGENTS.md": "# regels\n" });
  t.after(() => rmSync(repoB.dir, { recursive: true, force: true }));
  const gecombineerd = draai(repoB, {
    headRef: "ai/opencode-v2/regels",
    body: "claim: rules\nclaim: changelog\n",
    openPrs: anderDocs,
  });
  assert.equal(gecombineerd.status, 0, gecombineerd.out);

  // De eigen PR (#999) telt niet als conflict met zichzelf.
  const eigen = draai(repoB, {
    headRef: "ai/opencode-v2/regels",
    body: "claim: rules\nclaim: changelog\n",
    openPrs: [{ ...ander[0], number: 999 }],
  });
  assert.equal(eigen.status, 0, eigen.out);

  // Een exclusief gebied als rules blijft wel botsen met een andere open PR.
  const repoC = maakRepo({ "AGENTS.md": "# regels\n" });
  t.after(() => rmSync(repoC.dir, { recursive: true, force: true }));
  const clash = draai(repoC, { headRef: "ai/opencode-v2/regels", body: "claim: rules\n", openPrs: ander });
  assert.equal(clash.status, 1, clash.out);
  assert.match(clash.out, /gebied 'rules' is al geclaimd door open PR #123/);
});
