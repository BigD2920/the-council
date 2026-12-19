// Desktop pet: een klein altijd-bovenop venster dat toont wat The Council doet en
// goedkeuringen (voorstellen) met één klik laat afhandelen. Het roept zelf nooit een model aan:
// het leest alleen de lokale app-stand en gebruikt dezelfde decide()-logica als de hoofdpagina.
import { councilStatus } from "./council-chat.js";

export function createPetRuntime() {
  return { notice: "", mood: "idle" };
}

/** Wat de pet toont: lopende ronde, wachtende voorstellen of rustig. */
export function petState(data) {
  const proposals = (data.proposals || []).filter(p => p && p.status === "Nieuw");
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  const waitingJob = jobs.find(j => j && (j.status === "wacht" || j.phase === "wacht")) || null;
  const running = !!councilStatus.running;
  const status = running
    ? (councilStatus.text || "De raad is aan het werk…")
    : waitingJob
      ? "Een taak wacht op jouw goedkeuring"
      : proposals.length
        ? `${proposals.length} voorstel${proposals.length === 1 ? "" : "len"} wachten op jou`
        : "Ik kijk mee";
  const mood = running ? "busy" : waitingJob || proposals.length ? "ask" : "idle";
  return { running, proposals, waitingJob, status, mood };
}

export function petView({ data, rt, esc }) {
  const s = petState(data);
  const asks = s.proposals.slice(0, 2).map(p => `<div class="pet-ask"><b>${esc(p.title)}</b><div class="pet-actions"><button data-pet-approve="${esc(p.id)}">Toestaan</button><button class="reject" data-pet-reject="${esc(p.id)}">Weigeren</button></div></div>`).join("");
  return `<div class="pet-root ${s.mood}">
  <div class="pet-drag" data-tauri-drag-region></div>
  <div class="pet-orb" aria-hidden="true"><i></i><i></i><i></i><b>♛</b></div>
  <div class="pet-card">
    <div class="pet-status"><span class="pet-dot ${s.mood}"></span>${esc(s.status)}</div>
    ${asks || `<div class="pet-hint">${esc(s.running ? "Ik laat zien wat de raad doet." : "Niets wacht op je. Ik blijf in de buurt.")}</div>`}
    ${rt.notice ? `<div class="pet-notice">${esc(rt.notice)}</div>` : ""}
    <div class="pet-tools"><button data-pet-action="dashboard">Dashboard</button><button data-pet-action="hide">Verbergen</button></div>
  </div>
</div>`;
}

export function bindPet({ rt, invoke, decide, rerender }) {
  const all = sel => document.querySelectorAll(sel);
  all("[data-pet-approve]").forEach(b => b.onclick = () => decide?.(b.dataset.petApprove, "approve"));
  all("[data-pet-reject]").forEach(b => b.onclick = () => decide?.(b.dataset.petReject, "reject"));
  all("[data-pet-action]").forEach(b => b.onclick = async () => {
    try {
      if (b.dataset.petAction === "dashboard") await invoke("focus_main_window");
      if (b.dataset.petAction === "hide") await invoke("toggle_pet_window");
    } catch (e) {
      rt.notice = String(e?.message ?? e);
      rerender?.();
    }
  });
}
