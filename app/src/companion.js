// Council Companion: compact zwevend always-on-top mini-venster (zonder Alt+Tab).
import { renderMarkdown } from "./chat-render.js";
import { messagesForProject } from "./project-chat.js";
import { chatModeBar, councilDetails, councilStatus } from "./council-chat.js";
import { ensureCouncilPrefs } from "./council-round.js";
import { chatQueueView } from "./chat-queue.js";
import { isSubmitEnter } from "./a11y.js";

export const COMPANION_QUICK_PROMPTS = [
  { id: "summarize", label: "⚡ Samenvatten", text: "Vat dit kort en duidelijk in maximaal 5 punten samen:\n" },
  { id: "debug", label: "🔧 Fout uitleggen", text: "Leg deze foutmelding eenvoudig uit en geef de snelste oplossing:\n" },
  { id: "rewrite", label: "✍️ Herschrijf", text: "Herschrijf deze tekst professioneel en natuurlijk in het Nederlands:\n" },
  { id: "selfbuild", label: "🛠️ Zelfbouw", text: "/bouw " },
];

export function createCompanionRuntime() {
  return { alwaysOnTop: true, collapsed: false, notice: "", copiedMsg: null };
}

export function companionView({ data, rt, esc, chatBusy, chatQueue, privacyHint }) {
  const prefs = ensureCouncilPrefs(data);
  const projectChat = messagesForProject(data.chat, data.activeProjectId).slice(-14);
  const projectOptions = (data.projects || [])
    .map(p => `<option value="${esc(p.id)}" ${p.id === data.activeProjectId ? "selected" : ""}>${esc(p.name)}</option>`)
    .join("");
  const live = councilStatus.running
    ? `<div class="comp-live"><i class="dot"></i><span>${esc(councilStatus.text || "Council-ronde bezig…")}</span></div>`
    : "";
  const quickBar = `<div class="conn-row" style="gap:6px;padding:4px 8px;flex-wrap:wrap">${COMPANION_QUICK_PROMPTS.map(q => `<button type="button" class="link-btn" data-comp-quick="${esc(q.id)}">${esc(q.label)}</button>`).join("")}</div>`;
  return `<div class="comp-root ${rt.collapsed ? "collapsed" : ""}">
  <header class="comp-head">
    <div class="comp-brand"><span class="logo">♛</span><div><b>THE COUNCIL</b><small>Companion · Ctrl+Alt+C</small></div></div>
    <div class="comp-tools">
      <button id="comp-pin" class="${rt.alwaysOnTop ? "active" : ""}" title="Altijd boven andere vensters houden">${rt.alwaysOnTop ? "📌 Bovenop" : "◇ Los"}</button>
      <button id="comp-collapse" title="Inklappen / uitklappen">${rt.collapsed ? "▾" : "▴"}</button>
      <button id="comp-dashboard" title="Open volledig dashboard">▦ Dashboard</button>
    </div>
  </header>
  ${rt.notice ? `<div class="comp-notice">${esc(rt.notice)}</div>` : ""}
  ${rt.collapsed ? "" : `<div class="comp-bar">
    <select id="comp-project" aria-label="Actief project">${projectOptions}</select>
    <span class="pill">${prefs.chatMode === "council" ? `${prefs.councilMembers.length} leden${prefs.claudeRole !== "uit" ? " + Claude" : ""}` : (data.preferences.localModel || "Lokaal")}</span>
  </div>
  ${live}
  <div class="comp-history" id="chat-history" role="log" aria-live="polite" aria-label="Gesprek" style="position:relative">
    ${projectChat.length
      ? projectChat.map((m, idx) => `<article class="chat-msg ${m.role === "user" ? "user" : m.role === "assistant" ? "assistant" : "system"}"><small>${m.role === "user" ? "Jij" : m.role === "assistant" ? "The Council" : "Status"} · ${esc(m.at || "")}${m.role === "assistant" ? ` <button type="button" class="link-btn" data-comp-copy="${idx}" title="Antwoord kopiëren">${rt.copiedMsg === m ? "✓ Gekopieerd" : "📋 Kopieer"}</button>` : ""}</small><div class="message-body">${m.role === "assistant" ? renderMarkdown(m.text, esc) : esc(m.text)}</div>${councilDetails(m, esc, !!data.preferences?.showSteps)}</article>`).join("")
      : `<div class="comp-empty"><p>Stel snel een vraag zonder Alt+Tab. Antwoorden worden bewaard bij dit project.</p></div>`}
    <button type="button" id="comp-scroll-bottom" class="chat-scroll-bottom" title="Naar nieuwste bericht" hidden>↓</button>
  </div>
  ${quickBar}
  ${chatQueue ? chatQueueView(chatQueue, data.activeProjectId, esc) : ""}
  <form id="chat-form" class="chat-compose comp-compose">
    ${chatModeBar(data, esc)}
    <textarea id="chat-input" placeholder="${chatBusy ? "Blijf gerust typen… (Enter = in wachtrij zonder te onderbreken)" : "Vraag iets aan The Council… (Enter = versturen, Shift+Enter = nieuwe regel)"}" rows="2">${esc(chatQueue?.draft || "")}</textarea>
    <div>
      <small>${esc(privacyHint)}</small>
      <button class="primary" type="submit">${chatBusy ? "＋ In wachtrij" : "Versturen"}</button>
    </div>
  </form>`}
</div>`;
}

