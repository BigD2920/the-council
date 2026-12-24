// Instellingen-kaart "Updates en synchronisatie" + automatische start-up flow.
import { confirm as tauriConfirm } from "@tauri-apps/plugin-dialog";
import { ensureSyncPrefs, syncNow, deviceId, SYNC_INTERVAL_MS, detectConflicts } from "./sync.js";
import { normalizeDevices, deviceAge, conflictLabel, platformIcon } from "./sync-ui.js";

export const TOKEN_HELP_URL = "https://github.com/settings/personal-access-tokens/new";
export const DATA_REPO_NEW_URL = "https://github.com/new?name=the-council-data&visibility=private";
export const UPDATE_CHANNELS = ["stable", "test"];

/** Alleen "test" schakelt het testkanaal in; alles anders valt veilig terug op "stable". */
export function normalizeUpdateChannel(channel) {
  return String(channel || "").trim().toLowerCase() === "test" ? "test" : "stable";
}

/** Leest het gekozen updatekanaal uit de opgeslagen voorkeuren (standaard: Stabiel). */
export function getUpdateChannel(data) {
  return normalizeUpdateChannel(data?.preferences?.updateChannel);
}

/** Leesbare Nederlandse naam van een updatekanaal. */
export function updateChannelLabel(channel) {
  return normalizeUpdateChannel(channel) === "test" ? "Test" : "Stabiel";
}

export function createUpdateRuntime() {
  return { status: null, checking: false, installing: false, startedAt: 0, message: "", error: "", syncing: false, syncMessage: "", login: null, conflicts: null, conflictBusy: false, channel: "stable" };
}

/** Klein voortgangsbalkje rechtsboven zolang een update wordt gecontroleerd, gedownload of geïnstalleerd. */
export function updateProgressView(rt, esc) {
  if (!rt || (!rt.checking && !rt.installing)) return "";
  const d = rt.download || {};
  const pct = d.total > 0 ? Math.min(100, Math.round((d.downloaded / d.total) * 100)) : null;
  const label = pct !== null ? `Update downloaden… ${pct}%` : rt.installing ? "Update installeren…" : "Update controleren…";
  return `<div class="upd-progress" id="upd-progress" data-since="${Number(rt.startedAt) || Date.now()}" title="${esc(label)}"><div class="upd-progress-bar"><i style="${pct !== null ? `width:${pct}%;animation:none` : ""}"></i></div><small><span id="upd-progress-label">${esc(label)}</span> <span id="upd-progress-time">0 s</span></small></div>`;
}

/** Eén listener voor de downloadvoortgang van de updater; werkt de balk bij zonder de pagina te hertekenen. */
export function listenUpdateProgress(rt) {
  if (rt._listenStarted) return;
  rt._listenStarted = true;
  import("@tauri-apps/api/event")
    .then(({ listen }) => listen("update-download", event => {
      const p = event.payload || {};
      rt.download = { downloaded: Number(p.downloaded) || 0, total: Number(p.total) || 0 };
      paintUpdateProgress(rt);
    }).then(unlisten => { rt._unlisten = unlisten; }))
    .catch(() => { /* buiten Tauri (tests/webbrowser) bestaat de event-API niet */ });
}

function paintUpdateProgress(rt) {
  const bar = document.querySelector("#upd-progress");
  if (!bar) return;
  const d = rt.download || {};
  if (!(d.total > 0)) return;
  const pct = Math.min(100, Math.round((d.downloaded / d.total) * 100));
  const fill = bar.querySelector(".upd-progress-bar i");
  if (fill) { fill.style.width = pct + "%"; fill.style.animation = "none"; }
  const label = document.querySelector("#upd-progress-label");
  if (label) label.textContent = `Update downloaden… ${pct}% (${(d.downloaded / 1048576).toFixed(1)} / ${(d.total / 1048576).toFixed(1)} MB)`;
}

