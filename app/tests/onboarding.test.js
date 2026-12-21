import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowOnboarding, completeOnboarding, onboardingView, ONBOARDING_STEPS } from "../src/onboarding.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("onboarding verschijnt alleen bij een verse start", () => {
  assert.equal(shouldShowOnboarding({}), true);
  assert.equal(shouldShowOnboarding({ preferences: {} }), true);
  assert.equal(shouldShowOnboarding({ preferences: { onboardingDone: true } }), false);
  assert.equal(shouldShowOnboarding({ preferences: { onboardingDone: "ja" } }), true, "alleen de echte vlag telt");
});

test("voltooien zet de vlag en verbergt de onboarding", () => {
  const data = { preferences: { theme: "nord" } };
  completeOnboarding(data);
  assert.equal(data.preferences.onboardingDone, true);
  assert.equal(data.preferences.theme, "nord", "bestaande voorkeuren blijven staan");
  assert.equal(onboardingView(data, esc), "");
});

test("de onboarding toont de stappen met de juiste knoppen", () => {
  const html = onboardingView({ preferences: {} }, esc);
  assert.match(html, /role="dialog"/);
  for (const step of ONBOARDING_STEPS) assert.ok(html.includes(step.title), step.title);
  assert.match(html, /data-onboarding-go="AI-verbindingen"/);
  assert.match(html, /data-onboarding-go="Chat"/);
  assert.match(html, /data-onboarding-finish/);
  assert.match(html, /data-onboarding-skip/);
});

test("de onboarding dekt modellen, API-sleutels en de privé-datarepo", () => {
  const ids = ONBOARDING_STEPS.map(s => s.id);
  assert.deepEqual(ids, ["verbind", "modellen", "data", "vraag", "klaar"]);
  const actions = ONBOARDING_STEPS.map(s => s.action).filter(Boolean);
  assert.deepEqual(actions, ["AI-verbindingen", "Council-leden", "Instellingen", "Chat"]);
  const html = onboardingView({ preferences: {} }, esc);
  assert.match(html, /API-sleutel/);
  assert.match(html, /Kies je modellen/);
  assert.match(html, /privé-datarepo/);
  assert.match(html, /the-council-data/);
  assert.match(html, /data-onboarding-go="Council-leden"/);
  assert.match(html, /data-onboarding-go="Instellingen"/);
  assert.equal((html.match(/data-onboarding-finish/g) || []).length, 1, "alleen de laatste stap rondt af");
  assert.equal((html.match(/<article class="onboarding-step">/g) || []).length, ONBOARDING_STEPS.length);
});
