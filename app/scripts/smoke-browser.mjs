#!/usr/bin/env node
// Browser-rooktest (issue #401, basis voor #330):
// Serveert de gebouwde app/dist/ op 127.0.0.1, bootst de Tauri-backend na, opent de app
// in headless Chromium/Chrome, stuurt één chatbericht en faalt bij elke pageerror,
// console.error of #fout-banner.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DIST_DIR = path.resolve(HERE, "..", "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
};

/**
 * Pure mock voor de Tauri-opdrachten die de app bij starten en chatten aanroept.
 * Wordt zowel in node:test gebruikt als als contract voor het browser-init-script.
 */
export function createMockTauriDispatcher() {
  let storedStateJson = null;
  let revision = 0;
  let callbackSeq = 0;

  return {
    getState() {
      return storedStateJson === null ? null : { revision, state_json: storedStateJson };
    },
    async invoke(cmd, args = {}) {
      switch (cmd) {
        case "load_app_state":
          return storedStateJson === null ? null : { revision, state_json: storedStateJson };
        case "save_app_state":
          storedStateJson = String(args?.stateJson ?? "{}");
          revision += 1;
          return revision;
        case "ollama_status":
          return {
            state: "running",
            installed: true,
            running: true,
            can_auto_install: false,
            winget_available: false,
            winget_id: "Ollama.Ollama",
            download_url: "https://ollama.com/download/windows",
            size_note: "ca. 0,7–1 GB download · minstens 4 GB vrije schijfruimte nodig",
          };
        case "ollama_list_models":
          return [{ name: "rooktest-model", parameter_size: "7B", size: 4_200_000_000 }];
        case "ollama_chat":
          return `Rooktest-antwoord van ${args?.model || "lokaal"}.`;
        case "update_status":
          return { current: "0.2.140", has_token: false, auth_kind: "none", can_self_update: false };
        case "update_check":
          return { current: "0.2.140", latest: "0.2.140", available: false, notes: "", channel: "stable", prerelease: false };
        case "provider_status":
        case "cli_status":
        case "library_list":
          return [];
        case "self_status":
          return {
            git: true,
            gh: true,
            gh_authenticated: false,
            repo_write_access: false,
            claude: false,
            gemini: false,
            codex: false,
          };
        case "task_registry_load":
          return { version: 1, tasks: [] };
        case "set_voice_shortcut":
        case "plugin:event|unlisten":
          return null;
        case "plugin:app|version":
          return "0.2.140";
        case "plugin:event|listen":
          callbackSeq += 1;
          return callbackSeq;
        default:
          return null;
      }
    },
  };
}

/** Zoekt een reeds geïnstalleerde Chrome/Chromium; valt anders terug op Playwrights eigen browser. */
export function resolveBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p));
}

