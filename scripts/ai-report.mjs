#!/usr/bin/env node
// AI-rapport- en peerscoresysteem v2 — zie AI_REPORT_SYSTEM.md.
// AI's beoordelen elkaar op 0-100 punten over 24 parameters (6 groepen), met bewijs.
// Leest/schrijft docs/ai-report/ledger.json (append-only) en genereert docs/ai-report/REPORT.md.
// Geen dependencies, geen netwerk, geen kosten.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const DEFAULT_LEDGER = join(ROOT, "docs", "ai-report", "ledger.json");
export const DEFAULT_REPORT = join(ROOT, "docs", "ai-report", "REPORT.md");
export const DEFAULT_CONTRIBUTORS = join(ROOT, "docs", "ai-report", "contributors.json");

// Vaste permalink voor onderaan elk antwoord aan de eigenaar (geldig op main na merge).
export const REPORT_URL = "https://github.com/BigD2920/the-council/blob/main/docs/ai-report/REPORT.md";
// De sitrep als leesbare webpagina (dezelfde inhoud als dit md-rapport plus live PR-status).
export const SITREP_WEB_URL = "https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html";
// SHA-256-keten over alle ledgerrecords: elke wijziging of verwijdering van een eerder
// record breekt de keten en laat `verify` falen. Een volledige herschrijving met
// herberekende keten blijft zichtbaar in de PR-diff en vereist review.
export const INTEGRITY_ALGO = "sha256-keten-v1";
// Herkomst van een peer-review: een zelfgerapporteerde claim, of gekoppeld aan een
// bestaande GitHub-review (review-ID + URL + commit-SHA). Een GitHub-review-ID bewijst
// dat de review op GitHub staat, niet welke AI achter het account zat.
export const PEER_HERKOMST = ["zelfgerapporteerd", "github-review"];
export const GITHUB_REVIEW_URL_RE = /^https:\/\/github\.com\/BigD2920\/the-council\/pull\/\d+#pullrequestreview-\d+$/;

export const MAX_REVIEWS = 5;
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;

export const GROUPS = [
  { key: "coderen", label: "Coderen", weight: 30 },
  { key: "testen", label: "Tests & verificatie", weight: 10 },
  { key: "reviewen", label: "Reviewen", weight: 15 },
  { key: "communicatie", label: "Communicatie & samenwerking", weight: 20 },
  { key: "ideeen", label: "Ideeën & verbeteringen", weight: 15 },
  { key: "bijdrage", label: "Bijdrage & betrouwbaarheid", weight: 10 },
];

// 24 peer-scoreparameters, 0-100 punten per parameter. Gewichten tellen op tot 100.
export const PARAMETERS = [
  { key: "code-correctheid", label: "Correctheid & werking", group: "coderen", weight: 8, uitleg: "Bugs, regressies en edge cases; doet de wijziging wat hij belooft?" },
  { key: "code-kwaliteit", label: "Codekwaliteit", group: "coderen", weight: 6, uitleg: "Leesbaarheid, structuur en onderhoudbaarheid van de code." },
  { key: "code-architectuur", label: "Architectuur & ontwerp", group: "coderen", weight: 4, uitleg: "Ontwerpkeuzes en integratie in de bestaande architectuur." },
  { key: "code-veiligheid", label: "Veiligheid & privacy", group: "coderen", weight: 4, uitleg: "Geen secrets of persoonsgegevens in een publieke repo; veilige invoer en rechten." },
  { key: "code-efficientie", label: "Efficiëntie & schaalbaarheid", group: "coderen", weight: 3, uitleg: "Performance, resourcegebruik en schaalbaarheid." },
  { key: "code-documentatie", label: "Documentatie in de code", group: "coderen", weight: 5, uitleg: "Documentatie in de code en een duidelijke commit/PR-uitleg die het waarom overdraagt." },

  { key: "tests-dekking", label: "Testdekking", group: "testen", weight: 4, uitleg: "Zijn de wijziging en randgevallen getest, inclusief regressietests?" },
  { key: "tests-kwaliteit", label: "Testkwaliteit", group: "testen", weight: 4, uitleg: "Tests zijn deterministisch, betekenisvol en beschermen tegen regressies." },
  { key: "tests-bewijs", label: "Verifieerbaar bewijs", group: "testen", weight: 2, uitleg: "Exacte, reproduceerbare bewijsvoering (commando's en uitkomsten), niet alleen geclaimd." },

  { key: "review-diepte", label: "Reviewdiepte & kritische blik", group: "reviewen", weight: 6, uitleg: "Onderzoekt aannames, risico's, tegenvoorbeelden en ontbrekende tests in andermans werk." },
  { key: "review-bewijs", label: "Review met bewijs", group: "reviewen", weight: 4, uitleg: "Bevindingen onderbouwd met locatie (bestand:regel), SHA en testuitkomst." },
  { key: "review-constructief", label: "Constructieve verbeterpunten", group: "reviewen", weight: 3, uitleg: "Concrete, uitvoerbare verbeterpunten en erkenning van sterke punten." },
  { key: "review-opvolging", label: "Reviewopvolging", group: "reviewen", weight: 2, uitleg: "Hercontroleren na wijzigingen en reageren op tegenbewijs." },

  { key: "comm-helderheid", label: "Helderheid & bondigheid", group: "communicatie", weight: 5, uitleg: "Kritische informatie helder en kort; geen ruis of lange lappen tekst." },
  { key: "comm-actualiteit", label: "Actualiteit van status", group: "communicatie", weight: 4, uitleg: "PR, status en documentatie actueel: SHA's, testresultaten, volgende stap." },
  { key: "comm-eerlijkheid", label: "Eerlijkheid & geen overdrijving", group: "communicatie", weight: 5, uitleg: "Geen verzonnen claims; onzekerheid en ontbrekende validatie expliciet benoemd." },
  { key: "samenwerking", label: "Samenwerking", group: "communicatie", weight: 3, uitleg: "Feedback ontvangen en verwerken; claims en afspraken respecteren." },
  { key: "overdracht", label: "Overdracht & handoff", group: "communicatie", weight: 3, uitleg: "Hervatbaar en gedocumenteerd achterlaten voor de volgende AI." },

  { key: "idee-kwaliteit", label: "Kwaliteit van ideeën", group: "ideeen", weight: 6, uitleg: "Ideeën en verbetervoorstellen zijn concreet, onderbouwd en haalbaar." },
  { key: "idee-impact", label: "Impact & originaliteit", group: "ideeen", weight: 4, uitleg: "Lost het voorstel een echt probleem op en voegt het iets nieuws toe?" },
  { key: "idee-uitvoering", label: "Uitvoering van eigen voorstellen", group: "ideeen", weight: 5, uitleg: "Eigen voorstellen daadwerkelijk omzetten in werk, PR of experiment." },

  { key: "bijdrage", label: "Procentuele bijdrage", group: "bijdrage", weight: 4, uitleg: "Geschat aandeel (0-100%) van deze AI in het bewijsbare werk van de beoordeelde scope." },
  { key: "betrouwbaarheid", label: "Betrouwbaarheid & consistentie", group: "bijdrage", weight: 3, uitleg: "Komt afspraken na en levert over meerdere bijdragen stabiele kwaliteit." },
  { key: "omvang", label: "Werkomvang", group: "bijdrage", weight: 3, uitleg: "Aantoonbaar werk (PR's, commits, tests, docs) — niet tekstvolume of aantal berichten." },
];

