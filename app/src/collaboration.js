export const COORDINATION_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";
export const COORDINATION_WORKFLOW_URL = "https://github.com/BigD2920/the-council/actions/workflows/agent-coordination.yml";

const CLAIM_STATES = {
  claimed: ["Geclaimd", "tk-wait"],
  in_progress: ["Bezig", "tk-busy"],
  blocked: ["Geblokkeerd", "tk-err"],
  awaiting_owner: ["Jouw input nodig", "tk-ask"],
  in_review: ["In review", "tk-busy"],
  done: ["Klaar", "tk-done"],
  cancelled: ["Geannuleerd", "tk-wait"],
};

function decodeMetadata(body) {
  const encoded = String(body ?? "").match(/<!-- council-claim-v1:([A-Za-z0-9_-]+) -->/)?.[1];
  if (!encoded) return null;
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!value || typeof value !== "object" || typeof value.id !== "string" ||
      typeof value.status !== "string" || !Array.isArray(value.areas)) return null;
    return value;
  } catch {
    return null;
  }
}

export function claimsFromIssues(issues) {
  return (Array.isArray(issues) ? issues : []).flatMap(issue => {
    const claim = decodeMetadata(issue?.body);
    if (!claim) return [];
    return [{ ...claim, issueNumber: issue.number, issueUrl: issue.html_url, updatedAt: issue.updated_at }];
  });
}

export function issueNeedsAttention(claim, now = Date.now(), maxAgeMs = 4 * 60 * 60 * 1000) {
  if (claim.status === "awaiting_owner" || claim.status === "blocked") return true;
  const heartbeat = Date.parse(claim.heartbeatAt);
  return !Number.isFinite(heartbeat) || now - heartbeat > maxAgeMs;
}

export function shouldNotifyInput(previousStatus, nextStatus, soundEnabled, initial = false) {
  return !initial && soundEnabled && previousStatus !== "awaiting_owner" && nextStatus === "awaiting_owner";
}

const safeRepoUrl = url => /^https:\/\/github\.com\/BigD2920\/the-council\/(pull|issues)\/\d+$/.test(String(url || ""));