function startStaticServer(distDir) {
  const root = path.resolve(distDir);
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent(String(req.url || "/").split("?")[0]);
      const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      let filePath = path.resolve(root, rel);
      if (!filePath.startsWith(root + path.sep) && filePath !== root) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(root, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function installBrowserTauriMock() {
  let storedStateJson = null;
  let revision = 0;
  let callbackSeq = 0;
  const callbacks = new Map();

  window.isTauri = true;
  window.__TAURI_INTERNALS__ = {
    transformCallback(callback, once = false) {
      callbackSeq += 1;
      const id = callbackSeq;
      callbacks.set(id, payload => {
        if (once) callbacks.delete(id);
        return callback?.(payload);
      });
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
    convertFileSrc(filePath) {
      return String(filePath || "");
    },
    async invoke(cmd, args = {}) {
      switch (cmd) {
        case "load_app_state":
          return storedStateJson === null ? null : { revision, state_json: storedStateJson };
        case "save_app_state":
          storedStateJson = String(args?.stateJson ?? "{}");
          revision += 1;
          return revision;
        case "ollama_status":
          return {
            state: "running",
            installed: true,
            running: true,
            can_auto_install: false,
            winget_available: false,
            winget_id: "Ollama.Ollama",
            download_url: "https://ollama.com/download/windows",
            size_note: "ca. 0,7–1 GB download · minstens 4 GB vrije schijfruimte nodig",
          };
        case "ollama_list_models":
          return [{ name: "rooktest-model", parameter_size: "7B", size: 4_200_000_000 }];
        case "ollama_chat":
          return `Rooktest-antwoord van ${args?.model || "lokaal"}.`;
        case "update_status":
          return { current: "0.2.140", has_token: false, auth_kind: "none", can_self_update: false };
        case "update_check":
          return { current: "0.2.140", latest: "0.2.140", available: false, notes: "", channel: "stable", prerelease: false };
        case "provider_status":
        case "cli_status":
        case "library_list":
          return [];
        case "self_status":
          return {
            git: true,
            gh: true,
            gh_authenticated: false,
            repo_write_access: false,
            claude: false,
            gemini: false,
            codex: false,
          };
        case "task_registry_load":
          return { version: 1, tasks: [] };
        case "set_voice_shortcut":
        case "plugin:event|unlisten":
          return null;
        case "plugin:app|version":
          return "0.2.140";
        case "plugin:event|listen":
          callbackSeq += 1;
          return callbackSeq;
        default:
          return null;
      }
    },
  };
}

async function assertNoErrorBanner(page, context) {
  const visible = await page.locator("#fout-banner").count();
  if (visible > 0) {
    const text = (await page.locator("#fout-banner").first().textContent()) || "";
    throw new Error(`Foutbanner zichtbaar bij ${context}: ${text.trim()}`);
  }
}

async function openPage(page, name, parentName = "") {
  let btn = page.locator(`[data-page="${name}"]`).first();
  if ((await btn.count()) === 0 && parentName) {
    await page.locator(`[data-page="${parentName}"]`).first().click();
    btn = page.locator(`[data-page="${name}"]`).first();
  }
  await btn.waitFor({ state: "visible", timeout: 10_000 });
  await btn.click();
  await page.locator("#app h1").waitFor({ state: "visible", timeout: 10_000 });
  const h1Text = ((await page.locator("#app h1").textContent()) || "").trim();
  if (!h1Text) throw new Error(`Lege hoofdkop na openen van pagina '${name}'.`);
  await assertNoErrorBanner(page, name);
}

/** Voert de volledige browser-rooktest uit tegen `distDir`. */
export async function runBrowserSmoke({ distDir = DEFAULT_DIST_DIR } = {}) {
  const indexHtml = path.join(distDir, "index.html");
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`Build ontbreekt (${indexHtml}). Draai eerst: npm run build`);
  }

  const { server, url } = await startStaticServer(distDir);
  const executablePath = resolveBrowserExecutable();
  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", err => pageErrors.push(String(err?.message || err)));
    page.on("console", msg => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.addInitScript(installBrowserTauriMock);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await page.locator("#app h1").waitFor({ state: "visible", timeout: 15_000 });
    await assertNoErrorBanner(page, "opstarten");

    const skipBtn = page.locator("[data-onboarding-skip]").first();
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    // 1. Koppel het nagebootste lokale Ollama-model via Instellingen.
    await openPage(page, "Instellingen");
    await page.locator("#ollama-check").click();
    await page.waitForFunction(
      () => document.querySelector("#ollama-model")?.value === "rooktest-model",
      null,
      { timeout: 10_000 },
    );

    // 2. Schakel chat naar Lokaal model (Ollama), verstuur één chatbericht en controleer zowel gebruikersbericht als antwoord.
    await openPage(page, "Chat");
    const chatMode = page.locator("#chat-mode");
    await chatMode.waitFor({ state: "visible", timeout: 10_000 });
    await chatMode.selectOption("local");
    await page.waitForFunction(
      () => document.querySelector("#chat-mode")?.value === "local",
      null,
      { timeout: 10_000 },
    );
    const input = page.locator("#chat-input");
    await input.waitFor({ state: "visible", timeout: 10_000 });
    await input.fill("Hallo rooktest!");
    await page.locator("#chat-form").evaluate(form => form.requestSubmit());
    await page.waitForFunction(
      () => {
        const text = document.querySelector("#chat-history")?.textContent || "";
        return text.includes("Hallo rooktest!") && text.includes("Rooktest-antwoord van rooktest-model.");
      },
      null,
      { timeout: 10_000 },
    );
    await assertNoErrorBanner(page, "Chat (na bericht)");

    // 3. Controleer de belangrijkste kernpagina's op render- of consolefouten.
    await openPage(page, "Overzicht");
    await openPage(page, "Duo");
    await openPage(page, "Zelf verbeteren", "Raadsleden");
    await openPage(page, "AI-verbindingen", "Raadsleden");
    await openPage(page, "Instellingen");

    if (pageErrors.length || consoleErrors.length) {
      const details = [
        ...pageErrors.map(e => `pageerror: ${e}`),
        ...consoleErrors.map(e => `console.error: ${e}`),
      ].join("\n");
      throw new Error(`Rooktest vond browserfouten:\n${details}`);
    }

    console.log("OK: rooktest geslaagd (0 pageerrors, 0 console.errors, chatbericht + antwoord zichtbaar).");
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runBrowserSmoke().catch(err => {
    console.error(String(err?.stack || err));
    process.exit(1);
  });
}
