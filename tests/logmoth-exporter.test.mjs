import test from "node:test";
import assert from "node:assert/strict";
import {
  createLogmothExporter,
  EVENTS_BATCH_PATH,
  validateInstanceUrl,
} from "../app/server/logmoth-exporter.js";

// Offline example: synthetic values only, no real instance or key.
const INSTANCE_URL = "https://council-test.logmoth.sh";
const INGEST_KEY = "test-ingest-key";

function jsonResponse(status, body, headers = {}) {
  return { status, headers, body };
}

test("Logmoth exporter retries a 429 with identical bytes and keeps request_id correlation", async () => {
  const calls = [];
  const sleeps = [];
  const drops = [];
  const responses = [
    jsonResponse(429, { error: "rate_limited" }, { "Retry-After": "1" }),
    jsonResponse(200, { accepted: 2, events: [{ id: "e1" }, { id: "e2" }] }),
  ];
  const exporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async (request) => {
      calls.push(request);
      return responses.shift();
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    onDrop: (drop) => drops.push(drop),
    service: "the-council",
    flushIntervalMs: 60_000,
    now: () => new Date("2026-12-18T12:00:00.000Z"),
  });

  assert.equal(exporter.enabled, true);
  assert.equal(calls.length, 0);

  assert.equal(
    exporter.record({
      request_id: "req-sample-0001",
      level: "info",
      status: 200,
      body: "private body must not leave",
      headers: { Authorization: "Bearer private-header" },
      message: "raw message must not leave",
      email: "person@example.com",
    }),
    true,
  );
  assert.equal(
    exporter.record({
      request_id: "req-sample-0001",
      level: "error",
      error_type: "upstream_timeout",
      body: "second private body",
      token: "private-token",
    }),
    true,
  );
  assert.equal(calls.length, 0, "network I/O stays off the request path");

  await exporter.close();
  await exporter.close();

  assert.equal(drops.length, 0);
  assert.equal(calls.length, 2);

  const first = calls[0];
  const second = calls[1];
  const url = new URL(first.url);
  assert.equal(url.origin, INSTANCE_URL);
  assert.equal(EVENTS_BATCH_PATH, "/v1/ns/app_logs/events:batch");
  assert.equal(url.pathname, "/v1/ns/app_logs/events:batch");
  assert.equal(first.method, "POST");
  assert.equal(first.headers.Authorization, `Bearer ${INGEST_KEY}`);
  assert.equal(first.headers["Content-Type"], "application/x-ndjson");
  assert.equal(first.redirect, "manual");
  assert.equal(first.body, second.body, "retry reuses identical bytes");
  assert.equal(first.headers.Authorization, second.headers.Authorization);

  const lines = first.body.trimEnd().split("\n");
  assert.equal(lines.length, 2);
  const events = lines.map((line) => JSON.parse(line));
  for (const event of events) {
    assert.match(event.ts, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    assert.equal(event.attrs.request_id, "req-sample-0001");
    assert.equal(event.attrs.service, "the-council");
    assert.equal(typeof event.idempotency_key, "string");
    assert.ok(event.idempotency_key.length > 0);
  }
  assert.notEqual(events[0].idempotency_key, events[1].idempotency_key);
  assert.equal(events[0].attrs.status, 200);
  assert.equal(events[1].attrs.error_type, "upstream_timeout");
  assert.ok(sleeps.length >= 1);
  assert.ok(sleeps[0] >= 1000, "Retry-After is honored");

  const allowed = ["service", "request_id", "level", "status", "error_type", "truncated_attributes"];
  for (const event of events) {
    for (const key of Object.keys(event.attrs)) assert.ok(allowed.includes(key), key);
  }
  for (const forbidden of [
    "private body",
    "private-header",
    "raw message",
    "person@example.com",
    "private-token",
  ]) {
    assert.equal(first.body.includes(forbidden), false, forbidden);
  }
});

