import test from "node:test";
import assert from "node:assert/strict";
import { ensureApps, openAppProject, addApp, autoFillDevTeam, devTeamFor, DEV_ROLES, appInstructions } from "../src/apps.js";

test("standaard-apps, vertrouwelijke werk-app, veilige links", () => {
  const data = {};
  const apps = ensureApps(data);
  assert.ok(apps.some(a => a.id === "studybuddy" && a.url.startsWith("https://")));
  const tp = apps.find(a => a.id === "teampulse");
  assert.equal(tp.confidential, true);
  assert.match(appInstructions(tp), /VERTROUWELIJK/);
  data.apps.push({ id: "x", name: "X", url: "javascript:alert(1)" });
  assert.equal(ensureApps(data).find(a => a.id === "x").url, "");
  assert.equal(DEV_ROLES.length, 8);
});

test("werk eraan: eigen project per app, één keer, dev-rol gekozen", () => {
  const data = { projects: [{ id: "council-core", name: "The Council" }], activeProjectId: "council-core" };
  const p = openAppProject(data, "studybuddy");
  assert.equal(data.activeProjectId, p.id);
  openAppProject(data, "studybuddy");
  assert.equal(data.projects.filter(x => x.id === p.id).length, 1);
  assert.equal(data.preferences.chatTeam, "dev-product");
  const id = addApp(data, "Mijn Fitness App", "Trainingen bijhouden");
  assert.equal(id, "mijn-fitness-app");
  assert.equal(addApp(data, "Mijn Fitness App", ""), "mijn-fitness-app-2");
  assert.match(addApp(data, "  ", ""), /naam/);
});

test("ontwikkelteam vullen: 3 per rol, verschillende families", () => {
  const data = { preferences: { councilMembers: [], bench: [] } };
  const runtime = { providers: [{ id: "groq", has_key: true }, { id: "openrouter", has_key: true }], models: { groq: ["llama-3.3-70b-versatile", "qwen/qwen3-32b", "moonshotai/kimi-k2-instruct", "openai/gpt-oss-120b"], openrouter: ["deepseek/deepseek-r1:free", "mistralai/mistral-small-3.2-24b-instruct:free"] } };
  const s = autoFillDevTeam(data, runtime);
  for (const r of DEV_ROLES) assert.equal(s[r.id], 3, r.id);
  const code = data.devTeam["dev-engineer"];
  assert.equal(new Set(code.map(m => m.model.split("/")[0])).size, 3);
  assert.equal(devTeamFor(data, "dev-qa").members.length, 3);
  assert.equal(devTeamFor(data, "code"), null);
});

test("bestaande installatie: ontbrekende apps erbij, lege repo/map aangevuld, eigen keuzes blijven", () => {
  const data = { apps: [
    { id: "teampulse", name: "TeamPulse", status: "Gepauzeerd", url: "", repo: "" },
    { id: "eigen", name: "Eigen app", url: "https://example.org/x", repo: "https://github.com/voorbeeld/eigen" },
  ] };
  const apps = ensureApps(data);
  const tp = apps.find(a => a.id === "teampulse");
  assert.equal(tp.status, "Gepauzeerd");
  assert.match(tp.repo, /^https:\/\/github\.com\//);
  assert.equal(tp.folder, "apps/teampulse");
  for (const id of ["studybuddy", "sneakpeak", "projectplanner", "jobhunter"]) assert.ok(apps.some(a => a.id === id), id);
  assert.equal(apps.find(a => a.id === "eigen").folder, "");
  // Eenmalig: een app die de eigenaar daarna verwijdert, komt niet terug.
  data.apps = data.apps.filter(a => a.id !== "jobhunter");
  assert.ok(!ensureApps(data).some(a => a.id === "jobhunter"));
  data.apps.push({ id: "slecht", name: "Slecht", folder: "../geheim" });
  assert.equal(ensureApps(data).find(a => a.id === "slecht").folder, "");
});

test("app-project krijgt repo en map mee voor de context van de raad", () => {
  const data = { projects: [{ id: "app-sneakpeak", name: "App: SneakPeak" }] };
  ensureApps(data).find(a => a.id === "sneakpeak").projectId = "app-sneakpeak";
  const old = openAppProject(data, "sneakpeak");
  assert.equal(old.repoFolder, "apps/sneakpeak");
  assert.match(old.repo, /^[^/]+\/[^/]+$/);
  const p = openAppProject(data, "projectplanner");
  assert.equal(p.repoFolder, "apps/webshop-projectplanner");
  assert.match(appInstructions(ensureApps(data).find(a => a.id === "projectplanner")), /AGENTS\.md/);
});