export function collaborationView(data, runtime, esc) {
  const hasToken = !!runtime.status?.has_token;
  const claims = claimsFromIssues(runtime.board?.claims);
  const prefs = data.preferences || {};
  const claimCards = claims.map(claim => {
    const [label, stateClass] = CLAIM_STATES[claim.status] || CLAIM_STATES.claimed;
    const stale = issueNeedsAttention(claim);
    const heartbeat = Date.parse(claim.heartbeatAt);
    const heartbeatStale = !Number.isFinite(heartbeat) || Date.now() - heartbeat > 4 * 60 * 60 * 1000;
    const areas = (claim.areas || []).map(area => `<code>${esc(area)}</code>`).join(" ");
    const files = (claim.files || []).map(file => `<code>${esc(file)}</code>`).join(" ");
    return `<article class="coord-card ${stale ? "coord-attention" : ""}">
      <div class="conn-head"><b>${esc(claim.task || claim.id)}</b><span class="pill ${stateClass}">${label}</span></div>
      <p>${esc(claim.agent)} · ${areas}</p>
      <small>Fase: ${esc(claim.phase || "—")} · Heartbeat: ${esc(claim.heartbeatAt || "onbekend")}</small>
      ${heartbeatStale ? `<small class="coord-stale">Heartbeat verlopen — controleer bij de agent voordat je werk opnieuw toewijst.</small>` : ""}
      ${claim.blocker ? `<p class="obs-err">Blokkade: ${esc(claim.blocker)}</p>` : ""}
      ${claim.nextAction ? `<small>Volgende actie: ${esc(claim.nextAction)}</small>` : ""}
      ${safeRepoUrl(claim.pullRequest) ? `<a href="${esc(claim.pullRequest)}" target="_blank" rel="noopener noreferrer">Pull request bekijken ↗</a>` : ""}
      ${files ? `<details><summary>Geclaimde bestanden</summary><p>${files}</p></details>` : ""}
      ${safeRepoUrl(claim.issueUrl) ? `<a href="${esc(claim.issueUrl)}" target="_blank" rel="noopener noreferrer">Claim #${esc(claim.issueNumber)} ↗</a>` : ""}
      <div class="backup-actions">
        <button data-coord-progress="${esc(claim.issueNumber)}" data-claim-id="${esc(claim.id)}">Fase bijwerken</button>
        <button data-coord-input="${esc(claim.issueNumber)}" data-claim-id="${esc(claim.id)}">🔔 Vraag input</button>
        <button data-coord-block="${esc(claim.issueNumber)}" data-claim-id="${esc(claim.id)}">Blokkade melden</button>
        <button class="reject" data-coord-release="${esc(claim.issueNumber)}" data-claim-id="${esc(claim.id)}">Claim vrijgeven</button>
      </div>
    </article>`;
  }).join("");

  const prs = (runtime.board?.pull_requests || []).map(pr => {
    const areas = [...new Set(String(pr.body || "").split(/\r?\n/)
      .map(line => line.match(/^\s*claim:\s*([a-z-]+)\s*$/i)?.[1]).filter(Boolean))];
    return `<article class="coord-pr"><b>${esc(pr.title)}</b><small>#${esc(pr.number)} · ${esc(pr.user || "onbekend")} · ${esc(pr.head || "")}${areas.length ? " · " + areas.map(esc).join(", ") : ""}</small>
      ${safeRepoUrl(pr.html_url) ? `<a href="${esc(pr.html_url)}" target="_blank" rel="noopener noreferrer">Pull request bekijken ↗</a>` : ""}</article>`;
  }).join("");

  return `<div class="intro"><div><h2>Live AI-werkcoördinatie</h2><p>Iedereen ziet dezelfde GitHub-claims. Claims worden vóór het werk vastgelegd; een verlopen heartbeat wordt gemarkeerd maar nooit automatisch vrijgegeven.</p></div><button id="coord-refresh" ${runtime.loading || !hasToken ? "disabled" : ""}>${runtime.loading ? "Vernieuwen…" : "↻ Vernieuwen"}</button></div>
  <div class="panel">
    <div class="paneltitle"><h3>GitHub-koppeling</h3><span class="pill ${hasToken ? "conn-ok" : "conn-off"}">${hasToken ? "Aparte sleutel bewaard" : "Niet verbonden"}</span></div>
    <p>Gebruik een aparte, repo-beperkte fine-grained token. Rechten: <b>Contents: Read</b>, <b>Actions: Read and write</b>, <b>Issues: Read-only</b>, <b>Pull requests: Read-only</b>. De app kan hiermee geen code schrijven, issues aanpassen of PR's mergen. De GitHub-workflow beheert alleen claim-issues.</p>
    <details><summary>Token aanmaken en veilig bewaren</summary><ol>
      <li><a href="${COORDINATION_TOKEN_URL}" target="_blank" rel="noopener noreferrer">Maak een fine-grained token ↗</a> met toegang tot alleen <b>BigD2920/the-council</b>.</li>
      <li>Geef alleen de vier hierboven genoemde rechten. Gebruik niet de update-/syncsleutel.</li>
      <li>Plak de token hieronder; The Council bewaart hem apart in Windows Referentiebeheer.</li>
    </ol></details>
    <div class="conn-row"><input id="coord-token" type="password" autocomplete="off" placeholder="github_pat_…" ${hasToken ? "aria-label='Vervang coördinatiesleutel'" : "aria-label='Coördinatiesleutel'"}><button id="coord-save-token">Bewaren</button><button id="coord-delete-token" ${hasToken ? "" : "disabled"}>Verwijderen</button></div>
    ${runtime.error ? `<div class="conn-result err"><p>${esc(runtime.error)}</p></div>` : ""}
    ${runtime.message ? `<div class="conn-result ${runtime.messageIsError ? "err" : "ok"}"><p>${esc(runtime.message)}</p></div>` : ""}
  </div>
  ${hasToken ? `<div class="panel">
    <div class="paneltitle"><h3>Werk veilig claimen</h3><span class="pill">${claims.length} actieve claim(s)</span></div>
    <p>Deel alleen een korte, veilige samenvatting. Geen privéchat, persoonlijke gegevens, API-sleutels of screenshots in claims.</p>
    <div class="coord-form">
      <label>Agent / provider<input id="coord-agent" maxlength="100" placeholder="Bijv. Copilot · GPT-5"></label>
      <label>Werkgebied<select id="coord-area">${["collaboration", "council", "providers", "library", "rules", "selfwork", "sync", "updater"].map(area => `<option value="${area}">${area}</option>`).join("")}</select></label>
      <label>Gerelateerd issue (optioneel)<input id="coord-issue" type="number" min="1" max="999999" placeholder="20"></label>
      <label class="coord-wide">Taaksamenvatting<textarea id="coord-task" maxlength="800" rows="2" placeholder="Een korte, niet-vertrouwelijke omschrijving"></textarea></label>
      <label class="coord-wide">Exacte bestanden (optioneel, één repo-pad per regel)<textarea id="coord-files" maxlength="6000" rows="3" placeholder="app/src/collaboration.js"></textarea></label>
      <label>Branch (optioneel)<input id="coord-branch" maxlength="160" placeholder="ai/copilot/korte-taak"></label>
    </div>
    <button class="primary" id="coord-claim" ${runtime.busy ? "disabled" : ""}>${runtime.busy ? "Claim wordt gecontroleerd…" : "Claim werk vóór edits"}</button>
    <p class="obs-muted">De workflow blokkeert overlappende claims en bestaande PR-claims. Geannuleerde workflow-aanvragen zijn geen claim; controleer de status of probeer opnieuw.</p>
    <div class="conn-row coord-sound">
      <label class="obs-check"><input id="coord-sound-enabled" type="checkbox" ${prefs.coordinationSound === false ? "" : "checked"}> Geluid als mijn input nodig is</label>
      <button id="coord-sound-test">Test geluid</button>
      ${runtime.soundError ? `<small class="obs-err">${esc(runtime.soundError)}</small>` : ""}
    </div>
  </div>
  <h3 class="conn-section">Actieve claims (${claims.length})</h3><div class="coord-grid">${claimCards || `<p class="obs-muted">Nog geen actieve claims.</p>`}</div>
  <h3 class="conn-section">Open pull requests (${runtime.board?.pull_requests?.length || 0})</h3><div class="coord-pr-list">${prs || `<p class="obs-muted">Geen open pull requests gevonden.</p>`}</div>
  <small class="obs-muted">Samenwerking wordt via GitHub bijgewerkt. Dit bord voert geen agents uit en keurt of merge’t nooit code.</small>` : ""}
  <div class="panel"><a href="${COORDINATION_WORKFLOW_URL}" target="_blank" rel="noopener noreferrer">Coördinatie-workflow op GitHub ↗</a></div>`;
}

function playTone(runtime) {
  if (!runtime.audioContext || runtime.audioContext.state !== "running") return false;
  const now = runtime.audioContext.currentTime;
  const oscillator = runtime.audioContext.createOscillator();
  const gain = runtime.audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(660, now);
  oscillator.frequency.setValueAtTime(880, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
  oscillator.connect(gain);
  gain.connect(runtime.audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.3);
  return true;
}

export function createCollaborationRuntime() {
  return { status: null, board: null, loading: false, busy: false, error: "", message: "", messageIsError: false, seen: new Map(), pendingInputAlerts: new Set(), audioContext: null, refreshTimer: null, monitorStarted: false, audioUnlockInstalled: false, soundError: "" };
}

async function refreshCollaboration({ data, runtime, invoke, initial = false }) {
  if (runtime.loading) return;
  runtime.loading = true;
  runtime.error = "";
  try {
    runtime.status = await invoke("collaboration_status");
    if (runtime.status.has_token) {
      const board = await invoke("collaboration_list");
      const claims = claimsFromIssues(board.claims);
      for (const claim of claims) {
        const previous = runtime.seen.get(claim.id);
        if (claim.status !== "awaiting_owner") runtime.pendingInputAlerts.delete(claim.id);
        if (shouldNotifyInput(previous, claim.status, data.preferences?.coordinationSound !== false, initial)) {
          runtime.pendingInputAlerts.add(claim.id);
        }
        runtime.seen.set(claim.id, claim.status);
      }
      for (const claimId of runtime.pendingInputAlerts) {
        if (!claims.some(claim => claim.id === claimId && claim.status === "awaiting_owner")) {
          runtime.pendingInputAlerts.delete(claimId);
        }
      }
      if (data.preferences?.coordinationSound !== false) {
        for (const claimId of runtime.pendingInputAlerts) {
          if (runtime.seen.get(claimId) === "awaiting_owner" && playTone(runtime)) runtime.pendingInputAlerts.delete(claimId);
        }
      }
      runtime.board = board;
    } else {
      runtime.board = { claims: [], pull_requests: [] };
      runtime.pendingInputAlerts.clear();
    }
  } catch (error) {
    runtime.error = String(error?.message ?? error);
  } finally {
    runtime.loading = false;
  }
}

export function startCollaborationMonitor({ data, runtime, invoke, rerender }) {
  if (!runtime.monitorStarted) {
    runtime.monitorStarted = true;
    void refreshCollaboration({ data, runtime, invoke, initial: true }).then(() => {
      if (document.querySelector("#coord-refresh")) rerender();
    });
  }
  if (!runtime.refreshTimer) {
    runtime.refreshTimer = setInterval(() => {
      if (runtime.status?.has_token && document.visibilityState === "visible") {
        void refreshCollaboration({ data, runtime, invoke }).then(() => {
          if (document.querySelector("#coord-refresh")) rerender();
        });
      }
    }, 60_000);
  }
  if (!runtime.audioUnlockInstalled) {
    runtime.audioUnlockInstalled = true;
    const unlockAudio = () => {
      if (data.preferences?.coordinationSound === false || runtime.audioContext?.state === "running") return;
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return;
      try {
        runtime.audioContext ||= new AudioContext();
        void runtime.audioContext.resume().then(() => {
          for (const claimId of runtime.pendingInputAlerts) {
            if (runtime.seen.get(claimId) === "awaiting_owner" && playTone(runtime)) runtime.pendingInputAlerts.delete(claimId);
          }
        }).catch(error => {
          runtime.soundError = String(error?.message ?? error);
          if (document.querySelector("#coord-sound-test")) rerender();
        });
      } catch (error) {
        runtime.soundError = String(error?.message ?? error);
      }
    };
    document.addEventListener("pointerdown", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
  }
}

export function bindCollaboration({ data, runtime, invoke, save, addLog, rerender }) {
  const refresh = async ({ initial = false } = {}) => {
    await refreshCollaboration({ data, runtime, invoke, initial });
    if (document.querySelector("#coord-refresh")) rerender();
  };
  startCollaborationMonitor({ data, runtime, invoke, rerender });
  void refresh();

  const tokenInput = document.querySelector("#coord-token");
  const saveToken = document.querySelector("#coord-save-token");
  if (saveToken) saveToken.onclick = async () => {
    const token = tokenInput?.value.trim() || "";
    if (!/^github_pat_[A-Za-z0-9_]{20,290}$/.test(token)) {
      runtime.error = "Gebruik een fine-grained token die met github_pat_ begint.";
      rerender();
      return;
    }
    try {
      await invoke("collaboration_save_token", { token });
      runtime.message = "Aparte coördinatiesleutel veilig bewaard.";
      runtime.messageIsError = false;
      runtime.error = "";
      addLog("Coördinatiesleutel bewaard (waarde niet gelogd)");
      await refresh();
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    }
    rerender();
  };
  const deleteToken = document.querySelector("#coord-delete-token");
  if (deleteToken) deleteToken.onclick = async () => {
    if (!confirm("De aparte GitHub-coördinatiesleutel uit Windows Referentiebeheer verwijderen?")) return;
    try {
      await invoke("collaboration_delete_token");
      runtime.status = { has_token: false };
      runtime.board = { claims: [], pull_requests: [] };
      runtime.pendingInputAlerts.clear();
      runtime.message = "Coördinatiesleutel verwijderd.";
      runtime.messageIsError = false;
      addLog("Coördinatiesleutel verwijderd");
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    }
    rerender();
  };
  const refreshButton = document.querySelector("#coord-refresh");
  if (refreshButton) refreshButton.onclick = () => refresh();

  const claimButton = document.querySelector("#coord-claim");
  if (claimButton) claimButton.onclick = async () => {
    const agent = document.querySelector("#coord-agent")?.value.trim() || "";
    const taskSummary = (document.querySelector("#coord-task")?.value || "").trim().replace(/\s+/g, " ");
    if (!agent || !taskSummary) {
      runtime.error = "Vul de agentnaam en een veilige taaksamenvatting in.";
      rerender();
      return;
    }
    runtime.busy = true;
    runtime.error = "";
    runtime.message = "Aanvraag veilig verstuurd; de GitHub-workflow controleert overlap.";
    runtime.messageIsError = false;
    rerender();
    const claimId = crypto.randomUUID();
    try {
      await invoke("collaboration_dispatch", { request: {
        operation: "claim",
        claimId,
        agent,
        taskSummary,
        areas: document.querySelector("#coord-area")?.value || "",
        files: document.querySelector("#coord-files")?.value || "",
        issueNumber: document.querySelector("#coord-issue")?.value || "",
        branch: document.querySelector("#coord-branch")?.value || "",
      } });
      for (let attempt = 0; attempt < 8; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        const board = await invoke("collaboration_list");
        if (claimsFromIssues(board.claims).some(claim => claim.id === claimId)) {
          runtime.board = board;
          runtime.message = "Claim is vastgelegd. Start nu je eigen branch; claim is zichtbaar voor andere agents.";
          addLog("Gedeelde agent-claim aangemaakt");
          break;
        }
        if (attempt === 7) runtime.message = "Aanvraag is verstuurd, maar nog niet bevestigd. Controleer de workflowstatus voordat je edits start.";
      }
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    } finally {
      runtime.busy = false;
      rerender();
    }
  };

  const updateClaim = async (button, status, blocker = "", phase = "", nextAction = "", pullRequest = "") => {
    const claimIssue = button.dataset.coordProgress || button.dataset.coordInput || button.dataset.coordBlock || button.dataset.coordRelease;
    const claimId = button.dataset.claimId;
    runtime.busy = true;
    runtime.error = "";
    try {
      await invoke("collaboration_dispatch", { request: {
        operation: "update",
        claimId,
        claimIssue,
        status,
        phase: phase || (status === "awaiting_owner" ? "Wacht op eigenaar" : status === "blocked" ? "Geblokkeerd" : status),
        blocker,
        nextAction: nextAction || (status === "awaiting_owner" ? "Wacht op antwoord van de eigenaar." : ""),
        pullRequest,
      } });
      runtime.message = "Statusaanvraag verstuurd; ververs zo nodig om de GitHub-update te zien.";
      runtime.messageIsError = false;
      if (status === "awaiting_owner") addLog("Een agent vraagt om input van de eigenaar");
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    } finally {
      runtime.busy = false;
      rerender();
    }
  };
  document.querySelectorAll("[data-coord-progress]").forEach(button => button.onclick = () => {
    const phase = prompt("Wat is de huidige fase?");
    if (!phase?.trim()) return;
    const nextAction = prompt("Wat is de volgende concrete stap?");
    if (!nextAction?.trim()) return;
    const pullRequest = prompt("PR-link (optioneel; leeg laten als er nog geen PR is):", "");
    const normalizedPr = pullRequest?.trim() || "";
    if (normalizedPr && !safeRepoUrl(normalizedPr)) {
      alert("Gebruik een PR-link uit BigD2920/the-council.");
      return;
    }
    void updateClaim(button, normalizedPr ? "in_review" : "in_progress", "", phase.trim().replace(/\s+/g, " "), nextAction.trim().replace(/\s+/g, " "), normalizedPr);
  });
  document.querySelectorAll("[data-coord-input]").forEach(button => button.onclick = () => {
    const question = prompt("Welke concrete input is nodig? Deel geen wachtwoorden, sleutels of privéchat.");
    if (question?.trim()) void updateClaim(button, "awaiting_owner", question.trim().replace(/\s+/g, " "));
  });
  document.querySelectorAll("[data-coord-block]").forEach(button => button.onclick = () => {
    const blocker = prompt("Beschrijf kort de blokkade, zonder privégegevens.");
    if (blocker?.trim()) void updateClaim(button, "blocked", blocker.trim().replace(/\s+/g, " "));
  });
  document.querySelectorAll("[data-coord-release]").forEach(button => button.onclick = () => {
    if (!confirm("Deze claim expliciet vrijgeven? Dit maakt het gebied beschikbaar voor ander werk.")) return;
    const claimIssue = button.dataset.coordRelease;
    const claimId = button.dataset.claimId;
    void (async () => {
      runtime.busy = true;
      runtime.error = "";
      try {
        await invoke("collaboration_dispatch", { request: { operation: "release", claimId, claimIssue, releaseStatus: "done" } });
        runtime.message = "Vrijgave verstuurd. De claim blijft staan tot GitHub de actie bevestigt.";
        runtime.messageIsError = false;
      } catch (error) {
        runtime.error = String(error?.message ?? error);
      } finally {
        runtime.busy = false;
        rerender();
      }
    })();
  });

  const sound = document.querySelector("#coord-sound-enabled");
  if (sound) sound.onchange = () => {
    data.preferences.coordinationSound = sound.checked;
    if (!sound.checked) runtime.pendingInputAlerts.clear();
    save();
  };
  const testSound = document.querySelector("#coord-sound-test");
  if (testSound) testSound.onclick = async () => {
    runtime.soundError = "";
    try {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) throw new Error("Deze Windows WebView ondersteunt geen Web Audio.");
      runtime.audioContext ||= new AudioContext();
      await runtime.audioContext.resume();
      if (!playTone(runtime)) throw new Error("Audio is niet actief; klik opnieuw op Test geluid.");
    } catch (error) {
      runtime.soundError = String(error?.message ?? error);
      rerender();
    }
  };
}