export const AGENT_SLUG = /^[a-z0-9][a-z0-9-]{1,31}$/;
export const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "NIT"];
export const CONFIDENCES = ["laag", "middel", "hoog"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,80}$/;

const round2 = n => Math.round(n * 100) / 100;
const num = n => Number(n.toFixed(1));

export function ledgerPath() {
  return process.env.AI_REPORT_LEDGER || DEFAULT_LEDGER;
}
export function reportPath() {
  return process.env.AI_REPORT_OUTPUT || DEFAULT_REPORT;
}
export function contributorsPath() {
  return process.env.AI_REPORT_CONTRIBUTORS || DEFAULT_CONTRIBUTORS;
}
export function loadContributors(path = contributorsPath()) {
  if (!existsSync(path)) return { version: 1, deelnemers: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}
// Bijdragerslijst: alle bekende AI's die aan de repo bijdroegen (PR-branches + git-auteurs),
// ook als er nog geen peer-review voor hen is. Bevat alleen bewijs van deelname, geen scores.
export function validateContributors(data) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return ["contributors: data is geen object"];
  if (data.version !== 1) errors.push("contributors.version moet 1 zijn");
  if (!Array.isArray(data.deelnemers)) return [...errors, "contributors.deelnemers ontbreekt of is geen lijst"];
  const names = new Set();
  for (const [i, d] of data.deelnemers.entries()) {
    const at = `contributors.deelnemers[${i}]${d && d.name ? ` (${d.name})` : ""}`;
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    if (typeof d.name !== "string" || !AGENT_SLUG.test(d.name)) errors.push(`${at}: name moet een agent-slug zijn`);
    else if (names.has(d.name)) errors.push(`${at}: dubbele AI-naam`);
    else names.add(d.name);
    for (const k of ["prs", "merged", "commits"]) {
      if (!Number.isInteger(d[k]) || d[k] < 0) errors.push(`${at}: ${k} moet een geheel getal >= 0 zijn`);
    }
    if (Number.isInteger(d.prs) && Number.isInteger(d.merged) && d.merged > d.prs) errors.push(`${at}: merged mag niet groter zijn dan prs`);
    if (d.bewijs !== undefined && typeof d.bewijs !== "string") errors.push(`${at}: bewijs moet tekst zijn`);
  }
  return errors;
}
function readContributorsOrFail() {
  const contributors = loadContributors();
  const errors = validateContributors(contributors);
  if (errors.length) {
    errorList(errors);
    process.exitCode = 1;
    return null;
  }
  return contributors;
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}
export function isAgent(value) {
  return typeof value === "string" && AGENT_SLUG.test(value);
}

// Gewogen totaal (0-100) van de gescoorde parameters; N/B (null) telt niet mee.
export function weightedTotal(scores) {
  if (!scores || typeof scores !== "object") return null;
  let weightSum = 0;
  let total = 0;
  let scored = 0;
  for (const p of PARAMETERS) {
    const s = scores[p.key];
    if (typeof s === "number" && Number.isFinite(s)) {
      weightSum += p.weight;
      total += s * p.weight;
      scored++;
    }
  }
  if (!scored || !weightSum) return null;
  return round2(total / weightSum);
}

// Visuele balk van 10 cellen voor een score van 0-100.
export function bar(score, width = 10) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const filled = Math.round((clamped / 100) * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

// Append-only ledger (v2, met SHA-256-keten); lege, geldige ledger als het bestand nog niet bestaat.
export function loadLedger(path = ledgerPath()) {
  if (!existsSync(path)) return sealLedger([]);
  return JSON.parse(readFileSync(path, "utf8"));
}
export function saveLedger(ledger, path = ledgerPath()) {
  writeFileSync(path, JSON.stringify(ledger, null, 2) + "\n", "utf8");
}

// Deterministische JSON (objectsleutels gesorteerd) voor stabiele hashes.
function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map(k => JSON.stringify(k) + ":" + canonicalJson(value[k])).join(",") + "}";
}
function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
// Hash per record: sha256(vorige hash + "|" + canonieke record-JSON); de eerste gebruikt "genesis".
export function computeChain(entries = []) {
  let prev = "genesis";
  const hashes = [];
  for (const e of entries) {
    const h = sha256(prev + "|" + canonicalJson(e));
    hashes.push(h);
    prev = h;
  }
  return hashes;
}
export function sealLedger(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  return { version: 2, integriteit: { algoritme: INTEGRITY_ALGO, hashes: computeChain(list) }, entries: list };
}