test("Logmoth exporter stays disabled and sends nothing without valid configuration", async () => {
  for (const env of [
    {},
    { LOGMOTH_INSTANCE_URL: INSTANCE_URL },
    { LOGMOTH_INGEST_KEY: INGEST_KEY },
    { LOGMOTH_INSTANCE_URL: "http://council-test.logmoth.sh", LOGMOTH_INGEST_KEY: INGEST_KEY },
    { LOGMOTH_INSTANCE_URL: "https://user:pass@council-test.logmoth.sh", LOGMOTH_INGEST_KEY: INGEST_KEY },
    { LOGMOTH_INSTANCE_URL: "https://logmoth.com", LOGMOTH_INGEST_KEY: INGEST_KEY },
    { LOGMOTH_INSTANCE_URL: "https://council-test.logmoth.sh/ingest", LOGMOTH_INGEST_KEY: INGEST_KEY },
  ]) {
    let sent = 0;
    const exporter = createLogmothExporter({
      env,
      transport: async () => {
        sent += 1;
        return jsonResponse(200, { accepted: 1, events: [{}] });
      },
      onDrop: () => {},
    });
    assert.equal(exporter.enabled, false);
    assert.equal(exporter.record({ request_id: "req-disabled", level: "info", status: 200 }), false);
    await exporter.close();
    await exporter.flush();
    assert.equal(sent, 0);
  }
  assert.equal(validateInstanceUrl("https://eu-1.logmoth.sh"), "https://eu-1.logmoth.sh");
  assert.equal(validateInstanceUrl("https://evil-logmoth.sh"), null);
  assert.equal(validateInstanceUrl("https://evil.example/?logmoth.sh"), null);
});

test("Logmoth exporter quarantines rejected lines and resends the rest", async () => {
  const calls = [];
  const drops = [];
  const responses = [
    jsonResponse(400, {
      error: "invalid events",
      line_errors: [{ line: 1, error: "attribute service has wrong type" }],
    }),
    jsonResponse(200, { accepted: 1, events: [{ event_id: "e2", duplicate: false }] }),
  ];
  const exporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async (request) => {
      calls.push(request);
      return responses.shift();
    },
    sleep: async () => {
      assert.fail("line rejection must not sleep or retry with backoff");
    },
    onDrop: (drop) => drops.push(drop),
    flushIntervalMs: 60_000,
  });
  exporter.record({ request_id: "req-line-1", level: "info", status: 200 });
  exporter.record({ request_id: "req-line-2", level: "warn", status: 200 });
  await exporter.close();

  assert.equal(calls.length, 2);
  const firstLines = calls[0].body.trimEnd().split("\n");
  const secondLines = calls[1].body.trimEnd().split("\n");
  assert.equal(firstLines.length, 2);
  assert.equal(secondLines.length, 1);
  assert.equal(secondLines[0], firstLines[1], "remaining line is resent unchanged");
  assert.deepEqual(drops, [
    { count: 1, reason: "line_rejected", detail: "invalid events" },
  ]);
});

test("Logmoth exporter reports the server error message on a rejected batch", async () => {
  const drops = [];
  const exporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async () => jsonResponse(401, { error: "invalid bearer key" }),
    onDrop: (drop) => drops.push(drop),
    flushIntervalMs: 60_000,
  });
  exporter.record({ request_id: "req-unauthorized", level: "error", status: 500 });
  await exporter.close();
  assert.deepEqual(drops, [
    { count: 1, reason: "http_401", detail: "invalid bearer key" },
  ]);
});

test("Logmoth exporter rejects redirects and malformed receipts", async () => {
  const drops = [];
  const redirectExporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async () => jsonResponse(302, null, { Location: "https://evil.example/" }),
    onDrop: (drop) => drops.push(drop),
    flushIntervalMs: 60_000,
  });
  redirectExporter.record({ request_id: "req-redirect", level: "warn", status: 302 });
  await redirectExporter.close();
  assert.deepEqual(drops, [{ count: 1, reason: "redirect_rejected" }]);

  const partialDrops = [];
  const partialExporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async () => jsonResponse(200, { accepted: 0, events: [] }),
    onDrop: (drop) => partialDrops.push(drop),
    sleep: async () => {},
    flushIntervalMs: 60_000,
  });
  partialExporter.record({ request_id: "req-partial", level: "info", status: 200 });
  await partialExporter.close();
  assert.deepEqual(partialDrops, [{ count: 1, reason: "invalid_response" }]);
});

test("Logmoth exporter marks truncated attributes and cuts on a UTF-8 boundary", async () => {
  const calls = [];
  const exporter = createLogmothExporter({
    env: { LOGMOTH_INSTANCE_URL: INSTANCE_URL, LOGMOTH_INGEST_KEY: INGEST_KEY },
    transport: async (request) => {
      calls.push(request);
      return jsonResponse(200, { accepted: 1, events: [{ event_id: "e1" }] });
    },
    flushIntervalMs: 60_000,
  });
  exporter.record({ request_id: "ë".repeat(200), level: "info", status: 200 });
  await exporter.close();
  const event = JSON.parse(calls[0].body.trim());
  assert.ok(Buffer.byteLength(event.attrs.request_id, "utf8") <= 256);
  assert.equal(event.attrs.request_id, "ë".repeat(128));
  assert.deepEqual(event.attrs.truncated_attributes, ["request_id"]);
});