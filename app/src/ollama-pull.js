// Voortgangs- en annuleerbeheer voor lokale modeldownloads via Ollama (issue #403, deel 1).
// Puur JavaScript zonder DOM, zodat het met node:test getest kan worden.
// Zodra PR #415 (`claim: council`) gemerged is, wordt dit gekoppeld in observatory.js.

export const PULL_PROGRESS_EVENT = "ollama-pull-progress";

/** Formatteert bytes leesbaar in het Nederlands (bijv. "1,2 GB" of "450 MB"). */
export function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (n >= 1024 ** 2) return `${Math.round(n / 1024 ** 2)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${Math.round(n)} B`;
}

/** Maakt de beginstatus van een modeldownload. */
export function createPullState(model) {
  return {
    model: String(model || "").trim(),
    phase: "idle", // "idle" | "downloading" | "verifying" | "installed" | "cancelled" | "error"
    status: "",
    completed: 0,
    total: 0,
    percent: null,
    error: "",
    canRetry: false,
  };
}

/** Verwerkt één streaming voortgangsevent (negeert events voor andere modellen). */
export function applyPullEvent(state, event) {
  if (!state || !event || typeof event !== "object") return state;
  if (event.model && String(event.model).trim() !== state.model) return state;
  const completed = Math.max(0, Number(event.completed) || 0);
  const total = Math.max(0, Number(event.total) || 0);
  const percent = Number.isFinite(Number(event.percent))
    ? Math.max(0, Math.min(100, Math.round(Number(event.percent))))
    : total > 0
      ? Math.max(0, Math.min(100, Math.round((completed / total) * 100)))
      : state.percent;
  return {
    ...state,
    phase: "downloading",
    status: String(event.status || state.status || ""),
    completed: total > 0 || completed > 0 ? completed : state.completed,
    total: total > 0 ? total : state.total,
    percent,
    error: "",
    canRetry: false,
  };
}

/** Controleert of `targetModel` echt in de lokale Ollama-lijst voorkomt (cloud-tags tellen niet mee). */
export function modelIsListed(models, targetModel) {
  const target = String(targetModel || "").trim().toLowerCase();
  if (!target) return false;
  const candidates = target.includes(":") ? [target] : [target, `${target}:latest`];
  return (Array.isArray(models) ? models : []).some(entry => {
    const raw = typeof entry === "string" ? entry : entry?.name;
    const name = String(raw || "").trim().toLowerCase();
    if (!name || /cloud/i.test(name)) return false;
    return candidates.includes(name);
  });
}

/** Korte Nederlandse tekst voor de voortgangsregel en statusbadge. */
export function formatPullProgress(state) {
  if (!state) return "";
  switch (state.phase) {
    case "downloading": {
      const pct = state.percent !== null ? ` ${state.percent}%` : "";
      const sizes = state.total > 0 ? ` (${formatBytes(state.completed)} / ${formatBytes(state.total)})` : "";
      return `Bezig…${pct}${sizes}`;
    }
    case "verifying":
      return "Controleren of het model echt lokaal aanwezig is…";
    case "installed":
      return "Geïnstalleerd";
    case "cancelled":
      return "Geannuleerd";
    case "error":
      return state.error ? `Mislukt: ${state.error}` : "Mislukt";
    default:
      return "";
  }
}

/**
 * Start een streaming modeldownload, stuurt voortgang door naar `onUpdate`,
 * en zet de status pas op "installed" wanneer `ollama_list_models` het model echt toont.
 */
export async function pullModelWithProgress({ model, invoke, listen = null, onUpdate = () => {} }) {
  const target = String(model || "").trim();
  let state = { ...createPullState(target), phase: "downloading", status: "starten" };
  onUpdate(state);

  let unlisten = null;
  if (typeof listen === "function") {
    try {
      unlisten = await listen(PULL_PROGRESS_EVENT, event => {
        state = applyPullEvent(state, event?.payload ?? event);
        onUpdate(state);
      });
    } catch {
      /* zonder event-API blijft de download wel werken */
    }
  }

  try {
    await invoke("ollama_pull", { model: target });
    state = { ...state, phase: "verifying", status: "controleren" };
    onUpdate(state);

    const models = await invoke("ollama_list_models");
    if (modelIsListed(models, target)) {
      state = { ...state, phase: "installed", status: "klaar", percent: 100, error: "", canRetry: false };
      onUpdate(state);
      return state;
    }

    state = {
      ...state,
      phase: "error",
      status: "niet-gevonden",
      error: "Download leek klaar, maar het model staat nog niet in Ollama.",
      canRetry: true,
    };
    onUpdate(state);
    return state;
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (/geannuleerd/i.test(msg)) {
      state = { ...state, phase: "cancelled", status: "geannuleerd", error: "", canRetry: true };
    } else {
      state = { ...state, phase: "error", status: "fout", error: msg, canRetry: true };
    }
    onUpdate(state);
    return state;
  } finally {
    if (typeof unlisten === "function") {
      try { await unlisten(); } catch { /* negeer opruimfout */ }
    }
  }
}

/** Stuurt een annuleerverzoek naar de lopende streaming download in Rust. */
export async function cancelModelPull({ model, invoke }) {
  const target = String(model || "").trim();
  if (!target) return false;
  return Boolean(await invoke("ollama_pull_cancel", { model: target }));
}