/** Eén klik, geen sleutel: GitHub toont een korte code die je op github.com/login/device bevestigt. */
export const DEVICE_LOGIN_URL = "https://github.com/login/device";

/** Automatische updates: kort na het starten controleren en daarna elke 6 uur opnieuw, zolang de app open staat. */
export const UPDATE_START_DELAY_MS = 3000;
export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
/** Na een mislukte poging (bijv. geen verbinding bij het starten) sneller opnieuw proberen. */
export const UPDATE_RETRY_DELAY_MS = 15 * 60 * 1000;

/** In een ontwikkelbuild (vite dev) installeert de app nooit automatisch; de echte app wel. */
export function autoUpdateAllowed(env) {
  const e = env === undefined ? (typeof import.meta !== "undefined" ? import.meta.env : undefined) : env;
  return !(e && e.DEV === true);
}

/**
 * Automatische updatecontrole: kijkt of er een nieuwe versie is en zet die klaar.
 * Installeert NOOIT zelf: de eigenaar bevestigt eerst met de knop in Instellingen.
 * De Rust-kant controleert bij installatie de Ed25519-handtekening en SHA-256 en maakt
 * eerst een back-up.
 * Geeft { state: "current" | "available" | "busy" | "error", ... } terug.
 */
export async function autoUpdateOnce({ invoke, rt, onChange = () => {}, addLog = () => {}, allowed = autoUpdateAllowed(), channel }) {
  if (!allowed) return { state: "disabled" };
  if (rt.checking || rt.installing) return { state: "busy" };
  const ch = normalizeUpdateChannel(channel ?? rt.channel);
  rt.channel = ch;
  rt.checking = true; rt.startedAt = Date.now(); rt.download = null; rt.error = "";
  onChange();
  let result;
  try {
    const info = await invoke("update_check", { channel: ch });
    if (!info?.available) {
      rt.pendingUpdate = null;
      rt.latestChecked = info?.current ?? "";
      result = { state: "current", current: info?.current ?? "" };
    } else {
      rt.latestChecked = "";
      rt.pendingUpdate = {
        latest: info.latest ?? "",
        current: info.current ?? "",
        notes: String(info.notes ?? "").slice(0, 2000),
        channel: normalizeUpdateChannel(info.channel ?? ch),
        prerelease: Boolean(info.prerelease),
      };
      result = { state: "available", latest: rt.pendingUpdate.latest, channel: rt.pendingUpdate.channel, prerelease: rt.pendingUpdate.prerelease };
      addLog(`Nieuwe ${rt.pendingUpdate.prerelease ? "testversie" : "versie"} ${result.latest || "?"} gevonden (${updateChannelLabel(rt.pendingUpdate.channel)}); installeren wacht op jouw bevestiging.`);
    }
  } catch (e) {
    result = { state: "error", error: String(e?.message ?? e) };
    addLog("Automatische update mislukt: " + result.error);
  }
  rt.checking = false;
  onChange();
  return result;
}

/**
 * Vraagt de eigenaar om bevestiging voordat de app installeert en opnieuw start.
 * Gebruikt de native Tauri-dialoog: WebView2's window.confirm gaf in de praktijk
 * "geannuleerd" terug, ook als de eigenaar op OK klikte, waardoor updates nooit installeerden.
 * Ontbreekt de dialoog, dan wordt niets geïnstalleerd (fail closed).
 */
export async function confirmInstall(info, confirmFn = tauriConfirm) {
  const message = `Nieuwe versie ${info?.latest} installeren? The Council sluit af en start na de installatie opnieuw.`;
  if (typeof confirmFn !== "function") return false;
  try {
    return (await confirmFn(message, { title: "The Council", kind: "warning" })) === true;
  } catch {
    return false;
  }
}

