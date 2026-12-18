//! Opt-in server-side Logmoth exporter.
//!
//! Reads LOGMOTH_INSTANCE_URL and LOGMOTH_INGEST_KEY at runtime. Stays
//! disabled when either value is missing or the instance URL is not a valid
//! HTTPS origin under logmoth.sh. Only allowlisted attributes are exported.

import { randomUUID } from "node:crypto";

export const EVENTS_BATCH_PATH = "/v1/ns/app_logs/events:batch";
export const DEFAULT_SERVICE = "the-council";

const ALLOWED_LEVELS = new Set(["debug", "info", "warn", "error"]);
const MAX_ATTR_BYTES = 256;
const encoder = new TextEncoder();

export function validateInstanceUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (host !== "logmoth.sh" && !host.endsWith(".logmoth.sh")) return null;
  if (url.pathname !== "/" || url.search || url.hash) return null;
  return url.origin;
}

function readConfig(env) {
  const rawUrl = env?.LOGMOTH_INSTANCE_URL;
  const rawKey = env?.LOGMOTH_INGEST_KEY;
  if (typeof rawUrl !== "string" || !rawUrl.trim() || typeof rawKey !== "string" || !rawKey.trim()) {
    return { enabled: false, reason: "missing_config" };
  }
  const origin = validateInstanceUrl(rawUrl);
  if (!origin) return { enabled: false, reason: "invalid_instance_url" };
  const key = rawKey.trim();
  if (!/^[\x21-\x7e]{1,512}$/.test(key)) return { enabled: false, reason: "invalid_ingest_key" };
  return { enabled: true, origin, key };
}

function truncateUtf8(value) {
  if (encoder.encode(value).length <= MAX_ATTR_BYTES) return { value, truncated: false };
  let out = "";
  let bytes = 0;
  for (const ch of value) {
    const size = encoder.encode(ch).length;
    if (bytes + size > MAX_ATTR_BYTES) break;
    out += ch;
    bytes += size;
  }
  return { value: out, truncated: true };
}

function cleanString(value) {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

function buildAttrs(input, defaultService) {
  const attrs = {};
  const truncated = [];
  function setStringAttr(name, raw) {
    const result = truncateUtf8(raw);
    attrs[name] = result.value;
    if (result.truncated) truncated.push(name);
  }
  const service = cleanString(typeof input.service === "string" ? input.service : defaultService);
  if (service) setStringAttr("service", service);
  const requestId = cleanString(typeof input.request_id === "string" ? input.request_id : "");
  if (requestId) setStringAttr("request_id", requestId);
  const level = cleanString(typeof input.level === "string" ? input.level : "info").toLowerCase();
  attrs.level = ALLOWED_LEVELS.has(level) ? level : "info";
  if (Number.isInteger(input.status) && input.status >= 100 && input.status <= 599) {
    attrs.status = input.status;
  }
  if (typeof input.error_type === "string") {
    const errorType = cleanString(input.error_type).toLowerCase().replace(/[^a-z0-9_.-]/g, "_");
    if (errorType) setStringAttr("error_type", errorType);
  }
  // API contract: never truncate silently; mark which attributes were shortened.
  if (truncated.length > 0) attrs.truncated_attributes = truncated;
  return attrs;
}

function toRfc3339(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toISOString();
}

function encodeBatch(events) {
  return events.map((event) => JSON.stringify(event)).join("\n") + "\n";
}

function getHeader(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === "function") return headers.get(name);
  if (typeof headers === "object") {
    const lower = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === lower) return Array.isArray(value) ? value[0] : value;
    }
  }
  return null;
}

async function readReceipt(response) {
  if (response && typeof response.json === "function") {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  return response?.body ?? null;
}

async function hasValidReceipt(response, expected) {
  const receipt = await readReceipt(response);
  return Boolean(
    receipt &&
      typeof receipt === "object" &&
      Number.isInteger(receipt.accepted) &&
      receipt.accepted === expected &&
      Array.isArray(receipt.events) &&
      receipt.events.length === expected,
  );
}

function parseRetryAfter(value) {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw) * 1000;
  const at = Date.parse(raw);
  if (Number.isNaN(at)) return null;
  return Math.max(0, at - Date.now());
}

function isRedirect(status) {
  return Number.isInteger(status) && status >= 300 && status <= 399;
}