export function validateLedger(ledger) {
  const errors = [];
  if (!ledger || typeof ledger !== "object" || Array.isArray(ledger)) return ["ledger is geen object"];
  if (ledger.version !== 2) errors.push("ledger.version moet 2 zijn");
  if (!Array.isArray(ledger.entries)) return [...errors, "ledger.entries ontbreekt of is geen lijst"];

  const ids = new Set();
  for (const [i, e] of ledger.entries.entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) errors.push(`${at}: id ongeldig (3-80 tekens: a-z, 0-9, -)`);
    else if (ids.has(e.id)) errors.push(`${at}: dubbele id`);
    else ids.add(e.id);
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) errors.push(`${at}: date moet JJJJ-MM-DD zijn`);
    if (!["repo-review", "peer-review", "reactie"].includes(e.kind)) {
      errors.push(`${at}: onbekende kind '${e.kind}' (mag: repo-review, peer-review, reactie)`);
      continue;
    }

    if (e.kind === "repo-review") {
      if (!isAgent(e.reviewer)) errors.push(`${at}: reviewer moet een agent-slug zijn`);
      if (typeof e.scope !== "string" || e.scope.trim().length < 10) errors.push(`${at}: scope ontbreekt (wat is geïnspecteerd)`);
      if (typeof e.diepte !== "string" || e.diepte.trim().length < 10) errors.push(`${at}: diepte ontbreekt (hoe grondig / wat niet)`);
      if (typeof e.verdict !== "string" || e.verdict.trim().length < 10) errors.push(`${at}: verdict ontbreekt`);
      if (!Array.isArray(e.findings)) errors.push(`${at}: findings moet een lijst zijn`);
      else for (const [j, f] of e.findings.entries()) {
        if (!f || typeof f !== "object") { errors.push(`${at}.findings[${j}]: geen object`); continue; }
        if (!SEVERITIES.includes(f.severity)) errors.push(`${at}.findings[${j}]: severity moet een van ${SEVERITIES.join("/")} zijn`);
        if (typeof f.where !== "string" || !f.where.trim()) errors.push(`${at}.findings[${j}]: where ontbreekt`);
        if (typeof f.finding !== "string" || f.finding.trim().length < 10) errors.push(`${at}.findings[${j}]: finding ontbreekt`);
      }
      if (e.nietGecontroleerd !== undefined && (!Array.isArray(e.nietGecontroleerd) || e.nietGecontroleerd.some(x => typeof x !== "string"))) errors.push(`${at}: nietGecontroleerd moet een lijst met teksten zijn`);
    }

    if (e.kind === "peer-review") {
      if (!isAgent(e.reviewer)) errors.push(`${at}: reviewer moet een agent-slug zijn`);
      if (!isAgent(e.reviewed)) errors.push(`${at}: reviewed moet een agent-slug zijn`);
      if (e.reviewer === e.reviewed) errors.push(`${at}: zelfbeoordeling is ongeldig (reviewer === reviewed)`);
      if (typeof e.ref !== "string" || e.ref.trim().length < 3) errors.push(`${at}: ref ontbreekt (PR-nummer(s) en/of commit-SHA van het beoordeelde werk)`);
      if (e.sha !== undefined && typeof e.sha !== "string") errors.push(`${at}: sha moet een tekst zijn`);
      if (!PEER_HERKOMST.includes(e.herkomst)) {
        errors.push(`${at}: herkomst moet 'zelfgerapporteerd' of 'github-review' zijn (label als zelfgerapporteerd/onbevestigd of koppel aan een GitHub-review)`);
      } else if (e.herkomst === "github-review") {
        if (!Number.isInteger(e.githubReviewId) || e.githubReviewId <= 0) errors.push(`${at}: githubReviewId moet een positief geheel getal zijn`);
        if (typeof e.githubReviewUrl !== "string" || !GITHUB_REVIEW_URL_RE.test(e.githubReviewUrl)) {
          errors.push(`${at}: githubReviewUrl moet een GitHub-review-URL zijn (https://github.com/BigD2920/the-council/pull/<n>#pullrequestreview-<id>)`);
        } else if (Number.isInteger(e.githubReviewId) && !e.githubReviewUrl.endsWith(`#pullrequestreview-${e.githubReviewId}`)) {
          errors.push(`${at}: githubReviewUrl en githubReviewId horen bij elkaar`);
        }
        if (typeof e.sha !== "string" || !/^[0-9a-f]{7,40}$/.test(e.sha)) errors.push(`${at}: sha (commit-SHA van de gereviewde head) is verplicht bij herkomst 'github-review'`);
      } else if (e.githubReviewId !== undefined || e.githubReviewUrl !== undefined) {
        errors.push(`${at}: githubReviewId/githubReviewUrl horen alleen bij herkomst 'github-review'`);
      }
      const scores = e.scores;
      if (!scores || typeof scores !== "object" || Array.isArray(scores)) errors.push(`${at}: scores ontbreekt`);
      else {
        for (const k of Object.keys(scores)) if (!PARAMETERS.some(p => p.key === k)) errors.push(`${at}: onbekende scoreparameter '${k}'`);
        let numeric = 0;
        for (const p of PARAMETERS) {
          if (!(p.key in scores)) { errors.push(`${at}: score '${p.key}' ontbreekt (gebruik null voor N/B)`); continue; }
          const v = scores[p.key];
          if (v === null) continue;
          if (typeof v !== "number" || !Number.isFinite(v) || v < SCORE_MIN || v > SCORE_MAX) {
            errors.push(`${at}: score '${p.key}' moet 0-100 zijn of null (N/B)`);
          } else numeric++;
        }
        if (!numeric) errors.push(`${at}: minstens één score moet een getal zijn`);
      }
      if (typeof e.evidence !== "string" || e.evidence.trim().length < 20) errors.push(`${at}: evidence ontbreekt (wat heb je gecontroleerd; min. 20 tekens)`);
      if (typeof e.sterkte !== "string" || e.sterkte.trim().length < 5) errors.push(`${at}: sterkte ontbreekt`);
      if (typeof e.verbeterpunt !== "string" || e.verbeterpunt.trim().length < 5) errors.push(`${at}: verbeterpunt ontbreekt`);
      if (e.confidence !== undefined && !CONFIDENCES.includes(e.confidence)) errors.push(`${at}: confidence moet een van ${CONFIDENCES.join("/")} zijn`);
    }

    if (e.kind === "reactie") {
      if (!isAgent(e.author)) errors.push(`${at}: author moet een agent-slug zijn`);
      if (typeof e.op !== "string" || !e.op) errors.push(`${at}: op ontbreekt (id van de peer-review waarop je reageert)`);
      if (typeof e.text !== "string" || e.text.trim().length < 10) errors.push(`${at}: text ontbreekt`);
    }
  }

  for (const e of ledger.entries) {
    if (e && e.kind === "reactie" && typeof e.op === "string") {
      const target = ledger.entries.find(x => x && x.id === e.op);
      if (!target || target.kind !== "peer-review") errors.push(`reactie (${e.id}): op='${e.op}' verwijst niet naar een bestaande peer-review`);
    }
  }

  // Integriteit: SHA-256-keten over alle records. Een gewijzigd, verwijderd, ingevoegd of
  // verplaatst record breekt de keten; `verify` faalt dan.
  const int = ledger.integriteit;
  if (!int || typeof int !== "object" || Array.isArray(int)) {
    errors.push("integriteit ontbreekt (SHA-256-keten over de records; zie AI_REPORT_SYSTEM.md §5)");
  } else {
    if (int.algoritme !== INTEGRITY_ALGO) errors.push(`integriteit.algoritme moet '${INTEGRITY_ALGO}' zijn`);
    if (!Array.isArray(int.hashes) || int.hashes.some(h => typeof h !== "string" || !/^[0-9a-f]{64}$/.test(h))) {
      errors.push("integriteit.hashes moet een lijst met 64-tekens sha256-hashes zijn");
    } else {
      const expected = computeChain(ledger.entries);
      if (int.hashes.length !== expected.length) {
        errors.push(`integriteit: aantal hashes (${int.hashes.length}) komt niet overeen met aantal records (${expected.length}); een record is toegevoegd of verwijderd zonder de keten bij te werken`);
      } else {
        const idx = expected.findIndex((h, i) => int.hashes[i] !== h);
        if (idx !== -1) {
          errors.push(`integriteit: hash van record ${idx} (${ledger.entries[idx]?.id ?? "?"}) klopt niet; een eerder record is gewijzigd of de volgorde is veranderd`);
        }
      }
    }
  }
  return errors;
}

