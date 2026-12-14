// Council Companion: compact zwevend always-on-top mini-venster (zonder Alt+Tab).
import { renderMarkdown } from "./chat-render.js";
import { messagesForProject } from "./project-chat.js";
import { chatModeBar, councilDetails, councilStatus } from "./council-chat.js";
import { ensureCouncilPrefs } from "./council-round.js";
import { chatQueueView } from "./chat-queue.js";

export function createCompanionRuntime() {
  return { alwaysOnTop: true, collapsed: false, notice: "" };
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
  <div class="comp-history" id="chat-history">
    ${projectChat.length
      ? projectChat.map(m => `<article class="chat-msg ${m.role === "user" ? "user" : m.role === "assistant" ? "assistant" : "system"}"><small>${m.role === "user" ? "Jij" : m.role === "assistant" ? "The Council" : "Status"} · ${esc(m.at || "")}</small><div class="message-body">${m.role === "assistant" ? renderMarkdown(m.text, esc) : esc(m.text)}</div>${councilDetails(m, esc)}</article>`).join("")
      : `<div class="comp-empty"><p>Stel snel een vraag zonder Alt+Tab. Antwoorden worden bewaard bij dit project.</p></div>`}
  </div>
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
  const input = $("#chat-input");
  if (input) input.onkeydown = e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      document.querySelector("#chat-form")?.requestSubmit();
    }
  };
  const hist = $("#chat-history");
  if (hist) hist.scrollTop = hist.scrollHeight;
}