/** Installeert de gedetecteerde update nadat de eigenaar het bevestigt (knop rechtsboven of in Instellingen). */
export async function installPendingUpdate({ rt, invoke, rerender }) {
  if (!rt || rt.installing) return;
  const ch = normalizeUpdateChannel(rt.pendingUpdate?.channel ?? rt.channel);
  rt.installing = true; rt.startedAt = Date.now(); rt.download = null; rt.error = "";
  rerender?.();
  try { rt.message = await invoke("update_install", { channel: ch }); rt.pendingUpdate = null; }
  catch (e) { rt.error = String(e?.message ?? e); }
  rt.installing = false; rerender?.();
}

/**
 * Vraagt de eigenaar om bevestiging voordat de app terugrolt naar de vorige ondertekende release.
 * Zonder dialoog of zonder expliciet "ja" wordt er niets geïnstalleerd (fail closed).
 */
export async function confirmRollback(confirmFn = tauriConfirm) {
  const message = "Terugrollen naar de vorige versie? The Council sluit af, installeert de vorige ondertekende release en start opnieuw. Je gegevens blijven bewaard; de app maakt eerst een back-up.";
  if (typeof confirmFn !== "function") return false;
  try {
    return (await confirmFn(message, { title: "The Council", kind: "warning" })) === true;
  } catch {
    return false;
  }
}

/**
 * Rol terug naar de vorige versie nadat de eigenaar het bevestigt. De Rust-kant kiest de
 * nieuwste stabiele release onder de draaiende versie en controleert opnieuw de
 * Ed25519-handtekening en SHA-256 voordat er iets wordt geïnstalleerd.
 */
export async function rollbackUpdate({ rt, invoke, confirmFn = tauriConfirm, rerender }) {
  if (!rt || rt.installing) return { state: "busy" };
  if (!(await confirmRollback(confirmFn))) return { state: "cancelled" };
  rt.installing = true; rt.startedAt = Date.now(); rt.download = null; rt.error = ""; rt.message = "";
  rerender?.();
  let result;
  try { rt.message = await invoke("update_rollback"); rt.pendingUpdate = null; result = { state: "started", message: rt.message }; }
  catch (e) { rt.error = String(e?.message ?? e); result = { state: "error", error: rt.error }; }
  rt.installing = false; rerender?.();
  return result;
}

/** "ABCD-1234" → nette weergave; alles wat geen aanmeldcode lijkt wordt geweigerd (nooit HTML injecteren). */
export function formatUserCode(code) {
  const c = String(code || "").trim().toUpperCase();
  return /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(c) ? (c.includes("-") ? c : c.slice(0, 4) + "-" + c.slice(4)) : "";
}

/** Vertaalt de status van de Rust-kant naar een korte Nederlandse uitleg voor de kaart. */
export function authSummary(status) {
  if (!status) return { label: "…", ok: false };
  if (status.auth_kind === "app") return { label: "aangemeld bij GitHub", ok: true };
  if (status.auth_kind === "pat") return { label: "oude datasleutel bewaard", ok: true };
  if (status.auth_kind === "expired") return { label: "GitHub-aanmelding verlopen · opnieuw aanmelden", ok: false };
  return { label: "nog niet aangemeld", ok: false };
}

/**
 * Doorloopt de GitHub-aanmelding (device flow): vraagt een code, laat die zien en vraagt GitHub
 * op het opgegeven interval of je hem hebt bevestigd. Puur en testbaar: `sleep` en `now` zijn injecteerbaar.
 * Geeft { ok, state, error } terug; `onUpdate(login)` wordt bij elke wijziging aangeroepen.
 */