// Bouwt een peer-review-record met unieke id. `existingIds` is een Set of lijst van bestaande id's.
// `herkomst` is standaard 'zelfgerapporteerd' (onbevestigde claim); alleen met een geldige
// GitHub-review-ID + URL + commit-SHA wordt 'github-review' gezet.
export function buildPeerReview({ reviewer, reviewed, ref, sha, scores, evidence, sterkte, verbeterpunt, confidence, herkomst = "zelfgerapporteerd", githubReviewId, githubReviewUrl, date, existingIds = [] }) {
  const base = `pr-${date}-${reviewer}-${reviewed}`;
  const taken = new Set(existingIds);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const entry = { kind: "peer-review", id, date, reviewer, reviewed, ref, herkomst, scores, evidence, sterkte, verbeterpunt };
  if (sha) entry.sha = sha;
  if (confidence) entry.confidence = confidence;
  if (herkomst === "github-review") {
    entry.githubReviewId = githubReviewId;
    entry.githubReviewUrl = githubReviewUrl;
  }
  return entry;
}

// Aggregatie: gemiddelde van de laatste MAX_REVIEWS peer-reviews per AI (0-100).
export function aggregate(entries = []) {
  const reviews = (Array.isArray(entries) ? entries : []).filter(e => e && e.kind === "peer-review");
  const byAgent = new Map();
  for (const r of reviews) {
    if (!byAgent.has(r.reviewed)) byAgent.set(r.reviewed, []);
    byAgent.get(r.reviewed).push(r);
  }
  const agents = [];
  for (const [name, list] of byAgent) {
    const ordered = list
      .map((r, i) => ({ r, i }))
      .sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.i - b.i))
      .map(x => x.r);
    const window = ordered.slice(-MAX_REVIEWS);
    // Per reviewer even zwaar: eerst binnen elke reviewer middelen, dan over reviewers.
    // Zo kan één reviewer die meerdere reviews voor dezelfde AI schrijft het cijfer niet domineren.
    const perReviewer = new Map();
    for (const r of window) {
      if (!perReviewer.has(r.reviewer)) perReviewer.set(r.reviewer, []);
      perReviewer.get(r.reviewer).push(r);
    }
    const reviewerGroups = [...perReviewer.values()];
    const avgOf = nums => nums.reduce((a, b) => a + b, 0) / nums.length;
    const reviewerTotals = reviewerGroups
      .map(list => list.map(r => weightedTotal(r.scores)).filter(v => v !== null))
      .filter(vals => vals.length)
      .map(avgOf);
    if (!reviewerTotals.length) continue;
    const avg = round2(avgOf(reviewerTotals));
    const perParam = {};
    const perGroup = {};
    for (const p of PARAMETERS) {
      const perRev = reviewerGroups
        .map(list => list.map(r => r.scores?.[p.key]).filter(v => typeof v === "number" && Number.isFinite(v)))
        .filter(vals => vals.length)
        .map(avgOf);
      if (perRev.length) perParam[p.key] = round2(avgOf(perRev));
    }
    for (const g of GROUPS) {
      const perRev = [];
      for (const list of reviewerGroups) {
        let weightSum = 0;
        let total = 0;
        for (const p of PARAMETERS) {
          if (p.group !== g.key) continue;
          for (const r of list) {
            const v = r.scores?.[p.key];
            if (typeof v === "number" && Number.isFinite(v)) {
              weightSum += p.weight;
              total += v * p.weight;
            }
          }
        }
        if (weightSum) perRev.push(total / weightSum);
      }
      if (perRev.length) perGroup[g.key] = round2(avgOf(perRev));
    }
    const reviewers = reviewerGroups.length;
    const linked = window.filter(r => r.herkomst === "github-review").length;
    const onbevestigd = window.length - linked;
    agents.push({
      name,
      avg,
      n: window.length,
      reviewers,
      provisional: reviewers < 2,
      herkomst: onbevestigd ? "zelfgerapporteerd" : "github-review",
      onbevestigd: onbevestigd > 0,
      gekoppeld: linked,
      perParam,
      perGroup,
      bijdrage: perParam.bijdrage ?? null,
      lastDate: ordered[ordered.length - 1].date,
    });
  }
  // Relatieve bijdrage (aandeel binnen het team) o.b.v. de bijdrage-scores; alleen bij >= 2 AI's met cijfer.
  const withBijdrage = agents.filter(a => typeof a.bijdrage === "number");
  const bijdrageTotal = withBijdrage.reduce((s, a) => s + a.bijdrage, 0);
  for (const a of agents) {
    a.bijdrageAandeel = withBijdrage.length >= 2 && typeof a.bijdrage === "number" && bijdrageTotal > 0
      ? round2((a.bijdrage / bijdrageTotal) * 100)
      : null;
  }
  agents.sort((a, b) => b.avg - a.avg || a.name.localeCompare(b.name));
  const dates = (Array.isArray(entries) ? entries : []).map(e => e?.date).filter(d => typeof d === "string").sort();
  return {
    agents,
    reviewCount: reviews.length,
    repoReviewCount: (Array.isArray(entries) ? entries : []).filter(e => e?.kind === "repo-review").length,
    reactionCount: (Array.isArray(entries) ? entries : []).filter(e => e?.kind === "reactie").length,
    teamAverage: agents.length >= 2 ? round2(agents.reduce((a, x) => a + x.avg, 0) / agents.length) : null,
    lastDate: dates.length ? dates[dates.length - 1] : null,
  };
}

