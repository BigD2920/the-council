//! Isolated embedded browser webview for the desktop workspace.
//!
//! The browser child webview deliberately receives no Tauri capability. It can
//! browse HTTPS sites, but cannot invoke Council commands or access local files.
//! The chat can drive it through the commands in this module: read pages, click
//! links/buttons, fill fields and press keys. State-changing actions are gated
//! by the frontend (confirmation) unless the owner enabled autonomous mode.

use tauri::{AppHandle, Emitter, Manager};
use std::time::Duration;

const BROWSER_LABEL: &str = "council-browser";

fn checked_url(raw: &str) -> Result<url::Url, String> {
    let value = raw.trim();
    if value.is_empty() || value.len() > 2048 {
        return Err("Vul een geldige HTTPS-adres in (maximaal 2048 tekens).".into());
    }
    let parsed = url::Url::parse(value)
        .map_err(|_| "Ongeldig webadres. Gebruik een volledig https://-adres.".to_string())?;
    if parsed.scheme() != "https" || parsed.host_str().is_none()
        || !parsed.username().is_empty() || parsed.password().is_some()
    {
        return Err("De ingebouwde browser staat uitsluitend HTTPS-websites zonder URL-wachtwoorden toe.".into());
    }
    Ok(parsed)
}

#[cfg(desktop)]
fn get_browser(app: &AppHandle) -> Result<tauri::Webview, String> {
    app.get_webview(BROWSER_LABEL)
        .ok_or_else(|| "De ingebouwde browser is nog niet geopend.".into())
}

/// Mobiel heeft geen ingebouwde browser: elke opdracht geeft dan een duidelijke fout.
#[cfg(mobile)]
fn get_browser(_app: &AppHandle) -> Result<tauri::Webview, String> {
    Err("Browser niet beschikbaar op dit platform.".into())
}

fn eval_json(webview: &tauri::Webview, js: &str) -> Result<serde_json::Value, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    webview.eval_with_callback(js.to_string(), move |result| {
        let _ = tx.send(result);
    })
    .map_err(|e| format!("Browser-eval mislukt: {e}"))?;
    let raw = rx
        .recv_timeout(Duration::from_secs(20))
        .map_err(|_| "Browser-reactie timed out.".to_string())?;
    serde_json::from_str(&raw).map_err(|e| format!("Browser-antwoord niet parsebaar: {e}"))
}

fn eval_object(webview: &tauri::Webview, js: &str) -> Result<serde_json::Value, String> {
    let value = eval_json(webview, js)?;
    if value.get("ok").and_then(|v| v.as_bool()) == Some(false) {
        return Err(value
            .get("error")
            .and_then(|v| v.as_str())
            .unwrap_or("Onbekende browserfout")
            .to_string());
    }
    Ok(value)
}

fn js_string(value: &str) -> Result<String, String> {
    serde_json::to_string(value).map_err(|e| format!("Kon waarde niet serialiseren: {e}"))
}

fn action_from(value: serde_json::Value, fallback_message: &str) -> serde_json::Value {
    let ok = value.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
    let message = value
        .get("message")
        .and_then(|v| v.as_str())
        .unwrap_or(if ok { fallback_message } else { "Actie mislukt." })
        .to_string();
    serde_json::json!({
        "ok": ok,
        "matched": value.get("matched").and_then(|v| v.as_str()).unwrap_or(""),
        "url": value.get("url").and_then(|v| v.as_str()).unwrap_or(""),
        "title": value.get("title").and_then(|v| v.as_str()).unwrap_or(""),
        "message": message,
    })
}

