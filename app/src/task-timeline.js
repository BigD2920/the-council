// "Tijdlijn en artefacten per taak" (verbeterplan 9): maakt uit de taakgegevens
// een nette tijdlijn (stap, wie, tijd, resultaat) en een lijst met stukken werk
// (plan, wijziging/aantal bestanden, PR-link, resultaat). Puur (geen DOM).

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const PR_RE = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/;

function firstPrLink(text) {
  const m = String(text || "").match(PR_RE);
  return m ? m[0] : "";
}

function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function stripAnsi(value) {
  return String(value ?? "")
    .replace(/\x1b\[[0-9;]*m/g, "")
    .replace(/\[[0-9;]*m/g, "");
}

function truncate(value, max = 240) {
  value = stripAnsi(value);
  const s = String(value ?? "").trim();
  if (!s) return "";
  return s.length <= max ? s : s.slice(0, max) + "…";
}

/** Formatteert een tijdstip (epoch-ms of tekst) kort en eerlijk. Leeg als onbekend. */
export function formatTimelineTime(time) {
  if (time === null || time === undefined || time === "" || time === 0) return "";
  const n = asNumber(time);
  if (n === null) {
    const s = String(time).trim();
    return s;
  }
  const d = new Date(n);
  if (isNaN(d.getTime())) return "";
  try {
    return d.toLocaleString("nl-BE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch {
    return d.toISOString();
  }
}

/** Bepaalt wie een stap heeft gedaan. */
function whoFor(task) {
  return (task && task.agent) ? String(task.agent) : "The Council";
}

/**
 * Maakt de tijdlijn-stappen uit echte taakgegevens.
 * Elke stap heeft { step, who, time, result }. Geen verzonnen tijden: als er geen
 * tijdstip is, is time null.
 */
export function taskTimelineSteps(task) {
  const steps = [];
  if (!task || typeof task !== "object") return steps;

  const who = whoFor(task);

  // Gestart: alleen als er een echt starttijdstip is.
  const startedAt = asNumber(task.startedAt);
  if (startedAt !== null) {
    steps.push({ step: "Gestart", who, time: startedAt, result: null });
  }

  // Plan klaar: alleen als er een plan is.
  if (task.plan) {
    const time = asNumber(task.waitingSince) || startedAt;
    steps.push({ step: "Plan klaar", who, time: time || null, result: truncate(task.plan) });
  }

  // Klaar: alleen als de taak echt klaar is en een eindtijdstip heeft.
  const finishedAt = asNumber(task.finishedAt);
  if (task.state === "klaar" && finishedAt !== null) {
    steps.push({ step: "Klaar", who, time: finishedAt, result: task.output ? truncate(task.output) : null });
  }

  // Mislukt: alleen als de taak echt mislukt is en een eindtijdstip heeft.
  if (task.state === "fout" && finishedAt !== null) {
    steps.push({ step: "Mislukt", who, time: finishedAt, result: task.error ? truncate(task.error) : null });
  }

  // Checkpoint bewaard: alleen als er een checkpoint-branch is.
  if (task.checkpointBranch) {
    steps.push({ step: "Checkpoint bewaard", who: "The Council", time: finishedAt, result: String(task.checkpointBranch) });
  }

  // Overgedragen: alleen als de taak echt in overdracht is en een eindtijdstip heeft.
  if (task.state === "overdracht" && finishedAt !== null) {
    steps.push({ step: "Overgedragen", who: "The Council", time: finishedAt, result: task.draftPr ? String(task.draftPr) : null });
  }

  // Gestopt: alleen als de taak echt gestopt is.
  if (task.state === "gestopt") {
    const time = finishedAt || startedAt;
    steps.push({ step: "Gestopt", who, time: time || null, result: null });
  }

  return steps;
}

/**
 * Maakt de lijst met stukken werk (artefacten) uit echte taakgegevens.
 * Elke artefact heeft minstens { kind, label }. Geen verzonnen gegevens.
 */
export function taskArtifacts(task) {
  const artifacts = [];
  if (!task || typeof task !== "object") return artifacts;

  if (task.plan) {
    artifacts.push({ kind: "plan", label: "Plan", value: stripAnsi(task.plan) });
  }

  if (Array.isArray(task.changedFiles) && task.changedFiles.length > 0) {
    artifacts.push({ kind: "files", label: "Gewijzigde bestanden", count: task.changedFiles.length, files: task.changedFiles });
  }

  const pr = firstPrLink(task.output) || (task.draftPr ? String(task.draftPr) : "");
  if (pr) {
    artifacts.push({ kind: "pr", label: "Pull request", url: pr });
  }

  if (task.output) {
    artifacts.push({ kind: "result", label: "Resultaat", value: stripAnsi(task.output) });
  }

  if (task.error && task.state === "fout") {
    artifacts.push({ kind: "error", label: "Fout", value: stripAnsi(task.error) });
  }

  if (task.checkpointBranch) {
    artifacts.push({ kind: "checkpoint", label: "Checkpoint", branch: String(task.checkpointBranch), commit: task.checkpointCommit ? String(task.checkpointCommit) : "" });
  }

  return artifacts;
}

/** Combineert tijdlijn en artefacten in één object. */
export function taskTimeline(task) {
  return { steps: taskTimelineSteps(task), artifacts: taskArtifacts(task) };
}

/**
 * Rendert de tijdlijn en artefacten als HTML. Leeg als er niets te tonen is.
 * Gebruikt inline stijl met de bestaande thema-variabelen.
 */
export function taskTimelineHtml(task, esc = PLAIN_ESC) {
  const { steps, artifacts } = taskTimeline(task);
  if (!steps.length && !artifacts.length) return "";

  const stepHtml = steps.map(s => {
    const timeStr = s.time ? formatTimelineTime(s.time) : "";
    return `<li style="margin:4px 0">
      <b>${esc(s.step)}</b>
      ${s.who ? `<span class="obs-muted"> · ${esc(s.who)}</span>` : ""}
      ${timeStr ? `<span class="obs-muted"> · ${esc(timeStr)}</span>` : ""}
      ${s.result ? `<div class="obs-muted" style="margin:2px 0 0;white-space:pre-wrap">${esc(truncate(s.result, 200))}</div>` : ""}
    </li>`;
  }).join("");

  const artifactHtml = artifacts.map(a => {
    if (a.kind === "plan") {
      return `<li style="margin:4px 0"><b>Plan</b><div class="obs-muted" style="margin:2px 0 0;white-space:pre-wrap">${esc(truncate(a.value, 300))}</div></li>`;
    }
    if (a.kind === "files") {
      return `<li style="margin:4px 0"><b>Gewijzigde bestanden</b> <span class="obs-muted">(${a.count})</span><div class="obs-muted" style="margin:2px 0 0">${esc((a.files || []).join(", "))}</div></li>`;
    }
    if (a.kind === "pr") {
      return `<li style="margin:4px 0"><b>Pull request</b> <a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">↗</a></li>`;
    }
    if (a.kind === "result") {
      return `<li style="margin:4px 0"><b>Resultaat</b><div class="obs-muted" style="margin:2px 0 0;white-space:pre-wrap">${esc(truncate(a.value, 300))}</div></li>`;
    }
    if (a.kind === "error") {
      return `<li style="margin:4px 0"><b>Fout</b><div class="obs-muted" style="margin:2px 0 0;white-space:pre-wrap">${esc(truncate(a.value, 300))}</div></li>`;
    }
    if (a.kind === "checkpoint") {
      return `<li style="margin:4px 0"><b>Checkpoint</b> <span class="obs-muted">${esc(a.branch)}${a.commit ? ` (${esc(a.commit)})` : ""}</span></li>`;
    }
    return `<li style="margin:4px 0"><b>${esc(a.label)}</b></li>`;
  }).join("");

  const parts = [];
  if (steps.length) {
    parts.push(`<details style="margin:6px 0"><summary style="cursor:pointer;font-size:0.84rem">📜 Tijdlijn (${steps.length} ${steps.length === 1 ? "stap" : "stappen"})</summary><ol style="margin:6px 0 0;padding-left:18px;font-size:0.84rem">${stepHtml}</ol></details>`);
  }
  if (artifacts.length) {
    parts.push(`<details style="margin:6px 0"><summary style="cursor:pointer;font-size:0.84rem">📦 Stukken werk (${artifacts.length})</summary><ul style="margin:6px 0 0;padding-left:18px;font-size:0.84rem">${artifactHtml}</ul></details>`);
  }
  return `<div class="tk-timeline" style="margin:8px 0 0">${parts.join("")}</div>`;
}

// Alias for callers that prefer a render-prefixed name.
export const renderTaskTimeline = taskTimelineHtml;
