import test from "node:test";
import assert from "node:assert/strict";
import { activiteitView } from "../src/pages/activiteit.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("activiteitView toont het logboek, de projectnaam en escapet de tekst", () => {
  const html = activiteitView({
    logs: [
      { at: "2026-12-20T10:00:00Z", projectId: "p1", role: "assistant", text: "<img src=x onerror=alert(1)>" },
      { at: "2026-12-20T11:00:00Z", role: "user", text: "hoi" },
    ],
    projects: [{ id: "p1", name: "Mijn project" }],
    activity: ["Gestart"],
  }, esc);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;img"));
  assert.match(html, /2 logregels/);
  assert.match(html, /Mijn project/);
  assert.match(html, /Projectactiviteit \(1\)/);
  assert.match(html, /Gestart/);
});