#[tauri::command]
pub fn browser_create(app: AppHandle, url: String, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    let target = checked_url(&url)?;
    if !x.is_finite() || !y.is_finite() || !width.is_finite() || !height.is_finite()
        || width < 160.0 || height < 120.0
    {
        return Err("Ongeldige browserafmetingen.".into());
    }
    #[cfg(desktop)]
    {
        use tauri::{LogicalPosition, LogicalSize, WebviewUrl};
        if let Some(webview) = app.get_webview(BROWSER_LABEL) {
            webview.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
            webview.set_size(LogicalSize::new(width, height)).map_err(|e| e.to_string())?;
            webview.show().map_err(|e| e.to_string())?;
            return Ok(());
        }
        let parent = app.get_webview("main")
            .ok_or_else(|| "Hoofdvenster niet gevonden.".to_string())?
            .window();
        let data_dir = app.path().app_data_dir()
            .map_err(|e| format!("Browserprofielmap niet beschikbaar: {e}"))?
            .join("browser-profile");
        let browser_app = app.clone();
        let builder = tauri::WebviewBuilder::new(BROWSER_LABEL, WebviewUrl::External(target))
            .data_directory(data_dir)
            .on_navigation(move |next| {
                let allowed = next.scheme() == "https";
                if allowed {
                    let _ = browser_app.emit("browser:navigation", next.to_string());
                }
                allowed
            });
        parent.add_child(
            builder,
            LogicalPosition::new(x, y),
            LogicalSize::new(width, height),
        ).map_err(|e| format!("Ingebouwde browser kon niet worden gestart: {e}"))?;
        Ok(())
    }
    #[cfg(mobile)]
    {
        let _ = (app, target, x, y, width, height);
        Err("De ingebouwde browserweergave is momenteel alleen beschikbaar op desktop.".into())
    }
}

#[tauri::command]
pub fn browser_navigate(app: AppHandle, url: String) -> Result<(), String> {
    let target = checked_url(&url)?;
    #[cfg(desktop)]
    { get_browser(&app)?.navigate(target).map_err(|e| format!("Navigeren mislukt: {e}")) }
    #[cfg(mobile)]
    { let _ = (app, target); Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_wait_load(app: AppHandle, timeout_ms: Option<u64>) -> Result<bool, String> {
    let webview = get_browser(&app)?;
    let timeout = timeout_ms.unwrap_or(20_000).clamp(1_000, 60_000);
    let deadline = std::time::Instant::now() + Duration::from_millis(timeout);
    let js = "(() => ({ready: document.readyState || \"loading\", title: document.title || \"\"}))()";
    while std::time::Instant::now() < deadline {
        if let Ok(value) = eval_json(&webview, js) {
            let ready = value.get("ready").and_then(|v| v.as_str()).unwrap_or("");
            if ready == "complete" {
                return Ok(true);
            }
        }
        std::thread::sleep(Duration::from_millis(250));
    }
    Ok(false)
}

#[tauri::command]
pub fn browser_snapshot(app: AppHandle) -> Result<serde_json::Value, String> {
    let webview = get_browser(&app)?;
    let js = r#"(() => {
      try {
        const clean = value => String(value ?? "").replace(/\s+/g, " ").trim();
        const links = [...document.querySelectorAll("a[href]")].slice(0, 200).map(a => ({
          text: clean(a.innerText || a.getAttribute("aria-label") || a.textContent || "").slice(0, 160),
          href: a.href,
        }));
        return {
          ok: true,
          url: location.href,
          title: clean(document.title),
          text: String(document.body ? document.body.innerText : "").slice(0, 20000),
          links,
        };
      } catch (error) {
        return { ok: false, error: String(error) };
      }
    })()"#;
    eval_object(&webview, js)
}

const CLICK_JS: &str = r#"
(() => {
  try {
    const target = __TARGET__;
    const norm = value => String(value ?? "").replace(/\s+/g, " ").trim();
    const visible = el => norm(el.innerText || el.value || el.textContent || el.getAttribute("aria-label") || el.getAttribute("title") || el.placeholder || "");
    const bySelector = selector => { try { return document.querySelector(selector); } catch { return null; } };
    const looksLikeSelector = value => /^[#.\[]/.test(value) || /[>+~:]/.test(value) || (value.includes("-") && /^[a-zA-Z0-9_-]+$/.test(value) && document.querySelector(value) !== null);
    const byText = value => {
      const want = norm(value).toLowerCase();
      if (!want) return null;
      const elements = [...document.querySelectorAll("a,button,input,textarea,select,summary,[role='button'],[role='link'],label")];
      return elements.find(el => {
        if (el.disabled) return false;
        const text = visible(el).toLowerCase();
        const aria = norm(el.getAttribute("aria-label") || el.getAttribute("title") || el.placeholder || el.name || el.id || "").toLowerCase();
        return text === want || text.includes(want) || aria === want || aria.includes(want);
      }) || null;
    }};
    const element = bySelector(target) || byText(target);
    if (!element) {
      return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Geen element gevonden voor: " + target };
    }
    element.click();
    return { ok: true, matched: (element.tagName + " " + visible(element)).slice(0, 160), url: location.href, title: document.title || "", message: "Geklikt op: " + (visible(element).slice(0, 120) || element.tagName) };
  } catch (error) {
    return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Klik mislukt: " + String(error) };
  }
})()"#;

