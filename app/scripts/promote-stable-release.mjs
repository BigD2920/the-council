#!/usr/bin/env node
// Bevordert hoogstens één keer per week een bestaande, volledig groene en ondertekende
// testversie (prerelease) tot stabiele release. Pure functies zijn exporteerbaar voor tests;
// de CLI gebruikt execFileSync("gh", [...]) zonder shell-interpolatie.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const REQUIRED_RELEASE_CHECKS = ["build", "publish"];
export const OPTIONAL_GATE_CHECKS = ["build-android", "guard", "scripttests"];
const PROMOTED_MARKER_RE = /<!--\s*stable-promoted-at:\s*([^\s>]+)\s*-->/i;

/** Parseert strikt een releasetag zoals "v0.2.140" naar [0, 2, 140], anders null. */
export function parseVersion(tag) {
  const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(String(tag || "").trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Vergelijkt twee parsed versietuples (of strings via parseVersion). */
export function compareVersions(a, b) {
  const va = Array.isArray(a) ? a : parseVersion(a);
  const vb = Array.isArray(b) ? b : parseVersion(b);
  if (!va && !vb) return 0;
  if (!va) return -1;
  if (!vb) return 1;
  for (let i = 0; i < 3; i++) {
    if (va[i] !== vb[i]) return va[i] - vb[i];
  }
  return 0;
}

/** Leest de eerdere promotietijd uit de release-notities, indien aanwezig. */
export function extractStablePromotedAt(body) {
  const match = PROMOTED_MARKER_RE.exec(String(body || ""));
  if (!match) return 0;
  const ms = Date.parse(match[1]);
  return Number.isFinite(ms) ? ms : 0;
}

/** Hoogste bekende tijdstip waarop een release stabiel werd (publicatie of promotie). */
export function effectiveStableTimestamp(release) {
  const publishedMs = Date.parse(String(release?.published_at || release?.created_at || ""));
  const promotedMs = extractStablePromotedAt(release?.body);
  return Math.max(Number.isFinite(publishedMs) ? publishedMs : 0, promotedMs);
}

/** Controleert of er minstens `minIntervalMs` (standaard 7 dagen) verstreken is sinds de laatste stabiele release. */
export function checkWeeklyCadence(releases, nowMs = Date.now(), minIntervalMs = WEEK_MS) {
  const stable = (Array.isArray(releases) ? releases : [])
    .filter(r => r && !r.draft && !r.prerelease && parseVersion(r.tag_name));
  if (!stable.length) {
    return { allowed: true, lastStable: null, nextAllowedAt: null, reason: "" };
  }
  let latestStable = stable[0];
  let latestTs = effectiveStableTimestamp(latestStable);
  for (const r of stable.slice(1)) {
    const ts = effectiveStableTimestamp(r);
    if (ts > latestTs || (ts === latestTs && compareVersions(r.tag_name, latestStable.tag_name) > 0)) {
      latestStable = r;
      latestTs = ts;
    }
  }
  if (!latestTs) {
    return { allowed: true, lastStable: latestStable, nextAllowedAt: null, reason: "" };
  }
  const elapsed = nowMs - latestTs;
  if (elapsed < minIntervalMs) {
    const nextAllowedAt = new Date(latestTs + minIntervalMs).toISOString();
    return {
      allowed: false,
      lastStable: latestStable,
      nextAllowedAt,
      reason: `De laatste stabiele release (${latestStable.tag_name}) is minder dan 7 dagen oud. Eerstvolgende promotie mogelijk vanaf ${nextAllowedAt}.`,
    };
  }
  return { allowed: true, lastStable: latestStable, nextAllowedAt: null, reason: "" };
}

/** Controleert dat een release alle ondertekende Windows-bestanden bevat. */
export function hasRequiredSignedAssets(release) {
  const names = (Array.isArray(release?.assets) ? release.assets : [])
    .map(a => String(a?.name || ""));
  const hasSums = names.includes("SHA256SUMS.txt");
  const hasSig = names.includes("SHA256SUMS.txt.sig");
  const exeCount = names.filter(n => n.toLowerCase().endsWith("-setup.exe")).length;
  const msiCount = names.filter(n => n.toLowerCase().endsWith(".msi")).length;
  const ok = hasSums && hasSig && exeCount === 1 && msiCount === 1;
  if (ok) return { ok: true, missing: [] };
  const missing = [];
  if (!hasSums) missing.push("SHA256SUMS.txt");
  if (!hasSig) missing.push("SHA256SUMS.txt.sig");
  if (exeCount !== 1) missing.push(`precies 1 -setup.exe (gevonden: ${exeCount})`);
  if (msiCount !== 1) missing.push(`precies 1 .msi (gevonden: ${msiCount})`);
  return { ok: false, missing };
}

/**
 * Verifieert dat de vereiste releasechecks (`build`, `publish`) op de commit groen zijn,
 * en dat eventuele aanwezige poortchecks (`build-android`, `guard`, `scripttests`) ook niet falen.
 * Losse cron-jobs (`werkwatch`, `instructie`, `triage`, `overzicht`, `merge`) blokkeren promotie niet.
 */
export function verifyCommitChecks(checkRuns, commitStatus = null) {
  const runs = Array.isArray(checkRuns) ? checkRuns : [];
  const latestByName = new Map();
  for (const run of runs) {
    const name = String(run?.name || "").trim().toLowerCase();
    if (!name) continue;
    const prev = latestByName.get(name);
    const ts = Date.parse(String(run?.completed_at || run?.started_at || "")) || 0;
    const prevTs = prev ? (Date.parse(String(prev.completed_at || prev.started_at || "")) || 0) : -1;
    const id = Number(run?.id) || 0;
    const prevId = prev ? (Number(prev.id) || 0) : -1;
    if (!prev || ts > prevTs || (ts === prevTs && id >= prevId)) {
      latestByName.set(name, run);
    }
  }

  const errors = [];
  for (const req of REQUIRED_RELEASE_CHECKS) {
    const run = latestByName.get(req);
    if (!run) {
      errors.push(`Vereiste check '${req}' ontbreekt op deze commit.`);
    } else if (run.status !== "completed" || run.conclusion !== "success") {
      errors.push(`Vereiste check '${req}' is niet groen (status: ${run.status}, conclusie: ${run.conclusion || "geen"}).`);
    }
  }
  for (const opt of OPTIONAL_GATE_CHECKS) {
    const run = latestByName.get(opt);
    if (!run) continue;
    const okConclusion = ["success", "skipped", "neutral"].includes(run.conclusion);
    if (run.status !== "completed" || !okConclusion) {
      errors.push(`Check '${opt}' is niet groen (status: ${run.status}, conclusie: ${run.conclusion || "geen"}).`);
    }
  }
  if (commitStatus && Number(commitStatus.total_count) > 0 && commitStatus.state !== "success") {
    errors.push(`Commit status is '${commitStatus.state}' in plaats van 'success'.`);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Kiest de testversie (prerelease) die gepromoveerd mag worden tot stabiele release.
 * Houdt rekening met de weeklimiet, strikt hogere versie dan de laatste stabiele release,
 * geldige tag en verplichte ondertekende assets.
 */
export function selectPromotionCandidate({ releases, requestedTag = "", nowMs = Date.now(), minIntervalMs = WEEK_MS } = {}) {
  const list = Array.isArray(releases) ? releases : [];
  const cadence = checkWeeklyCadence(list, nowMs, minIntervalMs);
  if (!cadence.allowed) {
    return { ok: false, reason: cadence.reason, candidate: null, cadence };
  }

  const currentStableTag = cadence.lastStable?.tag_name || "";
  const req = String(requestedTag || "").trim();
  let candidate = null;
  if (req) {
    if (!parseVersion(req)) {
      return { ok: false, reason: `Ongeldige tag '${req}'. Verwacht formaat: vX.Y.Z.`, candidate: null, cadence };
    }
    candidate = list.find(r => r && r.tag_name === req) || null;
    if (!candidate) {
      return { ok: false, reason: `Testversie ${req} niet gevonden in de nieuwste 30 releases.`, candidate: null, cadence };
    }
    if (candidate.draft) {
      return { ok: false, reason: `Release ${req} is nog een concept (draft).`, candidate: null, cadence };
    }
    if (!candidate.prerelease) {
      return { ok: false, reason: `Release ${req} is al een stabiele release.`, candidate: null, cadence };
    }
  } else {
    const candidates = list
      .filter(r => r && !r.draft && r.prerelease && parseVersion(r.tag_name))
      .sort((a, b) => compareVersions(b.tag_name, a.tag_name));
    candidate = candidates[0] || null;
    if (!candidate) {
      return { ok: false, reason: "Geen testversie (prerelease) gevonden om te promoveren.", candidate: null, cadence };
    }
  }

  if (currentStableTag && compareVersions(candidate.tag_name, currentStableTag) <= 0) {
    return {
      ok: false,
      reason: `Kandidaat ${candidate.tag_name} is niet nieuwer dan de huidige stabiele release (${currentStableTag}).`,
      candidate: null,
      cadence,
    };
  }

  const assets = hasRequiredSignedAssets(candidate);
  if (!assets.ok) {
    return {
      ok: false,
      reason: `Release ${candidate.tag_name} mist verplichte bestanden: ${assets.missing.join(", ")}.`,
      candidate: null,
      cadence,
    };
  }

  return { ok: true, reason: "", candidate, cadence };
}

/** Voegt de stabiele promotietijd (verborgen marker + leesbare regel) toe aan de release-notities. */
export function buildPromotedNotes(existingBody, nowIso = new Date().toISOString()) {
  const cleaned = String(existingBody || "").replace(PROMOTED_MARKER_RE, "").trim();
  const marker = `<!-- stable-promoted-at: ${nowIso} -->`;
  const line = `Gepromoveerd naar stabiele release op ${nowIso}.`;
  return cleaned ? `${cleaned}\n\n${line}\n${marker}` : `${line}\n${marker}`;
}

function ghJson(endpoint) {
  const raw = execFileSync("gh", ["api", endpoint], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(raw);
}

function main() {
  const apply = process.argv.includes("--apply");
  const repo = process.env.REPO || "BigD2920/the-council";
  const requestedTag = process.env.TARGET_TAG || "";
  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);

  const releases = ghJson(`repos/${repo}/releases?per_page=30`);
  const selection = selectPromotionCandidate({ releases, requestedTag, nowMs });
  if (!selection.ok) {
    console.error(`Promotie geweigerd: ${selection.reason}`);
    process.exit(1);
  }
  const candidate = selection.candidate;
  const sha = String(candidate.target_commitish || "").trim();
  if (!/^[0-9a-f]{40}$/i.test(sha)) {
    console.error(`Promotie geweigerd: release ${candidate.tag_name} heeft geen geldige commit-SHA (${sha || "leeg"}).`);
    process.exit(1);
  }

  const checkRunsResp = ghJson(`repos/${repo}/commits/${sha}/check-runs?per_page=100`);
  const commitStatus = ghJson(`repos/${repo}/commits/${sha}/status`);
  const checks = verifyCommitChecks(checkRunsResp?.check_runs || [], commitStatus);
  if (!checks.ok) {
    console.error(`Promotie geweigerd voor ${candidate.tag_name} (${sha}):`);
    for (const err of checks.errors) console.error(`- ${err}`);
    process.exit(1);
  }

  const notes = buildPromotedNotes(candidate.body, nowIso);
  console.log(`Kandidaat goedgekeurd: ${candidate.tag_name} (${sha})`);
  if (!apply) {
    console.log("Dry-run: geef --apply mee om daadwerkelijk te promoveren.");
    return;
  }

  execFileSync(
    "gh",
    [
      "release",
      "edit",
      candidate.tag_name,
      "--repo",
      repo,
      "--prerelease=false",
      "--latest",
      "--title",
      `The Council ${candidate.tag_name}`,
      "--notes",
      notes,
    ],
    { stdio: "inherit" },
  );
  console.log(`Gepromoveerd: ${candidate.tag_name} is nu de nieuwste stabiele release.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
