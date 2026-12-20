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
