// Actie-logboek met SHA-256-keten (roadmap stap 3).
// Puur (geen IO): voegt per actie een entry toe (actie, token, resultaat, tijd)
// met een hash die aan de vorige entry hangt (zoals docs/ai-report/ledger.json).

import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

function canon(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

export function hashEntry(entry, prevHash = GENESIS_HASH) {
  const payload = JSON.stringify({
    action: canon(entry?.action),
    token: canon(entry?.token),
    result: canon(entry?.result),
    time: entry?.time ?? null,
    prevHash: prevHash || GENESIS_HASH,
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function appendEntry(entries, { action, token = null, result = null, time = Date.now(), meta = null } = {}) {
  const list = Array.isArray(entries) ? [...entries] : [];
  const prevHash = list.length ? list[list.length - 1].hash : GENESIS_HASH;
  const entry = {
    action: action != null ? String(action) : null,
    token: token != null ? String(token) : null,
    result: result != null ? (typeof result === "string" ? result : canon(result)) : null,
    time: Number.isFinite(time) ? time : Date.now(),
    meta: meta && typeof meta === "object" ? { ...meta } : null,
    prevHash,
  };
  entry.hash = hashEntry(entry, prevHash);
  list.push(entry);
  return { ok: true, entries: list, entry };
}

export function verifyChain(entries) {
  const list = Array.isArray(entries) ? entries : [];
  let prev = GENESIS_HASH;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || typeof e !== "object") return { ok: false, index: i, reason: "entry geen object" };
    if (e.prevHash !== prev) return { ok: false, index: i, reason: "prevHash mismatch" };
    const expected = hashEntry(e, prev);
    if (e.hash !== expected) return { ok: false, index: i, reason: "hash mismatch" };
    prev = e.hash;
  }
  return { ok: true, length: list.length };
}

export function lastHash(entries) {
  const list = Array.isArray(entries) ? entries : [];
  if (!list.length) return GENESIS_HASH;
  return list[list.length - 1].hash;
}

export function logSummary(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const byAction = {};
  for (const e of list) {
    const key = e?.action || "onbekend";
    byAction[key] = (byAction[key] || 0) + 1;
  }
  return {
    total: list.length,
    byAction,
    lastHash: lastHash(list),
    firstTime: list.length ? list[0].time : null,
    lastTime: list.length ? list[list.length - 1].time : null,
  };
}

export function formatEntry(entry) {
  if (!entry) return "";
  const time = entry.time ? new Date(entry.time).toISOString() : "";
  return `${time} ${entry.action || "?"} token=${entry.token || "-"} result=${entry.result || "-"}`;
}