export async function runDeviceLogin({ invoke, onUpdate = () => {}, sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => Date.now(), isCancelled = () => false }) {
  let start;
  try { start = await invoke("update_save_token", { token: "", mode: "device_start" }); }
  catch (e) { const error = String(e?.message ?? e); onUpdate({ phase: "error", error }); return { ok: false, state: "error", error }; }
  const userCode = formatUserCode(start?.user_code);
  const deviceCode = String(start?.device_code || "");
  if (!userCode || !deviceCode) { const error = "GitHub gaf geen bruikbare aanmeldcode."; onUpdate({ phase: "error", error }); return { ok: false, state: "error", error }; }
  const expiresAt = now() + Math.max(60, Number(start.expires_in) || 900) * 1000;
  let interval = Math.min(60, Math.max(1, Number(start.interval) || 5));
  onUpdate({ phase: "waiting", userCode, uri: DEVICE_LOGIN_URL, expiresAt });
  while (now() < expiresAt) {
    await sleep((interval + 1) * 1000);
    if (isCancelled()) { onUpdate(null); return { ok: false, state: "cancelled" }; }
    let r;
    try { r = await invoke("update_save_token", { token: deviceCode, mode: "device_poll" }); }
    catch (e) { const error = String(e?.message ?? e); onUpdate({ phase: "error", error }); return { ok: false, state: "error", error }; }
    if (r?.state === "done") { onUpdate({ phase: "done" }); return { ok: true, state: "done" }; }
    if (r?.state === "slow_down") interval = Math.min(120, Math.max(interval + 5, Number(r.interval) || interval + 5));
    else if (r?.state === "expired") { const error = "De code is verlopen. Klik opnieuw op Aanmelden met GitHub."; onUpdate({ phase: "error", error }); return { ok: false, state: "expired", error }; }
    else if (r?.state === "denied") { const error = "Aanmelden is geweigerd op github.com."; onUpdate({ phase: "error", error }); return { ok: false, state: "denied", error }; }
  }
  const error = "De code is verlopen. Klik opnieuw op Aanmelden met GitHub.";
  onUpdate({ phase: "error", error });
  return { ok: false, state: "expired", error };
}

export function looksLikeGithubToken(t) {
  return /^(github_pat_|ghp_)[A-Za-z0-9_]{20,290}$/.test(String(t || "").trim());
}

export const MAX_RELEASE_NOTES_CHARS = 1200;
export const MAX_RELEASE_NOTES_ITEMS = 12;

/**
 * Zet de release-notities van GitHub om naar korte, leesbare tekstregels voor de updatekaart:
 * koppen en scheidingslijnen vallen weg, markdown-links worden hun label, opmaaktekens
 * verdwijnen en de lijst wordt begrensd. De aanroeper escapet de regels voor HTML.
 */
