// Tests voor de Samenwerkingsbewaker (scripts/guard-check.sh), met nadruk op roadmap R2:
// een PR van The Council (branch ai/council/<taak> of de oude naam council/<taak>) mag
// nooit een verboden pad uit docs/council-selfwork-policy.json raken.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const script = resolve(here, "guard-check.sh");
const policy = resolve(here, "..", "docs", "council-selfwork-policy.json");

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
  // Nep-gh: geeft altijd een lege lijst open PR's terug.
  const bin = join(dir, ".fakebin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "gh"), "#!/usr/bin/env bash\necho '[]'\n");
  chmodSync(join(bin, "gh"), 0o755);
  return { dir, base, head, bin };
}

function draai(repo, { headRef, body = "" }) {
  const r = spawnSync("bash", [script], {
    cwd: repo.dir,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${repo.bin}:${process.env.PATH}`,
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
  const r = draai(repo, { headRef: "ai/council/taak-4", body: "" });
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

test("R2: een onbekend claim-gebied wordt afgewezen", t => {
  const repo = maakRepo({ "app/src/voorbeeld.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/buffy/onbekend", body: "claim: onbekend-gebied\n" });
  assert.equal(r.status, 1);
  assert.match(r.out, /Onbekend claim-gebied/);
});

test("claim: zero-width tekens tussen claim: en gebied worden genegeerd", t => {
  const repo = maakRepo({ "app/src/voorbeeld.js": "// wijziging\n" });
  t.after(() => rmSync(repo.dir, { recursive: true, force: true }));
  const r = draai(repo, { headRef: "ai/council/taak", body: "claim:\u200bupdater\n" });
  assert.equal(r.status, 0);
  assert.match(r.out, /alles in orde/);
});
