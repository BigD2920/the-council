// Instellingen-kaart "Updates en synchronisatie" + automatische start-up flow.
import { ensureSyncPrefs, syncNow, deviceId, SYNC_INTERVAL_MS } from "./sync.js";

export const TOKEN_HELP_URL = "https://github.com/settings/personal-access-tokens/new";
export const DATA_REPO_NEW_URL = "https://github.com/new?name=the-council-data&visibility=private";

export function createUpdateRuntime() {
  return { status: null, checking: false, message: "", error: "", syncing: false, syncMessage: "", login: null };
}

/** Eén klik, geen sleutel: GitHub toont een korte code die je op github.com/login/device bevestigt. */
export const DEVICE_LOGIN_URL = "https://github.com/login/device";

/** Tekst voor de startbalk als er een update klaarstaat. De app installeert nooit stil. */
export function availableUpdateNotice(info) {
  return info?.available
    ? `Nieuwe versie ${info.latest} is beschikbaar. Ga naar Instellingen → Updates en synchronisatie en klik daar op Bijwerken.`
    : "";
}

/** Vraagt de eigenaar om bevestiging voordat de app installeert en opnieuw start. */
export function confirmInstall(info, confirmFn) {
  const message = `Nieuwe versie ${info?.latest} installeren? The Council sluit af en start na de installatie opnieuw.`;
  return typeof confirmFn === "function" && confirmFn(message) === true;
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

export function updatesCard(data, rt, esc) {
  const s = ensureSyncPrefs(data);
  const st = rt.status;
  const auth = authSummary(st);
  const login = rt.login;
  const formatTime = value => {
    if (!value) return "Nog geen synchronisatie";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Tijdstip onbekend" : date.toLocaleString("nl-BE", { dateStyle: "medium", timeStyle: "short" });
  };
  const syncActive = auth.ok && s.enabled && !s.lastError;
  const syncLabel = !auth.ok ? "Account niet gekoppeld" : rt.syncing ? "Synchroniseert…" : s.lastError ? "Actie nodig" : syncActive ? "Automatisch actief" : "Sync gepauzeerd";
  const syncTone = !auth.ok || s.lastError ? "off" : rt.syncing || !syncActive ? "wait" : "ok";
  const devices = [];
  if (auth.ok) {
    devices.push({ device: deviceId(), current: true, platform: deviceId().startsWith("mob-") ? "Gsm" : "Computer", savedAt: data.syncSavedAt || s.lastSync || "" });
    for (const device of Array.isArray(s.knownDevices) ? s.knownDevices : []) {
      if (!device?.device || devices.some(item => item.device === device.device)) continue;
      devices.push({ device: device.device, platform: device.platform === "gsm" ? "Gsm" : "Computer", savedAt: device.savedAt || "" });
    }
  }
  const deviceRows = devices.slice(0, 5).map((device, index) =>
    '<li class="upd-device"><span class="upd-device-icon" aria-hidden="true">' + (device.platform === "Gsm" ? "▯" : "▣") + '</span><span class="upd-device-main"><b>' +
    (device.current ? "Dit apparaat" : device.platform + " " + index) + '</b><small>' +
    (device.current ? "Huidige installatie" : "Laatst actief: " + esc(formatTime(device.savedAt))) +
    '</small></span><span class="upd-device-state">' + (device.current ? "Actief" : "") + '</span></li>'
  ).join("");
  const loginBlock = login?.phase === "waiting"
    ? '<div class="upd-login-step" role="status" aria-live="polite"><div class="upd-login-heading"><span class="upd-step">1</span><div><b>Open de beveiligde GitHub-aanmeldpagina</b><small>De pagina opent automatisch. Zo niet, gebruik de link.</small></div></div><a class="upd-login-link" href="' + DEVICE_LOGIN_URL + '" target="_blank" rel="noopener noreferrer">github.com/login/device ↗</a><div class="upd-login-heading"><span class="upd-step">2</span><div><b>Vul deze tijdelijke code in</b><small>De code verloopt automatisch.</small></div></div><div class="upd-code-row"><code class="upd-code">' + esc(login.userCode) + '</code><button id="upd-copy-code" type="button">Code kopiëren</button></div><div class="upd-login-heading"><span class="upd-step">3</span><div><b>Bevestig de toegang</b><small>The Council rondt het koppelen daarna vanzelf af.</small></div></div><button id="upd-cancel-login" type="button">Annuleren</button></div>'
    : login?.phase === "done" ? '<div class="upd-notice ok" role="status">Account gekoppeld. De eerste synchronisatie is gestart.</div>' : "";
  const loginAction = !auth.ok
    ? '<button class="primary" id="upd-login" ' + (login?.phase === "waiting" ? "disabled" : "") + '>' + (auth.label.startsWith("GitHub-aanmelding verlopen") ? "Opnieuw verbinden met GitHub" : "Apparaten verbinden") + '</button>'
    : "";
  const otherDevices = devices.filter(device => !device.current).length;
  const deviceSummary = !auth.ok ? "Koppel dit apparaat met je GitHub-account."
    : otherDevices ? otherDevices + (otherDevices === 1 ? " ander apparaat gekoppeld" : " andere apparaten gekoppeld")
    : "Open The Council op je andere pc om die ook te koppelen.";
  return '<div class="panel upd-card">' +
    '<div class="upd-top"><div><small class="upd-eyebrow">JOUW COUNCIL OP ELK APPARAAT</small><h3>Updates en synchronisatie</h3></div><div class="upd-version"><span>Geïnstalleerd</span><b>Versie ' + esc(st?.current || "laden…") + '</b></div></div>' +
    '<p class="upd-intro">Houd The Council op je pc, laptop of gsm bij elkaar. Na het koppelen worden je gegevens automatisch bijgewerkt.</p>' +
    '<div class="upd-grid">' +
      '<section class="upd-section upd-sync-section" aria-labelledby="upd-sync-title">' +
        '<div class="upd-section-head"><div><small class="upd-eyebrow">APPARATEN</small><h4 id="upd-sync-title">Synchronisatie</h4></div><span class="upd-status ' + syncTone + '"><i aria-hidden="true"></i>' + syncLabel + '</span></div>' +
        '<p>' + (syncActive ? "Je gegevens worden tussen je apparaten bijgewerkt." : auth.ok ? "Je account is gekoppeld. Zet automatische synchronisatie aan om je apparaten gelijk te houden." : "Verbind je account één keer op elke pc. Je thuiscomputer hoeft daarna niet aan te staan.") + '</p>' +
        '<div class="upd-account-actions">' + loginAction + (auth.ok ? '<button class="upd-secondary" id="upd-login" ' + (login?.phase === "waiting" ? "disabled" : "") + '>Opnieuw aanmelden</button>' : "") +
        '<button class="upd-secondary" id="upd-delete" ' + (st?.has_token ? "" : "disabled") + '>Account ontkoppelen</button></div>' +
        loginBlock +
        (auth.ok ? '<label class="upd-toggle"><span><b>Automatisch synchroniseren</b><small>' + (syncActive ? "Actief op dit apparaat" : "Je gegevens blijven lokaal tot je dit inschakelt") + '</small></span><input type="checkbox" id="sync-enabled" ' + (s.enabled ? "checked" : "") + ' ' + (auth.ok ? "" : "disabled") + '><i aria-hidden="true"></i></label>' : '<input type="checkbox" id="sync-enabled" hidden ' + (s.enabled ? "checked" : "") + '>') +
        '<div class="upd-device-summary"><b>' + esc(deviceSummary) + '</b><small>Laatst gesynchroniseerd: ' + esc(formatTime(s.lastSync)) + '</small></div>' +
        (deviceRows ? '<ul class="upd-devices" aria-label="Gekoppelde apparaten">' + deviceRows + '</ul>' : "") +
      '</section>' +
      '<section class="upd-section" aria-labelledby="upd-update-title">' +
        '<div class="upd-section-head"><div><small class="upd-eyebrow">BEVEILIGING</small><h4 id="upd-update-title">App-updates</h4></div><span class="upd-status ' + (rt.checking ? "wait" : "ok") + '"><i aria-hidden="true"></i>' + (rt.checking ? "Controleren…" : "Automatische controle") + '</span></div>' +
        '<p>Nieuwe Windows-versies worden gecontroleerd op een geldige handtekening en checksum. Installeren gebeurt pas na jouw bevestiging.</p>' +
                '<div class="upd-update-actions"><button class="upd-secondary" id="upd-check" ' + (rt.checking ? "disabled" : "") + '>' + (rt.checking ? "Controleren…" : "Controleren op updates") + '</button><small>' + esc(rt.message || "") + '</small></div>' +
      '</section>' +
    '</div>' +
    (rt.error ? '<div class="upd-notice err" role="alert">' + esc(rt.error) + '</div>' : "") +
    (s.lastError ? '<div class="upd-notice err" role="alert">Synchronisatie: ' + esc(s.lastError) + '</div>' : "") +
    (rt.syncMessage ? '<div class="upd-notice ok" role="status">' + esc(rt.syncMessage) + '</div>' : "") +
    '<details class="upd-help"><summary>Geavanceerde opties en privacy</summary><div class="upd-advanced-body">' +
      '<p>Synchronisatie gebruikt je privédatarepo. Chats, projecten, taken en herinneringen worden gedeeld. API-sleutels, lokale modellen en bibliotheekbestanden blijven op dit apparaat.</p>' +
      '<div class="upd-advanced-actions"><button id="sync-now" ' + (s.enabled && st?.has_token && !rt.syncing ? "" : "disabled") + '>' + (rt.syncing ? "Synchroniseren…" : "Nu synchroniseren") + '</button><small>Handmatige synchronisatie voor probleemoplossing</small></div>' +
      '<details><summary>Liever een eigen sleutel gebruiken? (oude methode)</summary><small>Alleen voor geavanceerd gebruik. Gebruik een fine-grained token met toegang tot alleen the-council-data (Contents: Read and write). De sleutel wordt op dit apparaat beveiligd opgeslagen.</small><a class="upd-login-link" href="' + TOKEN_HELP_URL + '" target="_blank" rel="noopener noreferrer">GitHub-sleutel beheren ↗</a><div class="conn-row"><input id="upd-token" type="password" autocomplete="off" placeholder="github_pat_…" class="search"><button id="upd-save">Bewaren</button></div></details>' +
    '</div></details>' +
  '</div>';
}

export async function refreshUpdateStatus(rt, invoke) {
  try { rt.status = await invoke("update_status"); } catch (e) { rt.status = { current: "?", has_token: false, auth_kind: "none" }; rt.error = String(e?.message ?? e); }
}

export function bindUpdates({ getData, rt, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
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
  const check = $("#upd-check");
  if (check) check.onclick = async () => {
    rt.checking = true; rt.error = ""; rerender();
    try {
      const info = await invoke("update_check");
      if (!info.available) {
        rt.message = `Je hebt de nieuwste versie (${info.current}).`;
      } else {
        const confirmFn = typeof globalThis.confirm === "function" ? m => globalThis.confirm(m) : null;
        if (!confirmInstall(info, confirmFn)) {
          rt.message = `Update naar ${info.latest} is niet geïnstalleerd.`;
        } else {
          rt.message = `Nieuwe versie ${info.latest} wordt gedownload en geïnstalleerd…`;
          rerender();
          rt.message = await invoke("update_install");
        }
      }
    } catch (e) { rt.error = String(e?.message ?? e); }
    rt.checking = false; rerender();
  };
  const en = $("#sync-enabled");
  if (en) en.onchange = async () => {
    ensureSyncPrefs(getData()).enabled = en.checked; save();
    addLog(en.checked ? "Synchronisatie tussen pc's aangezet" : "Synchronisatie tussen pc's uitgezet");
    rerender();
    if (en.checked) await runSync({ getData, rt, invoke, save, addLog, rerender });
  };
  const now = $("#sync-now");
  if (now) now.onclick = () => runSync({ getData, rt, invoke, save, addLog, rerender });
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

/** Bij opstarten: eerst stil updaten (geen sleutel nodig), daarna synchroniseren en elke 5 minuten herhalen. */
export async function startupUpdatesAndSync({ getData, rt, invoke, save, addLog, rerender, setBanner }) {
  await refreshUpdateStatus(rt, invoke);
  rerender();
  try {
      const info = await invoke("update_check");
      const notice = availableUpdateNotice(info);
      if (notice) {
        setBanner(notice);
        addLog(`Nieuwe versie ${info.latest} beschikbaar`);
      }
    } catch (e) {
      const error = String(e?.message ?? e);
      addLog("Updatecontrole of installatie mislukt: " + error);
      // Geen banner bij tijdelijke GitHub-limieten of geen verbinding: dat is ruis bij elke start.
      if (!/geen stabiele release beschikbaar|beperkt de openbare|Geen verbinding/.test(error)) setBanner("Update niet uitgevoerd: " + error);
    }
  const tick = () => { if (ensureSyncPrefs(getData()).enabled && rt.status?.has_token) runSync({ getData, rt, invoke, save, addLog, rerender }); };
  tick();
  setInterval(tick, SYNC_INTERVAL_MS);
}