export function formatReleaseNotes(notes, maxChars = MAX_RELEASE_NOTES_CHARS, maxItems = MAX_RELEASE_NOTES_ITEMS) {
  const raw = String(notes ?? "").replace(/\r\n?/g, "\n");
  const lines = [];
  for (const bron of raw.split("\n")) {
    const regel = bron.trim();
    if (!regel || /^#{1,6}(\s|$)/.test(regel) || /^[-*_]{3,}$/.test(regel)) continue;
    const schoon = regel
      .replace(/^>\s?/, "")
      .replace(/^([-*+]|\d+[.)])\s+/, "")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`~]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!schoon) continue;
    lines.push(lines.length ? "• " + schoon : schoon);
    if (lines.length >= Math.max(1, Number(maxItems) || MAX_RELEASE_NOTES_ITEMS)) break;
  }
  let tekst = lines.join("\n");
  const max = Math.max(20, Number(maxChars) || MAX_RELEASE_NOTES_CHARS);
  if (tekst.length > max) {
    const afgekapt = tekst.slice(0, max - 1);
    const laatsteRegel = afgekapt.lastIndexOf("\n");
    tekst = (laatsteRegel > max * 0.5 ? afgekapt.slice(0, laatsteRegel) : afgekapt).trimEnd() + "…";
  }
  return tekst;
}

export function updatesCard(data, rt, esc) {
  const s = ensureSyncPrefs(data);
  const st = rt.status;
  const channel = getUpdateChannel(data);
  const releaseNotes = rt.pendingUpdate ? formatReleaseNotes(rt.pendingUpdate.notes) : "";
  const auth = authSummary(st);
  const login = rt.login;
  const when = iso => iso ? new Date(iso).toLocaleString("nl-BE") : "nog nooit";
  const devices = normalizeDevices(s.knownDevices, deviceId());
  const loginBlock = login?.phase === "waiting"
    ? `<div class="conn-result"><p><b>Stap 1:</b> open <a href="${DEVICE_LOGIN_URL}" target="_blank" rel="noopener noreferrer">github.com/login/device</a> · <b>Stap 2:</b> typ de code <b class="upd-code" style="font-size:1.6em;letter-spacing:.15em">${esc(login.userCode)}</b> · <b>Stap 3:</b> kies <i>Authorize</i>. Deze pagina merkt het vanzelf en rondt de koppeling af.</p><div class="conn-row"><button id="upd-copy-code">Code kopiëren</button><button id="upd-cancel-login">Annuleren</button></div></div>`
    : login?.phase === "done" ? `<div class="conn-result ok"><p>✅ Aangemeld. Synchronisatie staat aan; je chats, taken, projecten en Council zijn op al je apparaten gelijk.</p></div>` : "";
  return `<div class="panel upd-card">
  <div class="paneltitle"><h3>🔄 Updates en synchronisatie</h3><span class="pill ${auth.ok ? "conn-ok" : ""}">${st ? `Versie ${esc(st.current)} · ${esc(auth.label)}` : "…"}</span></div>
  <small class="upd-version-line">${st?.current ? `Geïnstalleerd: v${esc(st.current)}` : "Versie wordt geladen…"} · kanaal: ${esc(updateChannelLabel(channel))}${rt.pendingUpdate ? ` · nieuwste beschikbaar: v${esc(rt.pendingUpdate.latest)}${rt.pendingUpdate.prerelease ? " (testversie)" : ""}` : rt.latestChecked ? " · je hebt de nieuwste versie" : ""}</small>
  <p><b>Updates worden vanzelf gedetecteerd.</b> The Council controleert op de achtergrond (kort na het starten en daarna regelmatig) op een nieuwe, cryptografisch ondertekende Windows-release. Installeren gebeurt pas nadat jij het bevestigt; daarna controleert de app de Ed25519-handtekening én de SHA-256-controlegetallen en maakt eerst een databaseback-up.</p>
  <div class="conn-row"><label for="upd-channel"><b>Updatekanaal</b></label><select id="upd-channel"><option value="stable" ${channel === "stable" ? "selected" : ""}>Stabiel (standaard · hoogstens 1× per week)</option><option value="test" ${channel === "test" ? "selected" : ""}>Test (elke merge op main)</option></select><small>${channel === "test" ? "Je ontvangt ook testversies (prereleases). Lagere versies worden nooit aangeboden." : "Je ontvangt alleen geteste, stabiele releases (hoogstens 1× per week)."}</small></div>
  ${rt.pendingUpdate ? `<div class="conn-result ok"><p><b>Nieuwe ${rt.pendingUpdate.prerelease ? "testversie" : "versie"} ${esc(rt.pendingUpdate.latest)} is beschikbaar.</b> Je hebt ${esc(rt.pendingUpdate.current || st?.current || "?")}. De app installeert alleen als jij het bevestigt.</p><div class="conn-row"><button class="primary" id="upd-install-pending" ${rt.installing ? "disabled" : ""}>${rt.installing ? "Installeren…" : "Installeren en herstarten"}</button><button id="upd-dismiss-pending">Later</button></div>${releaseNotes ? `<details class="upd-help" open><summary>Wat is er nieuw in v${esc(rt.pendingUpdate.latest)}?</summary><p style="white-space:pre-line;margin:6px 0 0">${esc(releaseNotes)}</p></details>` : ""}</div>` : ""}
  ${st?.can_self_update === false ? "" : `<div class="conn-row"><button id="upd-rollback" ${rt.installing ? "disabled" : ""}>${rt.installing ? "Bezig…" : "Terugrollen naar vorige versie"}</button><small>Alleen als een nieuwe versie problemen geeft: de app haalt de vorige ondertekende release op, controleert handtekening en SHA-256, maakt een back-up en installeert die pas na jouw bevestiging.</small></div>`}
  <p><b>Synchroniseren zonder sleutels:</b> klik één keer op <i>Aanmelden met GitHub</i> op elk apparaat (pc, laptop, gsm). Je krijgt een korte code, bevestigt die op github.com en klaar. Je pc hoeft niet aan te staan: elk apparaat praat rechtstreeks met je privé-repo <b>the-council-data</b>. Op de gsm kunnen minder lokale modellen beschikbaar zijn, maar je chats, taken, projecten en Council zijn hetzelfde.</p>
  <div class="conn-row"><button class="primary" id="upd-login" ${login?.phase === "waiting" ? "disabled" : ""}>${st?.auth_kind === "app" ? "Opnieuw aanmelden met GitHub" : "Aanmelden met GitHub"}</button><button id="upd-delete" ${st?.has_token ? "" : "disabled"}>Afmelden</button></div>
  ${loginBlock}
  <details class="upd-help"><summary>Liever een eigen sleutel plakken? (oude methode)</summary>
    <small>Maak een <a href="${TOKEN_HELP_URL}" target="_blank" rel="noopener noreferrer">fine-grained token</a> met alleen toegang tot <b>the-council-data</b> (Contents: Read and write). De sleutel komt in Windows Referentiebeheer of de Android-keystore.</small>
    <div class="conn-row"><input id="upd-token" type="password" autocomplete="off" placeholder="github_pat_…" class="search"><button id="upd-save">Bewaren</button></div>
  </details>
  ${rt.message ? `<div class="conn-result ok"><p>${esc(rt.message)}</p></div>` : ""}${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
  <div class="conn-row"><button id="sync-now" ${st?.has_token && !rt.syncing ? "" : "disabled"}>${rt.syncing ? "Synchroniseren…" : "Nu synchroniseren"}</button><small>Dit apparaat: ${esc(deviceId())} · laatste synchronisatie: ${esc(when(s.lastSync))}${rt.syncMessage ? " · " + esc(rt.syncMessage) : ""}</small></div>
  <div class="sync-devices">${devices.map(d => `<div class="sync-device ${d.isThis ? "this" : ""}"><span class="sync-device-icon">${esc(platformIcon(d.platform))}</span><span><b>${esc(d.device)}${d.isThis ? " (dit apparaat)" : ""}</b><small>${esc(d.platform || "onbekend")}${d.savedAt ? " · " + esc(when(d.savedAt)) + " · " + esc(deviceAge(d.savedAt)) : " · nu"}</small></span></div>`).join("")}</div>
  <div class="conn-row"><button id="sync-check-conflicts" ${st?.has_token && !rt.conflictBusy ? "" : "disabled"}>${rt.conflictBusy ? "Controleren…" : "Conflicten controleren"}</button><small>${Array.isArray(rt.conflicts) ? (rt.conflicts.length ? `${rt.conflicts.length} mogelijk conflict(en): samenvoegen bewaart beide versies.` : "Geen conflicten gevonden.") : "Controleert of twee apparaten hetzelfde item anders wijzigden."}</small></div>
  ${Array.isArray(rt.conflicts) && rt.conflicts.length ? `<ul class="sync-conflicts">${rt.conflicts.map(c => `<li>${esc(conflictLabel(c, data))}<small>${esc((c.devices || []).join(" ↔ "))}</small></li>`).join("")}</ul>` : ""}
  ${rt.syncing ? `<div class="sync-progress"><div class="upd-progress-bar"><i></i></div><small>Synchroniseren…</small></div>` : ""}
  ${s.lastError ? `<div class="conn-result err"><p>Synchronisatie: ${esc(s.lastError)}</p></div>` : ""}
</div>`;
}

export async function refreshUpdateStatus(rt, invoke) {
  try { rt.status = await invoke("update_status"); } catch (e) { rt.status = { current: "?", has_token: false, auth_kind: "none" }; rt.error = String(e?.message ?? e); }
}

export function bindUpdates({ getData, rt, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  listenUpdateProgress(rt);
  const save_ = $("#upd-save");
  if (save_) save_.onclick = async () => {
    const input = $("#upd-token");
    const token = input.value.trim();
    input.value = "";
    if (!looksLikeGithubToken(token)) { rt.error = "Dit lijkt geen GitHub-sleutel (begint met github_pat_)."; rerender(); return; }
    try { await invoke("update_save_token", { token }); rt.error = ""; rt.message = "Sleutel bewaard."; addLog("GitHub-sleutel voor datasynchronisatie bewaard"); }
    catch (e) { rt.error = String(e?.message ?? e); }
    await refreshUpdateStatus(rt, invoke); rerender();
  };
  const login = $("#upd-login");
  if (login) login.onclick = async () => {
    rt.error = ""; rt.message = ""; rt.loginCancelled = false;
    let opened = false;
    const r = await runDeviceLogin({
      invoke,
      isCancelled: () => rt.loginCancelled === true,
      onUpdate: l => {
        rt.login = l; rerender();
        if (l?.phase === "waiting" && !opened) { opened = true; invoke("open_external", { url: l.uri }).catch(() => {}); }
      },
    });
    if (r.ok) {
      ensureSyncPrefs(getData()).enabled = true; save();
      addLog("Aangemeld bij GitHub (sleutelloos); synchronisatie tussen apparaten staat aan");
      await refreshUpdateStatus(rt, invoke); rerender();
      await runSync({ getData, rt, invoke, save, addLog, rerender });
    } else if (r.state !== "cancelled") { rt.error = r.error || "Aanmelden mislukt."; rerender(); }
  };
  const copy = $("#upd-copy-code");
  if (copy) copy.onclick = () => { try { navigator.clipboard?.writeText(rt.login?.userCode || ""); rt.message = "Code gekopieerd."; rerender(); } catch { /* klembord niet beschikbaar */ } };
  const cancel = $("#upd-cancel-login");
  if (cancel) cancel.onclick = () => { rt.loginCancelled = true; rt.login = null; rerender(); };
  const del = $("#upd-delete");
  if (del) del.onclick = async () => {
    try { await invoke("update_delete_token"); rt.message = "Afgemeld."; rt.login = null; addLog("Afgemeld bij GitHub (sleutel en aanmelding verwijderd)"); } catch (e) { rt.error = String(e?.message ?? e); }
    await refreshUpdateStatus(rt, invoke); rerender();
  };
  // Seconden bij het voortgangsbalkje zonder de hele pagina opnieuw te renderen.
  const progress = $("#upd-progress");
  if (progress && !rt._tick) {
    rt._tick = setInterval(() => {
      const bar = $("#upd-progress"), time = $("#upd-progress-time");
      if (!bar || !time) { clearInterval(rt._tick); rt._tick = null; return; }
      const since = Number(bar.dataset.since) || Date.now();
      time.textContent = Math.max(0, Math.round((Date.now() - since) / 1000)) + " s";
    }, 1000);
  }
  const installPending = $("#upd-install-pending");
  if (installPending) installPending.onclick = () => installPendingUpdate({ rt, invoke, rerender });
  const rollback = $("#upd-rollback");
  if (rollback) rollback.onclick = () => rollbackUpdate({ rt, invoke, rerender });
  const dismissPending = $("#upd-dismiss-pending");
  if (dismissPending) dismissPending.onclick = () => { rt.pendingUpdate = null; rerender(); };
  const channelSelect = $("#upd-channel");
  if (channelSelect) channelSelect.onchange = () => {
    const data = getData();
    if (!data.preferences || typeof data.preferences !== "object") data.preferences = {};
    const next = normalizeUpdateChannel(channelSelect.value);
    data.preferences.updateChannel = next;
    rt.channel = next;
    rt.pendingUpdate = null;
    rt.latestChecked = "";
    save();
    addLog(`Updatekanaal ingesteld op ${updateChannelLabel(next)}`);
    rerender();
    if (autoUpdateAllowed() && rt.status?.can_self_update !== false) {
      autoUpdateOnce({ invoke, rt, onChange: rerender, addLog, channel: next });
    }
  };
  const now = $("#sync-now");
  if (now) now.onclick = () => runSync({ getData, rt, invoke, save, addLog, rerender });
  const checkConflicts = $("#sync-check-conflicts");
  if (checkConflicts) checkConflicts.onclick = async () => {
    rt.conflictBusy = true; rt.error = ""; rerender();
    try {
      const files = await invoke("sync_pull");
      const snapshots = [];
      for (const file of files || []) {
        try { snapshots.push(JSON.parse(file.content)); } catch { /* kapot bestand overslaan */ }
      }
      rt.conflicts = detectConflicts(snapshots);
    } catch (e) {
      rt.error = String(e?.message ?? e);
      rt.conflicts = [];
    }
    rt.conflictBusy = false; rerender();
  };
}

export async function runSync({ getData, rt, invoke, save, addLog, rerender }) {
  if (rt.syncing) return;
  rt.syncing = true; rerender();
  const r = await syncNow({ data: getData(), invoke, save, addLog });
  rt.syncing = false;
  rt.syncMessage = r.ok ? (r.changed ? `samengevoegd met ${r.devices} andere pc('s)` : "alles gelijk") : "";
  rerender();
  return r;
}

/**
 * Bij opstarten: updates gaan volledig vanzelf op de achtergrond (controleren en stil installeren,
 * kort na de start en daarna elke 6 uur). Daarnaast synchroniseren en elke 5 minuten herhalen.
 * Fouten komen alleen in het activiteitenlog; de gebruiker ziet geen melding of knop.
 * De downloadvoortgang wordt vanaf de start gevolgd, ook als de instellingenpagina niet open is.
 */
export async function startupUpdatesAndSync({ getData, rt, invoke, save, addLog, rerender, setBanner, timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), setInterval: (fn, ms) => setInterval(fn, ms) } }) {
  rt.channel = getUpdateChannel(getData());
  await refreshUpdateStatus(rt, invoke);
  listenUpdateProgress(rt);
  rerender();
  // Alleen op een platform waar de app zichzelf echt kan installeren (Windows).
  const canAutoUpdate = autoUpdateAllowed() && rt.status?.can_self_update !== false;
  let retryTimer = null;
  const autoTick = async () => {
    const channel = getUpdateChannel(getData());
    let result;
    try { result = await autoUpdateOnce({ invoke, rt, onChange: rerender, addLog, channel }); }
    catch (e) { result = { state: "error", error: String(e?.message ?? e) }; addLog("Automatische update mislukt: " + result.error); }
    if (result?.state === "available") setBanner?.(`Nieuwe ${result.prerelease ? "testversie" : "versie"} ${result.latest} is beschikbaar. Ga naar Instellingen → Updates en synchronisatie om te installeren.`);
    // Tijdelijke fout: niet 6 uur wachten maar over 15 minuten opnieuw proberen.
    if (result?.state === "error" && canAutoUpdate) {
      if (retryTimer !== null && typeof timers.clearTimeout === "function") timers.clearTimeout(retryTimer);
      retryTimer = timers.setTimeout(autoTick, UPDATE_RETRY_DELAY_MS);
    }
  };
  if (canAutoUpdate) {
    timers.setTimeout(autoTick, UPDATE_START_DELAY_MS);
    timers.setInterval(autoTick, UPDATE_CHECK_INTERVAL_MS);
  }
  const tick = () => { if (ensureSyncPrefs(getData()).enabled && rt.status?.has_token) runSync({ getData, rt, invoke, save, addLog, rerender }); };
  tick();
  timers.setInterval(tick, SYNC_INTERVAL_MS);
}
