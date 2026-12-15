// Instellingen-kaart "Updates en synchronisatie" + automatische start-up flow.
import { ensureSyncPrefs, syncNow, deviceId, SYNC_INTERVAL_MS } from "./sync.js";

export const TOKEN_HELP_URL = "https://github.com/settings/personal-access-tokens/new";
export const TOKENS_MANAGE_URL = "https://github.com/settings/personal-access-tokens";
export const DATA_REPO_NEW_URL = "https://github.com/new?name=the-council-data&visibility=private";

export function createUpdateRuntime() {
  return { status: null, checking: false, message: "", error: "", syncing: false, syncMessage: "" };
}

export function looksLikeGithubToken(t) {
  return /^(github_pat_|ghp_)[A-Za-z0-9_]{20,290}$/.test(String(t || "").trim());
}

export function updatesCard(data, rt, esc) {
  const s = ensureSyncPrefs(data);
  const st = rt.status;
  const when = iso => iso ? new Date(iso).toLocaleString("nl-BE") : "nog nooit";
  return `<div class="panel upd-card">
  <div class="paneltitle"><h3>🔄 Updates en synchronisatie</h3><span class="pill ${st?.has_token ? "conn-ok" : ""}">${st ? `Versie ${esc(st.current)} · ${st.has_token ? "GitHub-sleutel bewaard" : "geen GitHub-sleutel"}` : "…"}</span></div>
  <p>The Council gebruikt één GitHub-sleutel voor zowel <b>automatische ondertekende updates</b> (zonder GitHub-limiet, met Ed25519 + SHA-256 + databaseback-up) als <b>synchronisatie</b> tussen je huis-PC, laptop en gsm via je privé-repo <b>the-council-data</b>.</p>
  <details class="upd-help"><summary>Instellen of bestaande sleutel hergebruiken (±2 minuten)</summary>
    <p><b>Heb je al een sleutel op een andere PC/laptop?</b> Plak gewoon <b>dezelfde</b> <code>github_pat_…</code> sleutel hieronder en klik <b>Bewaren</b>. Heb je die sleutel eerder alleen voor updates gemaakt? Pas hem één keer aan via <a href="${TOKENS_MANAGE_URL}" target="_blank" rel="noopener noreferrer">bestaande tokens op GitHub</a>: selecteer zowel <b>the-council</b> als <b>the-council-data</b> en zet <b>Contents: Read and write</b> (opnieuw plakken is daarna niet nodig).</p>
    <p><b>Eerste keer instellen:</b></p><ol>
    <li>Maak éénmalig de lege privé-repo <b>the-council-data</b>: <a href="${DATA_REPO_NEW_URL}" target="_blank" rel="noopener noreferrer">github.com/new</a> (Private aanvinken, verder niets).</li>
    <li>Maak één sleutel: <a href="${TOKEN_HELP_URL}" target="_blank" rel="noopener noreferrer">nieuwe fine-grained token</a>. Naam: The Council Updates &amp; Sync. Langste vervaldatum. <i>Repository access</i> → <i>Only select repositories</i> → vink <b>the-council</b> én <b>the-council-data</b> aan. <i>Permissions</i> → <b>Contents: Read and write</b>. Genereer en kopieer.</li>
    <li>Plak die sleutel hieronder, klik <b>Bewaren</b> en gebruik dezelfde sleutel op je laptop en gsm.</li>
  </ol><small>De sleutel staat alleen lokaal in Windows Referentiebeheer (of mobiele keystore) en wordt nooit opgeslagen in de database, back-ups of synchronisatie. Elke update wordt vóór installatie geverifieerd met een ingebouwde Ed25519-publieke sleutel.</small></details>
  <div class="conn-row"><input id="upd-token" type="password" autocomplete="off" placeholder="github_pat_…" class="search"><button class="primary" id="upd-save">Bewaren</button><button id="upd-delete" ${st?.has_token ? "" : "disabled"}>Verwijderen</button></div>
  <div class="conn-row"><button id="upd-check" ${!rt.checking ? "" : "disabled"}>${rt.checking ? "Controleren…" : "Nu op updates controleren"}</button><small>${esc(rt.message || "")}</small></div>
  ${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
  <label class="obs-check"><input type="checkbox" id="sync-enabled" ${s.enabled ? "checked" : ""}> Synchroniseer chats, herinneringen, projecten, apps en raad tussen mijn pc's, laptop en gsm (via mijn privé-repo the-council-data)</label>
  <div class="conn-row"><button id="sync-now" ${s.enabled && st?.has_token && !rt.syncing ? "" : "disabled"}>${rt.syncing ? "Synchroniseren…" : "Nu synchroniseren"}</button><small>Dit apparaat: ${esc(deviceId())} · laatste synchronisatie: ${esc(when(s.lastSync))}${rt.syncMessage ? " · " + esc(rt.syncMessage) : ""}</small></div>
  ${s.lastError ? `<div class="conn-result err"><p>Synchronisatie: ${esc(s.lastError)}</p></div>` : ""}
  <small>Bestanden uit de Bibliotheek en AI API-sleutels worden niet gesynchroniseerd; die blijven veilig per apparaat. Samenvoegen verliest nooit eerder toegevoegde Council-leden, chats of projecten.</small>
</div>`;
}

