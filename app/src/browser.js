import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

let unlistenNavigation = null;
let geometryObserver = null;
let resizeHandler = null;
let boundViewport = null;

export function normalizeBrowserTarget(raw) {
  const value = String(raw ?? "").trim();
  if (!value) throw new Error("Vul een website of zoekopdracht in.");
  if (/^(javascript|data|file|tauri|asset|blob):/i.test(value)) {
    throw new Error("Dit type adres is niet toegestaan in de ingebouwde browser.");
  }
  let candidate = value;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = /\s/.test(candidate) || !candidate.includes(".")
      ? `https://duckduckgo.com/?q=${encodeURIComponent(candidate)}`
      : `https://${candidate}`;
  }
  const parsed = new URL(candidate);
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error("Gebruik een HTTPS-website zonder gebruikersnaam of wachtwoord in de URL.");
  }
  return parsed.href;
}

export function browserView(esc = value => String(value ?? ""), options = {}) {
  return `<section class="browser-workspace">
    <div class="browser-toolbar">
      <div class="browser-nav-actions">
        <button type="button" id="browser-back" title="Vorige pagina" aria-label="Vorige pagina">←</button>
        <button type="button" id="browser-forward" title="Volgende pagina" aria-label="Volgende pagina">→</button>
        <button type="button" id="browser-reload" title="Pagina vernieuwen" aria-label="Pagina vernieuwen">↻</button>
      </div>
      <form id="browser-address-form" class="browser-address-form">
        <span aria-hidden="true">⌕</span>
        <input id="browser-address" type="text" inputmode="url" autocomplete="url" spellcheck="false" placeholder="Zoek op internet of voer een HTTPS-adres in" value="https://duckduckgo.com">
        <button type="submit" class="primary">Ga</button>
      </form>
      <button type="button" id="browser-close" title="Browser verbergen">Verbergen</button>
    </div>
    <div class="browser-security-note"><span class="dot"></span> Afgeschermde browser · HTTPS · geen toegang tot Council-bestanden of AI-sleutels</div>
    <div id="browser-viewport" class="browser-viewport" aria-label="Ingebouwde browser">
      <div class="browser-loading">De ingebouwde browser wordt gestart…</div>
    </div>
    <p class="browser-footnote">De chat kunt deze browser gebruiken om pagina's te lezen, links te openen en formulieren in te vullen. Browsercookies worden lokaal in een apart profiel bewaard. Alleen HTTPS.</p>
    <div id="browser-error" class="browser-error" role="status" aria-live="polite"></div>
  </section>`;
}

async function updateGeometry() {
  const viewport = document.querySelector("#browser-viewport");
  if (!viewport) return;
  const rect = viewport.getBoundingClientRect();
  if (rect.width < 160 || rect.height < 120) return;
  try {
    await invoke("browser_geometry", { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    await invoke("browser_show");
  } catch {
    // De eerste layout kan voorafgaan aan het aanmaken van de child webview.
  }
}

function showError(message) {
  const target = document.querySelector("#browser-error");
  if (target) target.textContent = String(message ?? "");
}

export async function bindBrowser(options = {}) {
  const viewport = document.querySelector("#browser-viewport");
  const address = document.querySelector("#browser-address");
  if (!viewport || !address) return;
  const onClose = typeof options.onClose === "function" ? options.onClose : null;

  const navigate = async raw => {
    try {
      const url = normalizeBrowserTarget(raw);
      address.value = url;
      showError("");
      await invoke("browser_navigate", { url });
      await updateGeometry();
    } catch (error) {
      showError(error);
    }
  };

  const form = document.querySelector("#browser-address-form");
  if (form) form.onsubmit = async event => {
    event.preventDefault();
    await navigate(address.value);
  };
  document.querySelector("#browser-back")?.addEventListener("click", () => invoke("browser_back").catch(showError));
  document.querySelector("#browser-forward")?.addEventListener("click", () => invoke("browser_forward").catch(showError));
  document.querySelector("#browser-reload")?.addEventListener("click", () => invoke("browser_reload").catch(showError));
  document.querySelector("#browser-close")?.addEventListener("click", async () => {
    await invoke("browser_hide").catch(showError);
    if (onClose) onClose();
  });

  if (unlistenNavigation) unlistenNavigation();
  try {
    unlistenNavigation = await listen("browser:navigation", event => {
      if (address && typeof event.payload === "string") address.value = event.payload;
    });
  } catch { /* browser can still be used if event listening is unavailable */ }

  if (geometryObserver) geometryObserver.disconnect();
  geometryObserver = new ResizeObserver(() => updateGeometry());
  geometryObserver.observe(viewport);
  if (resizeHandler) window.removeEventListener("resize", resizeHandler);
  resizeHandler = () => updateGeometry();
  window.addEventListener("resize", resizeHandler);
  window.addEventListener("scroll", resizeHandler, true);

  try {
    const url = normalizeBrowserTarget(address.value || "https://duckduckgo.com");
    address.value = url;
    const rect = viewport.getBoundingClientRect();
    await invoke("browser_create", { url, x: rect.left, y: rect.top, width: Math.max(160, rect.width), height: Math.max(120, rect.height) });
    viewport.innerHTML = "";
    boundViewport = viewport;
    await updateGeometry();
    showError("");
  } catch (error) {
    showError(error);
  }
}

export async function ensureBrowser() {
  const viewport = document.querySelector("#browser-viewport");
  if (!viewport) return false;
  if (boundViewport !== viewport) await bindBrowser();
  await invoke("browser_show").catch(() => {});
  return true;
}

export async function hideBrowser() {
  try { await invoke("browser_hide"); } catch { /* browser may not exist yet */ }
  if (geometryObserver) geometryObserver.disconnect();
  geometryObserver = null;
  if (resizeHandler) {
    window.removeEventListener("resize", resizeHandler);
    window.removeEventListener("scroll", resizeHandler, true);
  }
  resizeHandler = null;
  if (unlistenNavigation) unlistenNavigation();
  unlistenNavigation = null;
  boundViewport = null;
}