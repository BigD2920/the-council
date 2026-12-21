// Sync-status per device (top 5, stap 4).
// Puur (geen IO). Geen netwerk; alleen data-transformatie.

export const SYNC_STATES = {
  SYNCED: "synced",
  PENDING: "pending",
  CONFLICT: "conflict",
  OFFLINE: "offline",
  ERROR: "error",
};

export function normalizeDevice(d) {
  if (!d || typeof d !== "object") return null;
  const id = String(d.id || d.deviceId || "").trim();
  if (!id) return null;
  return {
    id,
    name: d.name ? String(d.name).trim() : id,
    platform: d.platform ? String(d.platform).trim().toLowerCase() : "unknown",
    lastSyncAt: Number.isFinite(d.lastSyncAt) ? d.lastSyncAt : null,
    pendingCount: Number.isFinite(d.pendingCount) ? Math.max(0, d.pendingCount) : 0,
    conflictCount: Number.isFinite(d.conflictCount) ? Math.max(0, d.conflictCount) : 0,
    online: d.online !== false,
    error: d.error ? String(d.error).trim() : null,
  };
}

export function deviceState(d) {
  const dev = normalizeDevice(d);
  if (!dev) return SYNC_STATES.ERROR;
  if (!dev.online) return SYNC_STATES.OFFLINE;
  if (dev.error) return SYNC_STATES.ERROR;
  if (dev.conflictCount > 0) return SYNC_STATES.CONFLICT;
  if (dev.pendingCount > 0) return SYNC_STATES.PENDING;
  return SYNC_STATES.SYNCED;
}

export function overallStatus(devices = []) {
  const list = (Array.isArray(devices) ? devices : []).map(normalizeDevice).filter(Boolean);
  if (list.length === 0) return SYNC_STATES.SYNCED;
  const states = list.map(deviceState);
  if (states.includes(SYNC_STATES.ERROR)) return SYNC_STATES.ERROR;
  if (states.includes(SYNC_STATES.CONFLICT)) return SYNC_STATES.CONFLICT;
  if (states.includes(SYNC_STATES.OFFLINE)) return SYNC_STATES.OFFLINE;
  if (states.includes(SYNC_STATES.PENDING)) return SYNC_STATES.PENDING;
  return SYNC_STATES.SYNCED;
}

export function pendingTotal(devices = []) {
  const list = (Array.isArray(devices) ? devices : []).map(normalizeDevice).filter(Boolean);
  return list.reduce((sum, d) => sum + d.pendingCount, 0);
}

export function staleDevices(devices = [], { now = Date.now(), thresholdMs = 5 * 60 * 1000 } = {}) {
  const list = (Array.isArray(devices) ? devices : []).map(normalizeDevice).filter(Boolean);
  return list.filter((d) => d.lastSyncAt === null || (now - d.lastSyncAt) > thresholdMs);
}

export function syncSummary(devices = []) {
  const list = (Array.isArray(devices) ? devices : []).map(normalizeDevice).filter(Boolean);
  return {
    deviceCount: list.length,
    overall: overallStatus(list),
    pendingTotal: pendingTotal(list),
    conflictTotal: list.reduce((s, d) => s + d.conflictCount, 0),
    staleCount: staleDevices(list).length,
  };
}