export async function refreshUpdateStatus(rt, invoke) {
  try { rt.status = await invoke("update_status"); } catch (e) { rt.status = { current: "?", has_token: false }; rt.error = String(e?.message ?? e); }
}

export function bindUpdates({ getData, rt, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const save_ = $("#upd-save");
  if (save_) save_.onclick = async () => {
    const input = $("#upd-token");
    const token = input.value.trim();
    input.value = "";
    if (!looksLikeGithubToken(token)) { rt.error = "Dit lijkt geen GitHub-sleutel (begint met github_pat_)."; rerender(); return; }
    try { await invoke("update_save_token", { token }); rt.error = ""; rt.message = "Sleutel bewaard voor updates en synchronisatie."; addLog("GitHub-sleutel voor updates en synchronisatie bewaard"); }
    catch (e) { rt.error = String(e?.message ?? e); }
    await refreshUpdateStatus(rt, invoke); rerender();
  };
  const del = $("#upd-delete");
  if (del) del.onclick = async () => {
    try { await invoke("update_delete_token"); rt.message = "Sleutel verwijderd."; addLog("GitHub-sleutel verwijderd"); } catch (e) { rt.error = String(e?.message ?? e); }
    await refreshUpdateStatus(rt, invoke); rerender();
  };
  const check = $("#upd-check");
  if (check) check.onclick = async () => {
    rt.checking = true; rt.error = ""; rerender();
    try {
      const info = await invoke("update_check");
      rt.message = info.available ? `Nieuwe versie ${info.latest} gevonden; wordt geïnstalleerd…` : `Je hebt de nieuwste versie (${info.current}).`;
      rerender();
      if (info.available) rt.message = await invoke("update_install");
    } catch (e) { rt.error = String(e?.message ?? e); }
    rt.checking = false; rerender();
  };
  const en = $("#sync-enabled");
  if (en) en.onchange = async () => {
    ensureSyncPrefs(getData()).enabled = en.checked; save();
    addLog(en.checked ? "Synchronisatie tussen apparaten aangezet" : "Synchronisatie tussen apparaten uitgezet");
    rerender();
    if (en.checked && rt.status?.has_token) await runSync({ getData, rt, invoke, save, addLog, rerender });
  };
  const now = $("#sync-now");
  if (now) now.onclick = () => runSync({ getData, rt, invoke, save, addLog, rerender });
}

export async function runSync({ getData, rt, invoke, save, addLog, rerender }) {
  if (rt.syncing) return;
  rt.syncing = true; rerender();
  const r = await syncNow({ data: getData(), invoke, save, addLog });
  rt.syncing = false;
  rt.syncMessage = r.ok ? (r.changed ? `samengevoegd met ${r.devices} ander(e) apparaat/apparaten` : "alles gelijk") : "";
  rerender();
  return r;
}

/** Bij opstarten: eerst stil updaten (als er een GitHub-sleutel is), daarna synchroniseren en elke 5 minuten herhalen. */
export async function startupUpdatesAndSync({ getData, rt, invoke, save, addLog, rerender, setBanner }) {
  await refreshUpdateStatus(rt, invoke);
  rerender();
  if (rt.status?.has_token) {
    try {
      const info = await invoke("update_check");
      if (info.available) {
        setBanner(`Nieuwe versie ${info.latest} wordt geïnstalleerd. The Council start zo opnieuw…`);
        addLog(`Automatische update naar ${info.latest} gestart`);
        save();
        const msg = await invoke("update_install");
        setBanner(msg);
        return;
      }
    } catch (e) {
      const error = String(e?.message ?? e);
      addLog("Updatecontrole of installatie mislukt: " + error);
      if (!error.includes("geen stabiele release beschikbaar")) setBanner("Update niet uitgevoerd: " + error);
    }
  }
  const tick = () => { if (ensureSyncPrefs(getData()).enabled && rt.status?.has_token) runSync({ getData, rt, invoke, save, addLog, rerender }); };
  tick();
  setInterval(tick, SYNC_INTERVAL_MS);
}
