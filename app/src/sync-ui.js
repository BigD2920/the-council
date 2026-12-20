// Weergave-helpers voor de synchronisatie-ervaring: apparaatlijst, conflicten en leeftijd.
// Puur, zodat de logica los getest kan worden.

export function normalizeDevices(knownDevices = [], thisDevice = "") {
  const seen = new Set();
  const list = [];
  const add = (device, platform = "", savedAt = "", isThis = false) => {
    const id = String(device || "").trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    list.push({ device: id, platform: String(platform || ""), savedAt: String(savedAt || ""), isThis });
  };
  add(thisDevice, "pc/laptop", "", true);
  for (const item of Array.isArray(knownDevices) ? knownDevices : []) {
    if (!item || typeof item !== "object") continue;
    add(item.device, item.platform, item.savedAt, item.device === thisDevice);
  }
  return list.sort((a, b) => Number(b.isThis) - Number(a.isThis) || String(b.savedAt).localeCompare(String(a.savedAt)));
}

export function deviceAge(savedAt, now = Date.now()) {
  const ms = Date.parse(savedAt || "");
  if (!ms) return "";
  const minutes = Math.round((now - ms) / 60_000);
  if (minutes < 2) return "net actief";
  if (minutes < 90) return `${minutes} min geleden`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} u geleden`;
  return `${Math.round(hours / 24)} dagen geleden`;
}

export function conflictLabel(conflict, data) {
  const kind = { projects: "Project", apps: "App", memory: "Herinnering" }[conflict?.kind] || "Item";
  const list = conflict?.kind === "memory" ? (data?.memory || []) : (data?.[conflict?.kind] || []);
  const item = (Array.isArray(list) ? list : []).find(x => x && x.id === conflict?.id);
  const name = item?.name || item?.title || item?.text || conflict?.id || "?";
  return `${kind}: ${String(name).slice(0, 80)}`;
}

export function platformIcon(platform = "") {
  return /gsm|android|ios|mobiel|phone/i.test(String(platform)) ? "📱" : "💻";
}

export function syncDeviceRows(data, myDevice = "") {
  const s = data?.preferences?.sync || {};
  return normalizeDevices(s.knownDevices, myDevice);
}

export function syncDevicesPanel(esc, data, myDevice = "") {
  const s = data?.preferences?.sync || {};
  const rows = syncDeviceRows(data, myDevice);
  const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
  const pending = s.pendingPush === true;
  const lastSync = s.lastSync || "";
  const lastError = s.lastError || "";
  let summary;
  if (pending) summary = "Er staan wijzigingen klaar om te uploaden — probeert opnieuw zodra er verbinding is.";
  else if (!online) summary = "Geen internetverbinding — wijzigingen worden lokaal bewaard en gesynchroniseerd bij herstel.";
  else if (rows.length >= 2) summary = `${rows.length} apparaten gesynchroniseerd.`;
  else if (rows.length === 1) summary = "1 apparaat actief — koppel een tweede pc, laptop of gsm om automatisch te syncen.";
  else summary = "Nog geen gesynchroniseerde apparaten bekend.";
  const devs = rows.length
    ? rows.map(d => `<li>${platformIcon(d.platform)} <b>${esc(d.device)}</b> <span class="pill">${d.isThis ? "Jij" : esc(d.platform || "pc/laptop")}</span>${d.savedAt ? ` <small>· ${esc(deviceAge(d.savedAt))}</small>` : ""}</li>`).join("")
    : `<li>Nog geen apparaten gekoppeld.</li>`;
  const last = lastSync ? `Laatste sync: ${esc(new Date(lastSync).toLocaleString("nl-BE"))}` : "Nog niet gesynchroniseerd";
  const err = lastError ? ` · Fout: ${esc(lastError)}` : "";
  return `<section class="sync-panel panel"><div class="paneltitle"><h3>Synchronisatie &amp; apparaten</h3><span class="pill">${rows.length} apparaat(en)</span></div><p>${esc(summary)}</p><ul class="sync-devices">${devs}</ul><div class="conn-row"><button class="primary" id="sync-now" type="button">Nu synchroniseren</button><small>${last}${err}</small></div></section>`;
}
