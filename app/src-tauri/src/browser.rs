//! Isolated embedded browser webview for the desktop workspace.
//!
//! The browser child webview deliberately receives no Tauri capability. It can
//! browse HTTPS sites, but cannot invoke Council commands or access local files.

use tauri::{AppHandle, Emitter, Manager};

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
