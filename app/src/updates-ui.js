// Instellingen-kaart "Updates en synchronisatie" + automatische start-up flow.
import { ensureSyncPrefs, syncNow, deviceId, SYNC_INTERVAL_MS } from "./sync.js";

export function createUpdateRuntime() {
  return { status: null, checking: false, message: "", error: "", syncing: false, syncMessage: "" };
}

export function updatesCard(data, rt, esc) {
  const s = ensureSyncPrefs(data);
  const st = rt.status;
  const when = iso => iso ? new Date(iso).toLocaleString("nl-BE") : "nog nooit";
  return `<div class="panel upd-card">
  <div class="paneltitle"><h3>🔄 Updates en synchronisatie</h3><span class="pill ${st?.has_token ? "conn-ok" : ""}">${st ? `Versie ${esc(st.current)} · ${st.has_token ? "GitHub-account gekoppeld" : "niet aangemeld"}` : "…"}</span></div>
  <p>Updates worden openbaar opgehaald en cryptografisch gecontroleerd. Voor synchronisatie meld je één keer aan met de knop hierboven; er is geen persoonlijke toegangstoken (PAT) nodig.</p>
  <div class="conn-row"><button id="upd-check" ${!rt.checking ? "" : "disabled"}>${rt.checking ? "Controleren…" : "Nu op updates controleren"}</button><small>${esc(rt.message || "")}</small></div>
  ${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
  <label class="obs-check"><input type="checkbox" id="sync-enabled" ${s.enabled ? "checked" : ""}> Synchroniseer chats, herinneringen, projecten en raad tussen mijn pc's (via mijn privé-repo the-council-data)</label>
  <div class="conn-row"><button id="sync-now" ${s.enabled && st?.has_token && !rt.syncing ? "" : "disabled"}>${rt.syncing ? "Synchroniseren…" : "Nu synchroniseren"}</button><small>Deze pc: ${esc(deviceId())} · laatste synchronisatie: ${esc(when(s.lastSync))}${rt.syncMessage ? " · " + esc(rt.syncMessage) : ""}</small></div>
  ${s.lastError ? `<div class="conn-result err"><p>Synchronisatie: ${esc(s.lastError)}</p></div>` : ""}
  <small>Bestanden uit de Bibliotheek en API-sleutels worden niet gesynchroniseerd; die blijven per pc. Wat je op één pc verwijdert, kan via de andere pc terugkomen (samenvoegen verliest nooit iets).</small>
</div>`;
}

export async function refreshUpdateStatus(rt, invoke) {
  try { rt.status = await invoke("update_status"); } catch (e) { rt.status = { current: "?", has_token: false }; rt.error = String(e?.message ?? e); }
}

export function bindUpdates({ getData, rt, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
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

/** Bij opstarten: eerst stil updaten (als er een sleutel is), daarna synchroniseren en elke 5 minuten herhalen. */
export async function startupUpdatesAndSync({ getData, rt, invoke, save, addLog, rerender, setBanner }) {
  await refreshUpdateStatus(rt, invoke);
  rerender();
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
  const tick = () => { if (ensureSyncPrefs(getData()).enabled && rt.status?.has_token) runSync({ getData, rt, invoke, save, addLog, rerender }); };
  tick();
  setInterval(tick, SYNC_INTERVAL_MS);
}
