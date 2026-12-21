import test from "node:test";
import assert from "node:assert/strict";
import {
  addApp,
  extractHtmlDocument,
  selectAppBuildTeam,
  buildAppWithTeam,
  appsView,
  bindApps,
} from "../src/apps.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("extractHtmlDocument haalt geldig HTML uit codeblokken en ruwe tekst", () => {
  const fenced = "Hier is je app:\n```html\n<!DOCTYPE html><html><body><h1>Hallo</h1></body></html>\n```";
  assert.equal(extractHtmlDocument(fenced), "<!DOCTYPE html><html><body><h1>Hallo</h1></body></html>");

  const raw = "Intro tekst <!doctype html><html><body><p>OK</p></body></html> trailing";
  assert.equal(extractHtmlDocument(raw), "<!doctype html><html><body><p>OK</p></body></html>");

  const frag = "<main><h1>Mini</h1><button>Klik</button></main>";
  assert.match(extractHtmlDocument(frag), /^<!DOCTYPE html>/);
  assert.equal(extractHtmlDocument("Geen code hier, alleen uitleg."), "");
});

test("selectAppBuildTeam kiest 3 verschillende AI's en valt terug op Council-leden of Ollama", () => {
  const data = {
    preferences: {
      councilMembers: [
        { provider: "gemini", model: "gemini-2.5-flash" },
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "mistral", model: "mistral-small-latest" },
      ],
      bench: [],
    },
    devTeam: {
      "dev-architect": [{ kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" }],
      "dev-engineer": [{ kind: "cloud", provider: "mistral", model: "devstral-small-latest" }],
      "dev-qa": [{ kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" }],
    },
  };
  const team = selectAppBuildTeam(data);
  assert.equal(team.architect.model, "gemini-2.5-flash");
  assert.equal(team.builder.model, "devstral-small-latest");
  assert.equal(team.qa.model, "llama-3.3-70b-versatile");

  // Fallback naar lokaal Ollama-model als geen cloud-leden aanwezig zijn.
  const localOnly = { preferences: { councilMembers: [], bench: [], localModel: "mistral:7b" } };
  const localTeam = selectAppBuildTeam(localOnly);
  assert.equal(localTeam.builder.provider, "ollama");
  assert.equal(localTeam.builder.model, "mistral:7b");
});

test("buildAppWithTeam laat 3 AI's samen ontwerpen, bouwen, op bugs checken en versiebeheer bijhouden", async () => {
  const data = {
    preferences: {
      councilMembers: [
        { provider: "gemini", model: "gemini-2.5-flash" },
        { provider: "mistral", model: "devstral-small-latest" },
        { provider: "groq", model: "llama-3.3-70b-versatile" },
      ],
      bench: [],
    },
  };
  const appId = addApp(data, "FocusTimer", "Pomodoro timer met takenlijst");
  const steps = [];
  const calls = [];
  const invoke = async (cmd, args) => {
    if (cmd === "cloud_chat") {
      calls.push({ provider: args.provider, model: args.model });
      const n = calls.length;
      if (n === 1) return "Architectuur: donkere Pomodoro-timer met start/pauze en takenlijst in localStorage.";
      if (n === 2) return "```html\n<!DOCTYPE html><html><body><h1>FocusTimer v1 draft</h1></body></html>\n```";
      if (n === 3) return "1. Voeg een reset-knop toe en escape gebruikersinvoer tegen XSS.";
      if (n === 4) return "```html\n<!DOCTYPE html><html><body><h1>FocusTimer v1 gefixt</h1><button>Reset</button></body></html>\n```";
      // Tweede iteratie (v2) zonder kritieke QA-bugs -> slaat stap 4 over.
      if (n === 5) return "Architectuur v2: voeg geluidsmelding toe.";
      if (n === 6) return "```html\n<!DOCTYPE html><html><body><h1>FocusTimer v2</h1></body></html>\n```";
      return "GEEN KRITIEKE BUGS";
    }
    return "ok";
  };

  const r1 = await buildAppWithTeam({
    data,
    appId,
    instruction: "Bouw een werkende Pomodoro timer",
    invoke,
    onProgress: s => steps.push(s),
  });
  assert.equal(r1.build.version, 1);
  assert.match(r1.build.html, /FocusTimer v1 gefixt/);
  assert.equal(r1.app.status, "Ontwikkeling");
  assert.equal(r1.contributors.length, 3);
  assert.equal(calls.length, 4);
  assert.ok(steps.some(s => s.includes("1/4")) && steps.some(s => s.includes("3/4")) && steps.some(s => s.includes("4/4")));

  // Tweede versie (v2): QA vindt geen bugs, dus bespaart een extra ronde (3 calls in plaats van 4).
  const r2 = await buildAppWithTeam({ data, appId, instruction: "Voeg geluidsmelding toe", invoke });
  assert.equal(r2.build.version, 2);
  assert.equal(r2.app.builds.length, 2, "v1 blijft bewaard in versiegeschiedenis");
  assert.equal(calls.length, 7);

  // appsView toont de sandboxed preview, downloadknop, sjablonen en Zelfwerk-knop.
  const html = appsView(data, esc);
  assert.match(html, /Multi-AI App Studio/);
  assert.match(html, /studio-build/);
  assert.match(html, /data-studio-template="pomodoro"/);
  assert.match(html, /The Council werkt aan zichzelf/);
});

import { APP_STUDIO_TEMPLATES, restoreBuildVersion } from "../src/apps.js";

test("APP_STUDIO_TEMPLATES en restoreBuildVersion herstellen een eerdere versie zonder geschiedenis te verliezen", () => {
  assert.ok(APP_STUDIO_TEMPLATES.length >= 4);
  const data = {
    apps: [{
      id: "demo",
      name: "DemoApp",
      status: "Ontwikkeling",
      builds: [
        { version: 2, at: "15/12/2026", html: "<!DOCTYPE html><html><body>v2</body></html>", prompt: "v2" },
        { version: 1, at: "14/12/2026", html: "<!DOCTYPE html><html><body>v1</body></html>", prompt: "v1" },
      ],
    }],
  };
  const restored = restoreBuildVersion(data, "demo", 1);
  assert.equal(restored.version, 3);
  assert.match(restored.html, /v1/);
  assert.match(restored.prompt, /Hersteld vanaf v1/);
  assert.deepEqual(data.apps[0].builds.map(b => b.version), [3, 2, 1]);
  assert.equal(restoreBuildVersion(data, "demo", 99), null);
});

test("studio-bouwknop belooft nieuwste versie + 1, ook als een oudere versie bekeken wordt (BUF-19)", () => {
  const verSel = { value: "1", onchange: null };
  const prevDoc = globalThis.document;
  globalThis.document = {
    querySelectorAll: () => [],
    querySelector: s => (s === "#studio-version" ? verSel : null),
  };
  try {
    const data = {
      appsCatalogVersion: 2, // al bijgewerkte lijst: geen standaard-apps erbij
      apps: [{
        id: "demo",
        name: "DemoApp",
        status: "Ontwikkeling",
        builds: [
          { version: 3, at: "16/12/2026", html: "<!DOCTYPE html><html><body>v3</body></html>" },
          { version: 2, at: "15/12/2026", html: "<!DOCTYPE html><html><body>v2</body></html>" },
          { version: 1, at: "14/12/2026", html: "<!DOCTYPE html><html><body>v1</body></html>" },
        ],
      }],
    };
    appsView(data, esc);
    bindApps({ getData: () => data, runtime: null, invoke: null, save: () => {}, addLog: () => {}, rerender: () => {}, goToChat: () => {} });
    verSel.onchange();
    const html = appsView(data, esc);
    assert.match(html, /DemoApp v1/);
    assert.match(html, /\(naar v4\)/);
    assert.ok(!html.includes("(naar v2)"), html);
  } finally {
    globalThis.document = prevDoc;
  }
});