#[tauri::command]
pub fn browser_click(app: AppHandle, target: String) -> Result<serde_json::Value, String> {
    let webview = get_browser(&app)?;
    let target_js = js_string(&target)?;
    let js = CLICK_JS.replace("__TARGET__", &target_js);
    let value = eval_object(&webview, &js)?;
    Ok(action_from(value, "Klik uitgevoerd."))
}

const TYPE_JS: &str = r#"
(() => {
  try {
    const target = __TARGET__;
    const value = __TEXT__;
    const norm = value => String(value ?? "").replace(/\s+/g, " ").trim();
    const visible = el => norm(el.innerText || el.value || el.textContent || el.getAttribute("aria-label") || el.getAttribute("title") || el.placeholder || "");
    const bySelector = selector => { try { return document.querySelector(selector); } catch { return null; } };
    const fieldSelector = value => {
      if (!/^[#.\[]/.test(value) && !/[>+~:]/.test(value)) return null;
      return bySelector(value);
    };
    const byText = value => {
      const want = norm(value).toLowerCase();
      if (!want) return null;
      const elements = [...document.querySelectorAll("input,textarea,[contenteditable='true'],[role='textbox']")];
      return elements.find(el => {
        const aria = norm(el.getAttribute("aria-label") || el.getAttribute("title") || el.placeholder || el.name || el.id || el.getAttribute("data-placeholder") || "").toLowerCase();
        const label = el.labels ? [...el.labels].map(l => l.innerText || l.textContent || "").join(" ").toLowerCase() : "";
        return aria === want || aria.includes(want) || label === want || label.includes(want);
      }) || null;
    }};
    let element = fieldSelector(target) || byText(target);
    if (!element) {
      return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Geen invulveld gevonden voor: " + target };
    }
    element.focus();
    if (element.isContentEditable) {
      element.textContent = value;
      element.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
    } else {
      const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
      if (setter) setter.call(element, value); else element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return { ok: true, matched: (element.tagName + " " + visible(element)).slice(0, 160), url: location.href, title: document.title || "", message: "Ingevoerd in: " + (visible(element).slice(0, 120) || element.tagName) };
  } catch (error) {
    return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Invoeren mislukt: " + String(error) };
  }
})()"#;

#[tauri::command]
pub fn browser_type(app: AppHandle, target: String, text: String) -> Result<serde_json::Value, String> {
    let webview = get_browser(&app)?;
    let target_js = js_string(&target)?;
    let text_js = js_string(&text)?;
    let js = TYPE_JS.replace("__TARGET__", &target_js).replace("__TEXT__", &text_js);
    let value = eval_object(&webview, &js)?;
    Ok(action_from(value, "Ingevoerd."))
}

const PRESS_JS: &str = r#"
(() => {
  try {
    const key = __KEY__;
    const target = document.activeElement || document.body;
    const common = { bubbles: true, cancelable: true, key, code: key, keyCode: key.length === 1 ? key.charCodeAt(0) : 0, which: key.length === 1 ? key.charCodeAt(0) : 0 };
    target.dispatchEvent(new KeyboardEvent("keydown", common));
    target.dispatchEvent(new KeyboardEvent("keypress", common));
    target.dispatchEvent(new KeyboardEvent("keyup", common));
    if (key === "Enter") {
      const form = target.form;
      if (form && form.requestSubmit) form.requestSubmit(target);
      else if (form) form.submit();
      else if (target.click && (target.tagName === "BUTTON" || target.tagName === "INPUT")) target.click();
    }
    return { ok: true, matched: (target.tagName || "body") + " " + (target.value || ""), url: location.href, title: document.title || "", message: "Toets ingeven: " + key };
  } catch (error) {
    return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Toets indrukken mislukt: " + String(error) };
  }
})()"#;

#[tauri::command]
pub fn browser_press(app: AppHandle, key: String) -> Result<serde_json::Value, String> {
    let webview = get_browser(&app)?;
    let key_js = js_string(&key)?;
    let js = PRESS_JS.replace("__KEY__", &key_js);
    let value = eval_object(&webview, &js)?;
    Ok(action_from(value, "Toets ingevoerd."))
}

#[tauri::command]
pub fn browser_submit(app: AppHandle) -> Result<serde_json::Value, String> {
    let webview = get_browser(&app)?;
    let js = r#"
(() => {
  try {
    const active = document.activeElement;
    const form = active && active.form ? active.form : null;
    if (form && form.requestSubmit) form.requestSubmit(active);
    else if (form) form.submit();
    else if (active && (active.tagName === "BUTTON" || active.tagName === "INPUT")) active.click();
    else {
      const button = [...document.querySelectorAll("button,input[type='submit'],input[type='image']")]
        .find(el => !el.disabled && /^(versturen|submit|stuur|send|opslaan|save|gaan|go)$/i.test((el.innerText || el.value || "").trim()));
      if (button) button.click();
      else if (active) active.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter", code: "Enter", keyCode: 13, which: 13 }));
    }
    return { ok: true, matched: (active ? active.tagName : "form") + " " + (active ? (active.value || active.innerText || "") : ""), url: location.href, title: document.title || "", message: "Formulier verzonden." };
  } catch (error) {
    return { ok: false, matched: "", url: location.href, title: document.title || "", message: "Verzenden mislukt: " + String(error) };
  }
})()"#;
    let value = eval_object(&webview, js)?;
    Ok(action_from(value, "Verzonden."))
}

#[tauri::command]
pub fn browser_back(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    { get_browser(&app)?.eval("window.history.back()").map_err(|e| format!("Terug navigeren mislukt: {e}")) }
    #[cfg(mobile)]
    { let _ = app; Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_forward(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    { get_browser(&app)?.eval("window.history.forward()").map_err(|e| format!("Vooruit navigeren mislukt: {e}")) }
    #[cfg(mobile)]
    { let _ = app; Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_reload(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    { get_browser(&app)?.reload().map_err(|e| format!("Vernieuwen mislukt: {e}")) }
    #[cfg(mobile)]
    { let _ = app; Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_geometry(app: AppHandle, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    if !x.is_finite() || !y.is_finite() || !width.is_finite() || !height.is_finite()
        || width < 1.0 || height < 1.0 { return Err("Ongeldige browserafmetingen.".into()); }
    #[cfg(desktop)]
    {
        use tauri::{LogicalPosition, LogicalSize};
        let webview = get_browser(&app)?;
        webview.set_position(LogicalPosition::new(x, y)).map_err(|e| e.to_string())?;
        webview.set_size(LogicalSize::new(width, height)).map_err(|e| e.to_string())
    }
    #[cfg(mobile)]
    { let _ = (app, x, y, width, height); Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_show(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    { get_browser(&app)?.show().map_err(|e| e.to_string()) }
    #[cfg(mobile)]
    { let _ = app; Err("Browser niet beschikbaar op dit platform.".into()) }
}

#[tauri::command]
pub fn browser_hide(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    {
        if let Some(webview) = app.get_webview(BROWSER_LABEL) {
            webview.hide().map_err(|e| e.to_string())?;
        }
        Ok(())
    }
    #[cfg(mobile)]
    { let _ = app; Ok(()) }
}

#[tauri::command]
pub fn browser_close(app: AppHandle) -> Result<(), String> {
    #[cfg(desktop)]
    {
        if let Some(webview) = app.get_webview(BROWSER_LABEL) {
            webview.close().map_err(|e| e.to_string())?;
        }
        Ok(())
    }
    #[cfg(mobile)]
    { let _ = app; Ok(()) }
}


#[cfg(test)]
mod tests {
    use super::checked_url;

    #[test]
    fn accepts_https_without_embedded_credentials() {
        let url = checked_url("https://example.com/path?q=1").expect("HTTPS URL should pass");
        assert_eq!(url.scheme(), "https");
        assert_eq!(url.host_str(), Some("example.com"));
    }

    #[test]
    fn rejects_http_and_non_web_schemes() {
        for value in ["http://example.com", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,hi"] {
            assert!(checked_url(value).is_err(), "should reject {value}");
        }
    }

    #[test]
    fn rejects_embedded_username_or_password() {
        assert!(checked_url("https://user:secret@example.com").is_err());
    }

    #[test]
    fn rejects_empty_or_oversized_input() {
        assert!(checked_url("").is_err());
        assert!(checked_url(&"a".repeat(2049)).is_err());
    }
}