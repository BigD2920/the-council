// Duo-pagina: twee sessies naast elkaar. Links de Werker, rechts de Controleur, met voortgang erbij.
import { esc, button, pill, emptyState } from "../ui/components.js";
import { makeAsk } from "../council-chat.js";
import { refreshConnections } from "../connections.js";
import { duoMembers, ensureDuos, createDuo, addDuo, steerDuo, runDuo, duoSteps, isLocal, DUO_STATES, DEFAULT_ROUNDS } from "../duo-session.js";
import { repoSkills, buildDuoSkills, MAX_DUO_SKILLS } from "../duo-skills.js";

const busy = duo => duo?.state === "werkt" || duo?.state === "controleert";
const TONES = { goed: "ok", wacht: "warn", gestopt: "warn", fout: "bad", werkt: "info", controleert: "info" };
const VERDICTS = { goed: ["Goed", "ok"], aanpassen: ["Aanpassen", "warn"], onduidelijk: ["Geen duidelijk oordeel", "bad"] };
const draft = { task: "", worker: "", reviewer: "", steer: "", error: "", auto: true, open: false, skills: [] };
const stopped = new Set();

export const activeDuo = data => ensureDuos(data).find(d => d.id === data.activeDuoId) || data.duos[0] || null;

const place = member => isLocal(member) ? "op deze pc, gratis" : member.kind === "cli" ? "via je eigen account" : `gratis sleutel van ${member.provider}`;

/** Waar gaat je tekst naartoe? Altijd zichtbaar, zodat lokaal ook echt lokaal betekent. */
export function privacyLine(duo) {
  const away = [duo.worker, duo.reviewer].filter(m => !isLocal(m)).map(m => m.kind === "cli" ? m.label : m.provider);
  return away.length ? `Je opdracht gaat naar: ${[...new Set(away)].join(", ")}.` : "Beide AI's draaien op deze pc. Je tekst verlaat je pc niet.";
}