function isTransient(status) {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

const MAX_ERROR_DETAIL_CHARS = 200;

function errorDetail(body) {
  if (!body) return null;
  let text = null;
  if (typeof body === "string") text = body;
  else if (typeof body === "object" && typeof body.error === "string") text = body.error;
  if (!text) return null;
  const clean = cleanString(text);
  if (!clean) return null;
  return clean.length > MAX_ERROR_DETAIL_CHARS ? `${clean.slice(0, MAX_ERROR_DETAIL_CHARS)}...` : clean;
}

// Returns { rejectedLines: Set<number>, detail } from a 400/409 body with line_errors.
// line_errors numbers nonempty batch lines from 1 in order sent; our batches have no
// blank lines, so line N maps to index N - 1.
function readLineErrors(body, batchLength) {
  const lineErrors = body && typeof body === "object" && Array.isArray(body.line_errors)
    ? body.line_errors
    : null;
  if (!lineErrors || lineErrors.length === 0) return null;
  const rejectedLines = new Set();
  let detail = errorDetail(body);
  for (const entry of lineErrors) {
    if (!entry || !Number.isInteger(entry.line)) continue;
    const index = entry.line - 1;
    if (index < 0 || index >= batchLength) continue;
    rejectedLines.add(index);
    if (!detail && typeof entry.error === "string") detail = errorDetail({ error: entry.error });
  }
  if (rejectedLines.size === 0) return null;
  return { rejectedLines, detail };
}

async function defaultTransport({ url, method, headers, body, redirect, timeoutMs }) {
  const response = await fetch(url, {
    method,
    headers,
    body,
    redirect,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  return { status: response.status, headers: response.headers, body: parsed };
}

export function createLogmothExporter({
  env = process.env,
  transport = defaultTransport,
  service = DEFAULT_SERVICE,
  maxQueue = 256,
  batchSize = 50,
  flushIntervalMs = 2000,
  timeoutMs = 5000,
  maxRetries = 3,
  baseBackoffMs = 250,
  maxBackoffMs = 8000,
  now = () => new Date(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  onDrop = ({ count, reason, detail }) => {
    console.warn(`[logmoth] dropped ${count} event(s): ${reason}${detail ? ` (${detail})` : ""}`);
  },
} = {}) {
  const config = readConfig(env);
  const queue = [];
  let closed = false;
  let timer = null;
  let activeFlush = null;

  function reportDrop(count, reason, detail) {
    try {
      onDrop(detail ? { count, reason, detail } : { count, reason });
    } catch {
      // Never let a drop reporter break the caller path.
    }
  }

  function scheduleTimer() {
    if (!config.enabled || closed || timer) return;
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, flushIntervalMs);
    if (typeof timer.unref === "function") timer.unref();
  }

  function nextDelay(attempt, retryAfterMs) {
    const backoff = Math.min(maxBackoffMs, baseBackoffMs * 2 ** attempt);
    const delay = retryAfterMs != null ? Math.max(backoff, retryAfterMs) : backoff;
    return Math.min(maxBackoffMs, Math.max(0, delay));
  }

  async function sendBatch(batch) {
    const body = encodeBatch(batch);
    const url = `${config.origin}${EVENTS_BATCH_PATH}`;
    let attempt = 0;
    while (true) {
      let response;
      try {
        response = await transport({
          url,
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.key}`,
            "Content-Type": "application/x-ndjson",
          },
          body,
          redirect: "manual",
          timeoutMs,
        });
      } catch {
        if (attempt >= maxRetries) {
          reportDrop(batch.length, "network_error");
          return;
        }
        await sleep(nextDelay(attempt, null));
        attempt += 1;
        continue;
      }

      const status = response?.status;
      if (status === 200) {
        if (await hasValidReceipt(response, batch.length)) return;
        if (attempt >= maxRetries) {
          reportDrop(batch.length, "invalid_response");
          return;
        }
        await sleep(nextDelay(attempt, null));
        attempt += 1;
        continue;
      }
      if (isRedirect(status)) {
        reportDrop(batch.length, "redirect_rejected");
        return;
      }
      if (status === 400 || status === 409) {
        const parsed = readLineErrors(response?.body ?? null, batch.length);
        if (parsed) {
          const rejected = [];
          const remaining = [];
          batch.forEach((event, index) => {
            if (parsed.rejectedLines.has(index)) rejected.push(event);
            else remaining.push(event);
          });
          reportDrop(rejected.length, "line_rejected", parsed.detail);
          if (remaining.length > 0) await sendBatch(remaining);
          return;
        }
      }
      if (!Number.isInteger(status) || !isTransient(status)) {
        reportDrop(
          batch.length,
          `http_${Number.isInteger(status) ? status : "error"}`,
          errorDetail(response?.body ?? null),
        );
        return;
      }
      if (attempt >= maxRetries) {
        reportDrop(batch.length, `http_${status}`);
        return;
      }
      const retryAfterMs = status === 429 ? parseRetryAfter(getHeader(response.headers, "retry-after")) : null;
      await sleep(nextDelay(attempt, retryAfterMs));
      attempt += 1;
    }
  }

  async function flush() {
    if (!config.enabled) return;
    if (activeFlush) return activeFlush;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    activeFlush = (async () => {
      while (queue.length > 0) {
        await sendBatch(queue.splice(0, batchSize));
      }
    })().finally(() => {
      activeFlush = null;
      if (queue.length > 0 && !closed) scheduleTimer();
    });
    return activeFlush;
  }

  function record(input = {}) {
    if (!config.enabled || closed) return false;
    const attrs = buildAttrs(input, service);
    if (!attrs.request_id) {
      reportDrop(1, "missing_request_id");
      return false;
    }
    if (queue.length >= maxQueue) {
      reportDrop(1, "queue_full");
      return false;
    }
    queue.push({
      ts: toRfc3339(now()),
      idempotency_key: randomUUID(),
      attrs,
    });
    if (queue.length >= batchSize) void flush();
    else scheduleTimer();
    return true;
  }

  async function close() {
    closed = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!config.enabled) return;
    await flush();
  }

  return {
    get enabled() {
      return config.enabled;
    },
    get disabledReason() {
      return config.enabled ? null : config.reason;
    },
    record,
    flush,
    close,
  };
}