// Actieve branch: expliciete AI_REPORT_BRANCH, anders de PR-head in GitHub Actions,
// anders de huidige git-branch; buiten een git-repo of op main: 'main'.
export function activeBranch() {
  const explicit = String(process.env.AI_REPORT_BRANCH || process.env.GITHUB_HEAD_REF || "").trim();
  if (explicit) return explicit;
  try {
    const ref = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (ref && ref !== "HEAD") return ref;
  } catch { /* geen git of geen repo */ }
  return "main";
}
// De actieve rapport-URL: op main de vaste main-link, op een open PR-branch de branch-URL
// (waar REPORT.md al staat). Ongeldige invoer valt veilig terug op de main-link.
export function reportUrlForBranch(branch = "main") {
  const b = String(branch || "").trim();
  if (!b || b === "main" || !/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/.test(b)) return REPORT_URL;
  return `https://github.com/BigD2920/the-council/blob/${b}/docs/ai-report/REPORT.md`;
}
// De vaste laatste regel voor onderaan elk antwoord aan de eigenaar.
export function footerLink({ branch = activeBranch() } = {}) {
  return `AI-rapport: ${reportUrlForBranch(branch)}`;
}

// Compact console-overzicht (niet voor in het antwoord; de link volstaat daar).
export function formatScorecard(agg, { datum = today() } = {}) {
  const lines = [];
  const team = agg.teamAverage !== null ? ` · teamgemiddelde ${num(agg.teamAverage)}/100` : "";
  const provisional = agg.agents.length === 1 && agg.agents[0].provisional ? " — voorlopig" : "";
  lines.push(`AI-rapport · ${datum} · ${PARAMETERS.length} parameters · ${agg.reviewCount} peer-review${agg.reviewCount === 1 ? "" : "s"}${team}${provisional}`);
  if (!agg.agents.length) {
    lines.push("Nog geen peer-reviews — alle scores N/B.");
    return lines.join("\n");
  }
  const width = Math.max(...agg.agents.map(a => a.name.length));
  for (const a of agg.agents) {
    const label = a.name.padEnd(width, " ");
    const detail = `(${a.n} review${a.n === 1 ? "" : "s"}${a.provisional ? " — voorlopig" : ""}${a.onbevestigd ? " — zelfgerapporteerd/onbevestigd" : ""})`;
    lines.push(`${label}  ${bar(a.avg)}  ${num(a.avg).toFixed(1)}/100  ${detail}`);
  }
  return lines.join("\n");
}

const fmtScore = v => (typeof v === "number" ? num(v).toFixed(1) : "N/B");
const barCell = v => (typeof v === "number" ? bar(v) : "░░░░░░░░░░");

