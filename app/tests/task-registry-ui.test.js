import test from "node:test";
import assert from "node:assert/strict";
import {
  collaborationView,
  hasOwnerInputRequest,
  shouldNotifyInput,
  taskNeedsAttention,
} from "../src/collaboration.js";

const escapeHtml = value => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const task = overrides => ({
  id: "task-123",
  agent: "Copilot",
  provider: "GitHub Copilot",
  title: "Verbeter de Council",
  issue_number: 20,
  branch: "ai/copilot/test",
  pull_request_url: null,
  status: "in_progress",
  claimed_paths: ["app/src/main.js"],
  phase: "Implementatie",
  dependencies: [],
  blockers: [],
  next_action: "Tests uitvoeren",
  heartbeat_at: 1_766_000_000,
  created_at: 1_766_000_000,
  updated_at: 1_766_000_000,
  ...overrides,
});

test("owner-input blockers are explicit, notify once on transition, and respect sound settings", () => {
  const previous = task();
  const waiting = task({ status: "blocked", blockers: ["[owner-input] Welke seat moet eerst?"] });
  assert.equal(hasOwnerInputRequest(waiting), true);
  assert.equal(shouldNotifyInput(previous, waiting, true), true);
  assert.equal(shouldNotifyInput(waiting, waiting, true), false);
  assert.equal(shouldNotifyInput(true, waiting, true), false);
  assert.equal(shouldNotifyInput(false, waiting, true), true);
  assert.equal(shouldNotifyInput(previous, waiting, false), false);
  assert.equal(shouldNotifyInput(undefined, waiting, true), true);
  assert.equal(hasOwnerInputRequest(task({ blockers: ["CI is geblokkeerd"] })), false);
});

test("blocked and stale tasks need attention without auto-releasing their claims", () => {
  assert.equal(taskNeedsAttention(task({ status: "blocked" }), 1_766_000_000_000), true);
  assert.equal(taskNeedsAttention(task({ heartbeat_at: 1 }), 1_766_000_000_000), true);
  assert.equal(taskNeedsAttention(task({ heartbeat_at: 1_766_000_000 }), 1_766_000_001_000), false);
  assert.equal(taskNeedsAttention(task({ status: "done", heartbeat_at: 1 }), 1_766_000_000_000), false);
});

test("board escapes untrusted registry data and accepts only Council PR links", () => {
  const malicious = task({
    title: "<img src=x onerror=alert(1)>",
    blockers: ["[owner-input] <script>alert(1)</script>"],
    pull_request_url: "https://evil.example/steal",
  });
  const html = collaborationView(
    { preferences: {} },
    { loaded: true, board: { tasks: [malicious] } },
    escapeHtml,
  );
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /evil\.example/);
  assert.match(html, /Jouw input nodig/);
});

test("board links to valid Council pull requests and marks stale heartbeats", () => {
  const html = collaborationView(
    { preferences: {} },
    { loaded: true, board: { tasks: [task({
      heartbeat_at: 1,
      pull_request_url: "https://github.com/BigD2920/the-council/pull/42",
    })] } },
    escapeHtml,
  );
  assert.match(html, /Heartbeat verlopen/);
  assert.match(html, /https:\/\/github\.com\/BigD2920\/the-council\/pull\/42/);
});