function memberSelect(id, label, members, value) {
  return `<label class="duo-pick"><span>${esc(label)}</span><select id="${id}">${members.map(m => `<option value="${esc(m.id)}" ${m.id === value ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select></label>`;
}

function skillPicker(skills, chosen = []) {
  if (!skills.length) return "";
  return `<details class="duo-skills" ${chosen.length ? "open" : ""}><summary>Skills voor beide AI's (hoogstens ${MAX_DUO_SKILLS})</summary>${skills.map(s => `<label class="duo-auto"><input type="checkbox" data-duo-skill="${esc(s.name)}" ${chosen.includes(s.name) ? "checked" : ""}> <span><b>${esc(s.name)}</b> ${esc(s.description)}</span></label>`).join("")}</details>`;
}

export function duoForm(members, state = draft, skills = repoSkills()) {
  if (members.length < 2) return emptyState({
    title: "Je hebt minstens twee AI's nodig",
    text: members.length ? `Nu is alleen ${members[0].label} beschikbaar. Download een tweede lokaal model of koppel een gratis AI.` : "Download een lokaal model of koppel een gratis AI.",
    action: `<button type="button" class="btn primary" data-page="AI-verbindingen">AI toevoegen</button>`,
  });
  const worker = members.some(m => m.id === state.worker) ? state.worker : members[0].id;
  const reviewer = members.some(m => m.id === state.reviewer) && state.reviewer !== worker ? state.reviewer : members.find(m => m.id !== worker).id;
  return `<form id="duo-form" class="duo-form"><textarea id="duo-task" rows="3" placeholder="Wat moet er gebeuren?" aria-label="Opdracht">${esc(state.task)}</textarea>
<div class="duo-picks">${memberSelect("duo-worker", "Werker", members, worker)}${memberSelect("duo-reviewer", "Controleur", members, reviewer)}<label class="duo-auto"><input type="checkbox" id="duo-auto" ${state.auto ? "checked" : ""}> Automatisch verder, hoogstens ${DEFAULT_ROUNDS} rondes</label><button class="btn primary" type="submit">Start sessie</button></div>
${skillPicker(skills, state.skills)}
${state.error ? `<p class="duo-error" role="alert">${esc(state.error)}</p>` : ""}</form>`;
}

function message(m) {
  const verdict = m.verdict && VERDICTS[m.verdict];
  const who = m.who === "jij" ? "Jij stuurt bij" : `Ronde ${m.round}`;
  return `<article class="duo-msg ${m.who === "jij" ? "duo-you" : ""}"><header><small>${esc(who)}</small>${verdict ? pill(verdict[0], verdict[1]) : ""}</header><div>${esc(m.text || "Geen opmerkingen.")}</div></article>`;
}

function pane(role, member, log, active, empty) {
  return `<section class="duo-pane ${active ? "duo-active" : ""}" aria-label="${esc(role)}"><header><div><b>${esc(member.label)}</b><small>${esc(role)} · ${esc(place(member))}</small></div>${active ? pill("Bezig", "info") : ""}</header><div class="duo-log">${log.map(message).join("") || `<p class="muted-text">${esc(empty)}</p>`}</div></section>`;
}

export function progressPanel(duo, skills = repoSkills()) {
  const chosen = buildDuoSkills(skills, duo.skills).used;
  const known = new Set(chosen.map(s => s.name));
  const gone = (duo.skills || []).filter(n => !known.has(n)).slice(0, MAX_DUO_SKILLS);
  const used = [...new Set([duo.worker.label, duo.reviewer.label]), ...chosen.map(s => `Skill: ${s.name}${s.short ? " (ingekort)" : ""}`), ...gone.map(n => `Skill: ${n} (niet gebruikt)`)];
  return `<aside class="duo-progress"><h3>Voortgang</h3><ol>${duoSteps(duo).map(s => `<li class="duo-${s.state}">${esc(s.label)}</li>`).join("")}</ol><h3>Gebruikt in deze sessie</h3><ul>${used.map(u => `<li>${esc(u)}</li>`).join("")}</ul><p>${esc(privacyLine(duo))}</p></aside>`;
}

export function duoDetail(duo, state = draft) {
  const running = busy(duo);
  const waiting = ["wacht", "gestopt", "fout", "goed"].includes(duo.state);
  return `<div class="duo-title"><div><h3>${esc(duo.worker.label)} werkt samen met ${esc(duo.reviewer.label)}</h3><p>${esc(duo.task)}</p></div>${pill(DUO_STATES[duo.state] || duo.state, TONES[duo.state])}</div>
${duo.error ? `<p class="duo-error" role="alert">${esc(duo.error)}</p>` : ""}
<div class="duo-grid">${pane("Werker", duo.worker, duo.workerLog, duo.state === "werkt", "Hier komt het werk.")}${pane("Controleur", duo.reviewer, duo.reviewerLog, duo.state === "controleert", "Hier komt de controle.")}${progressPanel(duo)}</div>
${waiting && duo.state !== "goed" && duo.nextPrompt ? `<label class="duo-next"><span>Vervolgprompt voor de Werker (je mag hem aanpassen)</span><textarea id="duo-next" rows="4">${esc(duo.nextPrompt)}</textarea></label>` : ""}
<form id="duo-steer-form" class="duo-steer"><input id="duo-steer" value="${esc(state.steer)}" placeholder="Stuur bij: wat moet er anders?" aria-label="Bijsturen"><button class="btn" type="submit">Bijsturen</button>${running ? button({ label: "Stop", variant: "reject", attrs: `id="duo-stop"` }) : button({ label: duo.round ? "Ga verder" : "Start", variant: "primary", attrs: `id="duo-run"` })}</form>`;
}

export function duoView(data, runtime = {}, state = draft) {
  const duos = ensureDuos(data);
  const duo = activeDuo(data);
  const showForm = !duo || state.open;
  return `<div id="duo-root" class="duo-root"><div class="intro"><div><h2>Duo</h2><p>Laat één AI werken en een andere controleren. Jij kiest wie wat doet en stuurt bij.</p></div>${duo ? button({ label: showForm ? "Annuleren" : "Nieuwe sessie", variant: showForm ? "default" : "primary", attrs: `id="duo-new"` }) : ""}</div>
${duos.length ? `<nav class="duo-tabs" aria-label="Duo-sessies">${duos.map(d => `<button type="button" data-duo="${esc(d.id)}" class="${d.id === duo.id && !showForm ? "sel" : ""}"><b>${esc(d.task.slice(0, 40))}</b><small>${esc(DUO_STATES[d.state] || d.state)}</small></button>`).join("")}</nav>` : ""}
${showForm ? (runtime.loaded ? duoForm(duoMembers(data, runtime), state) : `<p class="muted-text">AI's zoeken…</p>`) : duoDetail(duo, state)}</div>`;
}

export function bindDuo({ getData, runtime, invoke, save, addLog, navigate }) {
  const root = document.querySelector("#duo-root");
  if (!root) return;
  const redraw = () => {
    const current = document.querySelector("#duo-root");
    if (!current) return;
    const focus = document.activeElement?.id;
    const at = document.activeElement?.selectionStart;
    const next = document.querySelector("#duo-next")?.value;
    current.outerHTML = duoView(getData(), runtime);
    const box = document.querySelector("#duo-next");
    if (box && next !== undefined) box.value = next;
    bindDuo({ getData, runtime, invoke, save, addLog, navigate });
    if (focus?.startsWith("duo-")) {
      const el = document.getElementById(focus);
      el?.focus();
      if (Number.isInteger(at)) el?.setSelectionRange?.(at, at);
    }
  };
  const $ = id => document.getElementById(id);
  // main.js kan `data` vervangen (sync of conflict); de lopende sessie moet dan in de nieuwe data blijven staan.
  const keepInData = duo => {
    const duos = ensureDuos(getData());
    const index = duos.findIndex(d => d.id === duo.id);
    if (index >= 0) duos[index] = duo; else duos.unshift(duo);
  };
  const start = async duo => {
    if (busy(duo)) return;
    stopped.delete(duo.id);
    const edited = $("duo-next")?.value.trim();
    if (edited) duo.nextPrompt = edited;
    addLog(`Duo gestart: ${duo.worker.label} werkt, ${duo.reviewer.label} controleert`);
    await runDuo(duo, { ask: makeAsk(invoke), skills: buildDuoSkills(repoSkills(), duo.skills).text, shouldStop: () => stopped.has(duo.id), onUpdate: () => { keepInData(duo); save(); redraw(); } });
    addLog(`Duo: ${DUO_STATES[duo.state]}`);
    save(); redraw();
  };
  if (!runtime.loaded && !runtime.duoLoading) {
    runtime.duoLoading = true;
    refreshConnections(runtime, invoke).catch(() => {}).finally(() => { runtime.duoLoading = false; runtime.loaded = true; redraw(); });
  }
  root.querySelectorAll("[data-page]").forEach(b => b.onclick = () => navigate(b.dataset.page));
  root.querySelectorAll("[data-duo]").forEach(b => b.onclick = () => { getData().activeDuoId = b.dataset.duo; Object.assign(draft, { open: false, steer: "" }); save(); redraw(); });
  if ($("duo-new")) $("duo-new").onclick = () => { draft.open = !draft.open; draft.error = ""; redraw(); };
  const keep = (id, key) => { const el = $(id); if (el) el.oninput = () => { draft[key] = el.type === "checkbox" ? el.checked : el.value; }; };
  keep("duo-task", "task"); keep("duo-worker", "worker"); keep("duo-reviewer", "reviewer"); keep("duo-auto", "auto"); keep("duo-steer", "steer");
  root.querySelectorAll("[data-duo-skill]").forEach(box => box.onchange = () => {
    const others = draft.skills.filter(n => n !== box.dataset.duoSkill);
    if (box.checked && others.length >= MAX_DUO_SKILLS) { box.checked = false; return; }
    draft.skills = box.checked ? [...others, box.dataset.duoSkill] : others;
  });
  if ($("duo-form")) $("duo-form").onsubmit = event => {
    event.preventDefault();
    const members = duoMembers(getData(), runtime);
    const pick = id => members.find(m => m.id === $(id).value);
    try {
      const duo = addDuo(getData(), createDuo({ task: $("duo-task").value, worker: pick("duo-worker"), reviewer: pick("duo-reviewer"), autoContinue: $("duo-auto").checked, skills: draft.skills }));
      Object.assign(draft, { task: "", error: "", open: false, skills: [] });
      start(duo);
    } catch (error) { draft.error = error.message; redraw(); }
  };
  const duo = activeDuo(getData());
  if ($("duo-steer-form")) $("duo-steer-form").onsubmit = event => {
    event.preventDefault();
    if (steerDuo(duo, $("duo-steer").value)) { draft.steer = ""; save(); redraw(); }
  };
  if ($("duo-run")) $("duo-run").onclick = () => start(duo);
  if ($("duo-stop")) $("duo-stop").onclick = () => { stopped.add(duo.id); $("duo-stop").disabled = true; $("duo-stop").textContent = "Stopt na deze stap"; };
}