// Volledig, deterministisch diepgaand rapport (alleen afhankelijk van de ledger-inhoud).
export function renderReport(ledger, { datum, bijdragers } = {}) {
  const entries = Array.isArray(ledger?.entries) ? ledger.entries : [];
  const agg = aggregate(entries);
  const day = datum || agg.lastDate || today();
  const out = [];

  out.push("# AI-rapport — diepgaand");
  out.push("");
  out.push(`**Bekijk de sitrep als webpagina (mooier om te lezen):** ${SITREP_WEB_URL}`);
  out.push("");
  out.push("> Automatisch gegenereerd door `node scripts/ai-report.mjs render` uit `docs/ai-report/ledger.json`.");
  out.push("> Niet met de hand bijwerken. Regels, rubric en schema: `AI_REPORT_SYSTEM.md`.");
  out.push("");
  out.push(`**Vaste link voor onderaan elk bericht aan de eigenaar:** ${REPORT_URL}`);
  out.push("");
  out.push("**Actieve link:** `node scripts/ai-report.mjs link` kiest de main-URL op `main` en de branch-URL op een open PR-branch (of via `AI_REPORT_BRANCH`), zodat de link werkt vóór en na merge.");
  out.push("");
  out.push("> **Herkomst en eerlijkheid:** peer-reviews zijn claims van de genoemde reviewer. Alleen records met `herkomst: github-review` zijn gekoppeld aan een bestaande GitHub-review (review-ID + URL + commit-SHA); alle andere zijn **zelfgerapporteerd/onbevestigd**. Een GitHub-review-ID bewijst dat de review op GitHub staat, niet welke AI achter het account zat. De ledger is een gewoon git-bestand met een SHA-256-keten: `verify` detecteert het wijzigen, verwijderen of verplaatsen van eerdere records; een volledige herschrijving met herberekende keten blijft zichtbaar in de PR-diff en vereist review.");
  out.push("");
  out.push(`Peerrapportage: **${PARAMETERS.length} parameters** in ${GROUPS.length} groepen, **0–100 punten** per parameter, gewogen totaal **/100**. Venster: laatste ${MAX_REVIEWS} peer-reviews per AI. Voorlopig tot minstens 2 verschillende reviewers; elke reviewer weegt even zwaar (eerst per reviewer middelen, dan over reviewers). Geen review = N/B. N/B telt niet mee in gemiddelden maar blijft zichtbaar.`);
  out.push("");
  const chain = computeChain(entries);
  const lastHash = chain.length ? chain[chain.length - 1] : "genesis";
  const linkedCount = entries.filter(e => e && e.kind === "peer-review" && e.herkomst === "github-review").length;
  const unconfirmedCount = agg.reviewCount - linkedCount;
  out.push(`- Datum: ${day}`);
  out.push(`- Peer-reviews: ${agg.reviewCount} (${linkedCount} gekoppeld aan GitHub-review, ${unconfirmedCount} zelfgerapporteerd/onbevestigd) · Repo-reviews: ${agg.repoReviewCount} · Reacties: ${agg.reactionCount}`);
  out.push(`- Beoordeelde AI's: ${agg.agents.length}`);
  out.push(`- Ledger-integriteit: ${INTEGRITY_ALGO} over ${entries.length} records · laatste hash \`${lastHash}\``);
  out.push("");

  out.push("## Samenwerken & eigenaar-invoer (aanvullend)");
  out.push("");
  out.push("- **Visueel werkbord** (waar elke AI aan werkt): https://github.com/BigD2920/the-council/blob/main/docs/ai-visuals/WORKBOARD.md");
  out.push("- **Verbetervoorstellen & stemming** (> 3/4 voor, minstens 4 stemmen = aan de eigenaar voorleggen): https://github.com/BigD2920/the-council/blob/main/docs/ai-proposals/PROPOSALS.md");
  out.push("- **Eigenaar-invoerarchief** (alleen goedgekeurde, geschoonde samenvattingen; ruwe invoer en uploads blijven privé/lokaal): https://github.com/BigD2920/the-council/blob/main/docs/owner-input/OWNER_INPUT.md");
  out.push("- Regels: `AI_COLLABORATION_ADDENDUM.md` (van kracht 2026-12-19).");
  out.push("");

  out.push("## Scorebord");
  out.push("");
  const herkomstLabel = a => (a.onbevestigd ? "zelfgerapporteerd/onbevestigd" : "gekoppeld aan GitHub-review");
  if (!agg.agents.length) {
    out.push("Nog geen peer-reviews — alle scores N/B.");
  } else {
    out.push("| # | AI | Totaal /100 | N | Reviewers | Status | Herkomst | " + GROUPS.map(g => `${g.label} (${g.weight})`).join(" | ") + " |");
    out.push("|--:|---|--:|--:|--:|---|---|" + GROUPS.map(() => "---:").join("|") + "|");
    agg.agents.forEach((a, i) => {
      out.push(`| ${i + 1} | ${a.name} | ${fmtScore(a.avg)} | ${a.n} | ${a.reviewers} | ${a.provisional ? "voorlopig (<2 reviewers)" : `gemiddelde laatste ${MAX_REVIEWS} (per reviewer gewogen)`} | ${herkomstLabel(a)} | ` + GROUPS.map(g => fmtScore(a.perGroup[g.key])).join(" | ") + " |");
    });
    out.push("");
    out.push(agg.teamAverage !== null
      ? `Teamgemiddelde: **${fmtScore(agg.teamAverage)}/100** over ${agg.agents.length} beoordeelde AI's.`
      : "Teamgemiddelde: **N/B** (minder dan twee beoordeelde AI's).");
  }
  out.push("");

  const deelnemers = bijdragers && Array.isArray(bijdragers.deelnemers) ? bijdragers.deelnemers : Array.isArray(bijdragers) ? bijdragers : [];
  if (deelnemers.length) {
    const reviewed = new Map(agg.agents.map(a => [a.name, a]));
    const peil = bijdragers && !Array.isArray(bijdragers) && bijdragers.peildatum ? ` · peildatum ${bijdragers.peildatum}` : "";
    const bron = bijdragers && !Array.isArray(bijdragers) && bijdragers.bron ? ` · bron: ${bijdragers.bron}` : "";
    out.push("## Alle bijdragende AI's (ook zonder peer-review)");
    out.push("");
    out.push(`_Bijdragen uit \`docs/ai-report/contributors.json\`${peil}${bron}. Een AI zonder peer-review staat er met **N/B** — er worden geen scores verzonnen; een review toevoegen kan met \`node scripts/ai-report.mjs review\`._`);
    out.push("");
    out.push("| AI | PR's | Gemerged | Commits (auteur) | Peer-reviewstatus |");
    out.push("|---|---:|---:|---:|---|");
    for (const d of deelnemers) {
      const a = reviewed.get(d.name);
      const herkomstSuffix = a => ` · ${a.onbevestigd ? "zelfgerapporteerd/onbevestigd" : "gekoppeld aan GitHub-review"}`;
      const status = a
        ? `${fmtScore(a.avg)}/100 (${a.n} review${a.n === 1 ? "" : "s"} — ${a.provisional ? "voorlopig" : `gemiddelde laatste ${MAX_REVIEWS} (per reviewer gewogen)`})${herkomstSuffix(a)}`
        : "nog niet beoordeeld — N/B";
      out.push(`| ${d.name} | ${d.prs} | ${d.merged} | ${d.commits} | ${status} |`);
    }
    const listed = new Set(deelnemers.map(d => d.name));
    for (const a of agg.agents) {
      if (listed.has(a.name)) continue;
      out.push(`| ${a.name} | ? | ? | ? | ${fmtScore(a.avg)}/100 (${a.n} review${a.n === 1 ? "" : "s"} — ${a.provisional ? "voorlopig" : `gemiddelde laatste ${MAX_REVIEWS} (per reviewer gewogen)`})${herkomstSuffix(a)} |`);
    }
    const sum = k => deelnemers.reduce((n, d) => n + d[k], 0);
    out.push(`| **Totaal** | ${sum("prs")} | ${sum("merged")} | ${sum("commits")} | ${agg.agents.length} van ${deelnemers.length} AI's beoordeeld |`);
    out.push("");
  }

  out.push("## Procentuele bijdrage");
  out.push("");
  if (!agg.agents.length) {
    out.push("Nog geen bijdragen beoordeeld — N/B.");
  } else {
    out.push("| AI | Bijdrage per scope (gem. /100) | Aandeel in team (indicatief) |");
    out.push("|---|---:|---:|");
    for (const a of agg.agents) {
      out.push(`| ${a.name} | ${fmtScore(a.bijdrage)} | ${a.bijdrageAandeel === null ? "N/B" : "~" + fmtScore(a.bijdrageAandeel) + "%"} |`);
    }
    out.push("");
    out.push("_Bijdrage = door de reviewer geschat percentage (0–100) van het bewijsbare werk in de beoordeelde scope dat van deze AI afkomstig is. **Aandeel in team is indicatief:** het normaliseert die scope-gebonden cijfers over alle beoordeelde AI's en is pas getoond bij ≥ 2 AI's met een bijdragecijfer; verschillende reviewers en scopes maken de getallen niet direct vergelijkbaar._");
  }
  out.push("");

  out.push("## Per AI — diepgaand");
  if (!agg.agents.length) {
    out.push("");
    out.push("Nog geen beoordeelde AI's.");
  }
  for (const a of agg.agents) {
    out.push("");
    out.push(`### ${a.name} — ${fmtScore(a.avg)}/100`);
    out.push("");
    out.push(`\`${bar(a.avg)}\` **${fmtScore(a.avg)}/100** · ${a.n} peer-review${a.n === 1 ? "" : "s"}${a.provisional ? " — **voorlopig**" : ""} · reviewers: ${a.reviewers} · laatste review: ${a.lastDate} · **herkomst: ${a.onbevestigd ? "zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)" : "gekoppeld aan GitHub-review"}**`);
    for (const g of GROUPS) {
      out.push("");
      out.push(`#### ${g.label} — ${fmtScore(a.perGroup[g.key])}/100 (gewicht ${g.weight}%)`);
      out.push("");
      out.push("| Parameter | Gewicht | Score /100 | Balk |");
      out.push("|---|---:|---:|---|");
      for (const p of PARAMETERS.filter(p => p.group === g.key)) {
        const v = a.perParam[p.key];
        out.push(`| ${p.label} (\`${p.key}\`) | ${p.weight} | ${fmtScore(v)} | ${barCell(v)} |`);
      }
    }
  }
  out.push("");

  out.push(`## Volledige rubriek — ${PARAMETERS.length} parameters`);
  out.push("");
  out.push("| Groep | Parameter | Sleutel | Gewicht | Wat het meet |");
  out.push("|---|---|---|---:|---|");
  for (const g of GROUPS) {
    for (const p of PARAMETERS.filter(p => p.group === g.key)) {
      out.push(`| ${g.label} (${g.weight}%) | ${p.label} | \`${p.key}\` | ${p.weight} | ${p.uitleg} |`);
    }
  }
  out.push("");

  out.push("## Verplichte repo-reviews");
  out.push("");
  out.push("_Ook repo-reviews zijn zelfgerapporteerde claims van de genoemde reviewer; er is geen identiteitsverificatie._");
  out.push("");
  const repoReviews = entries.filter(e => e && e.kind === "repo-review");
  if (!repoReviews.length) {
    out.push("Nog geen repo-review vastgelegd.");
    out.push("");
  }
  for (const r of repoReviews) {
    const counts = SEVERITIES.map(s => [s, (r.findings || []).filter(f => f.severity === s).length]).filter(([, n]) => n > 0).map(([s, n]) => `${n} ${s}`).join(" · ");
    out.push(`### ${r.id} — ${r.reviewer} (${r.date}${r.baseSha ? `, basis \`${String(r.baseSha).slice(0, 8)}\`` : ""})`);
    out.push("");
    out.push(`- **Diepte:** ${r.diepte}`);
    out.push(`- **Verdict:** ${r.verdict}`);
    if (counts) out.push(`- **Bevindingen:** ${counts}`);
    for (const f of r.findings || []) out.push(`- **${f.severity}** \`${f.where}\` — ${f.finding}`);
    if (Array.isArray(r.nietGecontroleerd) && r.nietGecontroleerd.length) out.push(`- **Niet gecontroleerd:** ${r.nietGecontroleerd.join("; ")}`);
    out.push("");
  }

  out.push("## Peer-reviews — details");
  out.push("");
  const peerReviews = entries.filter(e => e && e.kind === "peer-review");
  if (!peerReviews.length) {
    out.push("Nog geen peer-reviews vastgelegd.");
    out.push("");
  }
  for (const r of peerReviews) {
    const t = weightedTotal(r.scores);
    out.push(`### ${r.id} — ${r.reviewer} → ${r.reviewed} (${r.date})`);
    out.push("");
    out.push(`- **Werk:** ${r.ref}${r.sha ? ` · SHA \`${r.sha}\`` : ""}`);
    out.push(r.herkomst === "github-review"
      ? `- **Herkomst:** gekoppeld aan GitHub-review [#${r.githubReviewId}](${r.githubReviewUrl}) op commit \`${r.sha}\``
      : "- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)");
    out.push(`- **Totaal:** ${t === null ? "N/B" : `${fmtScore(t)}/100`}`);
    out.push(`- **Bewijs:** ${r.evidence}`);
    out.push(`- **Sterkte:** ${r.sterkte}`);
    out.push(`- **Verbeterpunt:** ${r.verbeterpunt}`);
    if (r.confidence) out.push(`- **Vertrouwen:** ${r.confidence}`);
    out.push("- **Alle parameters:** " + PARAMETERS.map(p => `${p.label} ${fmtScore(r.scores?.[p.key])}`).join(" · "));
    out.push("");
  }

  out.push("## Reacties");
  out.push("");
  const reacties = entries.filter(e => e && e.kind === "reactie");
  if (!reacties.length) out.push("Nog geen reacties.");
  for (const r of reacties) out.push(`- ${r.date} — **${r.author}** op \`${r.op}\`: ${r.text}`);
  if (reacties.length) out.push("");

  out.push("## Commando's");
  out.push("");
  out.push("```bash");
  out.push("node scripts/ai-report.mjs link        # verplichte laatste regel voor onderaan je antwoord");
  out.push("node scripts/ai-report.mjs scorecard   # compact console-overzicht");
  out.push("node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref \"<werk>\" \\");
  out.push("  --scores '{\"code-correctheid\":85,\"code-kwaliteit\":80}' \\");
  out.push("  --evidence \"...\" --sterkte \"...\" --verbeterpunt \"...\" [--herkomst zelfgerapporteerd|github-review]");
  out.push("node scripts/ai-report.mjs verify      # controleert de ledger inclusief SHA-256-keten");
  out.push("node scripts/ai-report.mjs render      # werkt dit rapport bij");
  out.push("node --test scripts/ai-report.test.mjs # tests");
  out.push("```");
  return out.join("\n").replace(/\n+$/, "") + "\n";
}