export function bindCompanion({ getData, rt, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const all = s => document.querySelectorAll(s);
  const pin = $("#comp-pin");
  if (pin) pin.onclick = async () => {
    const next = !rt.alwaysOnTop;
    try {
      await invoke("set_companion_always_on_top", { enabled: next });
      rt.alwaysOnTop = next;
      rt.notice = "";
      addLog(next ? "Companion vastgezet boven andere vensters" : "Companion niet langer altijd bovenop");
    } catch (e) {
      rt.notice = "Altijd-bovenop mislukt: " + String(e);
    }
    rerender();
  };
  const col = $("#comp-collapse");
  if (col) col.onclick = () => { rt.collapsed = !rt.collapsed; rerender(); };
  const dash = $("#comp-dashboard");
  if (dash) dash.onclick = async () => {
    try { await invoke("focus_main_window"); }
    catch (e) { rt.notice = "Dashboard openen mislukt: " + String(e); rerender(); }
  };
  const proj = $("#comp-project");
  if (proj) proj.onchange = () => {
    getData().activeProjectId = proj.value;
    save();
    rerender();
  };
  all("[data-comp-quick]").forEach(btn => {
    btn.onclick = () => {
      const q = COMPANION_QUICK_PROMPTS.find(x => x.id === btn.dataset.compQuick);
      const input = $("#chat-input");
      if (!q || !input) return;
      input.value = q.text + (input.value.trim() ? input.value : "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    };
  });
  all("[data-comp-copy]").forEach(btn => {
    btn.onclick = async () => {
      const idx = Number(btn.dataset.compCopy);
      const list = messagesForProject(getData().chat, getData().activeProjectId).slice(-14);
      const msg = list[idx];
      if (!msg?.text) return;
      if (typeof navigator?.clipboard?.writeText !== "function") {
        rt.notice = "Klembord is niet beschikbaar in deze omgeving.";
        rerender();
        return;
      }
      try {
        await navigator.clipboard.writeText(String(msg.text));
        rt.copiedMsg = msg;
        rt.notice = "";
      } catch {
        rt.notice = "Kopiëren naar klembord mislukt.";
      }
      rerender();
    };
  });
  const input = $("#chat-input");
  if (input) input.onkeydown = e => {
    if (isSubmitEnter(e)) {
      e.preventDefault();
      document.querySelector("#chat-form")?.requestSubmit();
    }
  };
  const hist = $("#chat-history");
  const jumpBtn = $("#comp-scroll-bottom");
  if (hist) {
    const scrollBottom = () => {
      hist.scrollTop = hist.scrollHeight;
      if (jumpBtn) jumpBtn.hidden = true;
    };
    const updateJump = () => {
      if (!jumpBtn) return;
      const dist = hist.scrollHeight - hist.scrollTop - hist.clientHeight;
      jumpBtn.hidden = dist <= 80;
    };
    scrollBottom();
    if (typeof globalThis.requestAnimationFrame === "function") {
      globalThis.requestAnimationFrame(scrollBottom);
    }
    hist.onscroll = updateJump;
    if (jumpBtn) jumpBtn.onclick = () => {
      if (typeof hist.scrollTo === "function") hist.scrollTo({ top: hist.scrollHeight, behavior: "smooth" });
      else scrollBottom();
      jumpBtn.hidden = true;
    };
  }
}