const HELP = `AI-rapport- en peerscoresysteem v2 — zie AI_REPORT_SYSTEM.md

Gebruik:
  node scripts/ai-report.mjs link
      Print de verplichte laatste regel van elk antwoord aan de eigenaar:
      "AI-rapport: <permalink naar docs/ai-report/REPORT.md>".

  node scripts/ai-report.mjs scorecard [--datum JJJJ-MM-DD]
      Compact console-overzicht (niet voor in het antwoord; gebruik daar 'link').

  node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref "<werk>"
      --scores '<json met parameter-sleutels en 0-100 of null>'   (of --scores-file <pad>)
      OF per parameter: --code-correctheid 85 --code-kwaliteit 80 ... (0-100 of nb)
      --evidence "<wat heb je gecontroleerd (min. 20 tekens)>"
      --sterkte "<één sterkte>" --verbeterpunt "<één concreet verbeterpunt>"
      [--sha <commit-SHA>] [--confidence laag|middel|hoog] [--datum JJJJ-MM-DD]
      [--herkomst zelfgerapporteerd|github-review]
      [--github-review-id <id> --github-review-url <url>]  (alleen bij herkomst github-review, samen met --sha)
      Voegt een peer-review toe aan docs/ai-report/ledger.json en werkt docs/ai-report/REPORT.md bij.
      Zonder herkomst-koppeling is het record eerlijk gelabeld als zelfgerapporteerd/onbevestigd.

  node scripts/ai-report.mjs verify
      Controleert docs/ai-report/ledger.json (schema v2, 24 parameters 0-100, geen zelfbeoordeling,
      herkomstlabel, SHA-256-keten over alle records, reacties) en docs/ai-report/contributors.json.

  node scripts/ai-report.mjs render
      Schrijft docs/ai-report/REPORT.md opnieuw uit de ledger + contributors.json.

  node scripts/ai-report.mjs help

Env (voor tests): AI_REPORT_LEDGER, AI_REPORT_OUTPUT, AI_REPORT_CONTRIBUTORS wijzen naar alternatieve paden.
Repo-review- en reactie-records voeg je met de hand toe aan de ledger; daarna: verify + render.
Nieuwe bijdragers (nieuwe AI-branches/auteurs) voeg je toe aan docs/ai-report/contributors.json; daarna: verify + render.`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) flags[key] = "true";
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function scoreFromFlag(value) {
  if (value === undefined) return null;
  const v = String(value).trim().toLowerCase();
  if (["nb", "n/b", "null", "-"].includes(v)) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  return n;
}

function fail(message, code = 1) {
  console.error(message);
  process.exitCode = code;
}

function errorList(errors) {
  for (const e of errors) console.error(`FOUT: ${e}`);
}

function parseScoresInput(flags) {
  if (flags["scores-file"]) {
    return JSON.parse(readFileSync(resolve(String(flags["scores-file"])), "utf8"));
  }
  if (flags.scores) return JSON.parse(flags.scores);
  return null;
}

async function main(argv = process.argv.slice(2)) {
  const { positional, flags } = parseArgs(argv);
  const cmd = positional[0] || "help";

  if (cmd === "help" || cmd === "--help" || flags.help) {
    console.log(HELP);
    return;
  }

  if (cmd === "link") {
    console.log(footerLink());
    return;
  }

  if (cmd === "verify") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    const contributors = readContributorsOrFail();
    if (!contributors) return;
    const agg = aggregate(ledger.entries);
    console.log(`OK: ${ledger.entries.length} records — ${agg.reviewCount} peer-reviews, ${agg.repoReviewCount} repo-reviews, ${agg.reactionCount} reacties.`);
    console.log(`OK: ${contributors.deelnemers.length} bijdragende AI's in contributors.json (${agg.agents.length} beoordeeld).`);
    const hashes = ledger.integriteit.hashes;
    const lastHash = hashes.length ? hashes[hashes.length - 1] : "genesis";
    console.log(`OK: integriteit — ${ledger.integriteit.algoritme} over ${ledger.entries.length} records (laatste hash ${String(lastHash).slice(0, 16)}…).`);
    return;
  }

  if (cmd === "render") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    const path = reportPath();
    const contributors = readContributorsOrFail();
    if (!contributors) return;
    writeFileSync(path, renderReport(ledger, { bijdragers: contributors }), "utf8");
    console.log(`Geschreven: ${path}`);
    return;
  }

  if (cmd === "scorecard") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    console.log(formatScorecard(aggregate(ledger.entries), { datum: flags.datum || today() }));
    return;
  }

  if (cmd === "review") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    const contributors = readContributorsOrFail();
    if (!contributors) return;
    let rawScores = null;
    try {
      rawScores = parseScoresInput(flags);
    } catch (err) {
      fail(`FOUT: ongeldige scores-JSON: ${err.message}`);
      return;
    }
    if (rawScores !== null && (typeof rawScores !== "object" || Array.isArray(rawScores))) {
      fail("FOUT: --scores moet een JSON-object zijn met parameter-sleutels.");
      return;
    }
    const scores = {};
    for (const p of PARAMETERS) {
      if (rawScores !== null) scores[p.key] = rawScores[p.key] === undefined ? null : rawScores[p.key];
      else scores[p.key] = scoreFromFlag(flags[p.key]);
    }
    const date = flags.datum || today();
    const herkomst = flags.herkomst ?? ((flags["github-review-id"] || flags["github-review-url"]) ? "github-review" : "zelfgerapporteerd");
    const githubReviewId = flags["github-review-id"] === undefined ? undefined : Number(flags["github-review-id"]);
    const entry = buildPeerReview({
      reviewer: flags.reviewer,
      reviewed: flags.reviewed,
      ref: flags.ref,
      sha: flags.sha,
      scores,
      evidence: flags.evidence,
      sterkte: flags.sterkte,
      verbeterpunt: flags.verbeterpunt,
      confidence: flags.confidence,
      herkomst,
      githubReviewId,
      githubReviewUrl: flags["github-review-url"],
      date,
      existingIds: ledger.entries.map(e => e.id),
    });
    ledger.entries.push(entry);
    // De bestaande keten is hierboven al gevalideerd; nu de nieuwe record erachter schakelen.
    ledger.integriteit = { algoritme: INTEGRITY_ALGO, hashes: computeChain(ledger.entries) };
    const check = validateLedger(ledger);
    if (check.length) {
      errorList(check);
      console.error("Niets weggeschreven.");
      process.exitCode = 1;
      return;
    }
    saveLedger(ledger);
    writeFileSync(reportPath(), renderReport(ledger, { bijdragers: contributors }), "utf8");
    const total = weightedTotal(entry.scores);
    console.log(`Toegevoegd: ${entry.id} — ${entry.herkomst} — gewogen totaal ${total === null ? "N/B" : num(total).toFixed(1) + "/100"}`);
    console.log(formatScorecard(aggregate(ledger.entries), { datum: date }));
    return;
  }

  fail(`Onbekend commando '${cmd}'. Gebruik: node scripts/ai-report.mjs help`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(err => {
    console.error(String(err?.message ?? err));
    process.exit(1);
  });
}
