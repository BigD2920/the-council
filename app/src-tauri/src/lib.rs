mod providers;
mod library;
mod updater;
mod sync;
mod stt;
mod selfwork;
mod task_registry;
mod secret_store;
mod sitrep;
mod browser;
mod ollama_setup;

#[cfg(desktop)]
const COMPANION_LABEL: &str = "companion";
#[cfg(desktop)]
const PET_LABEL: &str = "pet";

#[cfg(desktop)]
fn focus_main_impl(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        window.set_focus().map_err(|e| format!("Hoofdvenster kon niet focussen: {e}"))?;
    }
    Ok(())
}

#[cfg(mobile)]
fn focus_main_impl(_app: &tauri::AppHandle) -> Result<(), String> {
    Ok(())
}

#[cfg(desktop)]
fn open_companion_impl(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(COMPANION_LABEL) {
        let _ = window.unminimize();
        let _ = window.show();
        window.set_focus().map_err(|e| format!("Companion kon niet focussen: {e}"))?;
        return Ok(());
    }
    // No query string in WebviewUrl::App: on Windows "index.html?mode=companion" is treated as a
    // file name that does not exist, which gave the owner a blank companion window (2026-12-14).
    // The mode is passed with an initialization script instead.
    WebviewWindowBuilder::new(app, COMPANION_LABEL, WebviewUrl::App("index.html".into()))
        .initialization_script("window.__COUNCIL_MODE = 'companion';")
        .title("The Council — Companion")
        .inner_size(430.0, 620.0)
        .min_inner_size(340.0, 420.0)
        .always_on_top(true)
        .resizable(true)
        .disable_drag_drop_handler()
        .build()
        .map(|_| ())
        .map_err(|e| format!("Companion-venster kon niet worden geopend: {e}"))
}

#[cfg(mobile)]
fn open_companion_impl(_app: &tauri::AppHandle) -> Result<(), String> {
    Err("Het zwevende Companion-venster is alleen beschikbaar op desktop.".into())
}

#[cfg(desktop)]
fn toggle_companion_impl(app: &tauri::AppHandle) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window(COMPANION_LABEL) {
        if window.is_visible().unwrap_or(false) {
            window.hide().map_err(|e| format!("Companion kon niet worden verborgen: {e}"))?;
            return Ok(false);
        }
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(true);
    }
    open_companion_impl(app)?;
    Ok(true)
}

#[cfg(mobile)]
fn toggle_companion_impl(_app: &tauri::AppHandle) -> Result<bool, String> {
    Err("Het zwevende Companion-venster is alleen beschikbaar op desktop.".into())
}

// Desktop pet: klein, transparant, altijd bovenop en zonder taakbalk-knop. Het toont de stand
// van de app en laat voorstellen goedkeuren of afwijzen; het roept zelf nooit een model aan.
#[cfg(desktop)]
fn open_pet_impl(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(PET_LABEL) {
        let _ = window.unminimize();
        let _ = window.show();
        return Ok(());
    }
    let mut builder = WebviewWindowBuilder::new(app, PET_LABEL, WebviewUrl::App("index.html".into()))
        .initialization_script("window.__COUNCIL_MODE = 'pet';")
        .title("The Council — Desktop pet")
        .inner_size(220.0, 250.0)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .skip_taskbar(true)
        .always_on_top(true)
        .disable_drag_drop_handler();
    if let Ok(Some(monitor)) = app.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size();
        let width = size.width as f64 / scale;
        let height = size.height as f64 / scale;
        builder = builder.position(width - 250.0, height - 320.0);
    }
    builder.build().map(|_| ()).map_err(|e| format!("Desktop pet kon niet worden geopend: {e}"))
}

#[cfg(mobile)]
fn open_pet_impl(_app: &tauri::AppHandle) -> Result<(), String> {
    Err("De desktop pet is alleen beschikbaar op desktop.".into())
}

#[cfg(desktop)]
fn toggle_pet_impl(app: &tauri::AppHandle) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window(PET_LABEL) {
        if window.is_visible().unwrap_or(false) {
            window.hide().map_err(|e| format!("Desktop pet kon niet worden verborgen: {e}"))?;
            return Ok(false);
        }
        let _ = window.show();
        return Ok(true);
    }
    open_pet_impl(app)?;
    Ok(true)
}

#[cfg(mobile)]
fn toggle_pet_impl(_app: &tauri::AppHandle) -> Result<bool, String> {
    Err("De desktop pet is alleen beschikbaar op desktop.".into())
}

#[tauri::command]
fn open_pet_window(app: tauri::AppHandle) -> Result<(), String> {
    open_pet_impl(&app)
}

#[tauri::command]
fn toggle_pet_window(app: tauri::AppHandle) -> Result<bool, String> {
    toggle_pet_impl(&app)
}

#[tauri::command]
fn open_companion_window(app: tauri::AppHandle) -> Result<(), String> {
    open_companion_impl(&app)
}

#[tauri::command]
fn toggle_companion_window(app: tauri::AppHandle) -> Result<bool, String> {
    toggle_companion_impl(&app)
}

#[tauri::command]
fn set_companion_always_on_top(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    #[cfg(desktop)]
    {
        let window = app.get_webview_window(COMPANION_LABEL)
            .ok_or_else(|| "Companion-venster is niet geopend.".to_string())?;
        window.set_always_on_top(enabled)
            .map_err(|e| format!("Altijd-bovenop kon niet worden gewijzigd: {e}"))?;
        Ok(enabled)
    }
    #[cfg(mobile)]
    {
        let _ = (app, enabled);
        Err("Altijd-bovenop is alleen beschikbaar op desktop.".into())
    }
}

/// Opens an https link in the default browser (links in the app otherwise open inside the webview or not at all).
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    let ok = url.starts_with("https://") && url.len() <= 2000
        && !url.chars().any(|c| c.is_control() || c == '"' || c.is_whitespace());
    if !ok { return Err("Alleen https-links kunnen geopend worden.".into()); }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // rundll32 passes the URL as one argument, without cmd.exe interpreting & or |.
        std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url])
            .creation_flags(0x0800_0000).spawn().map_err(|e| format!("Link openen mislukt: {e}"))?;
    }
    #[cfg(all(not(windows), desktop))]
    {
        std::process::Command::new("xdg-open").arg(&url).spawn().map_err(|e| format!("Link openen mislukt: {e}"))?;
    }
    #[cfg(mobile)]
    {
        let _ = url;
        return Err("Externe browserlinks openen via de mobiele browser of tik lang op de link.".into());
    }
    #[allow(unreachable_code)]
    Ok(())
}

#[tauri::command]
fn focus_main_window(app: tauri::AppHandle) -> Result<(), String> {
    focus_main_impl(&app)
}

// Spraak-sneltoetsen: alleen deze vaste, veilige combinaties zijn toegestaan.
#[cfg(desktop)]
const VOICE_ACCELERATORS: &[&str] = &["Ctrl+Shift+Space", "Ctrl+Alt+V", "Ctrl+Shift+V"];

/// Leest een toegestane sneltoets ("Ctrl+Shift+Space") naar een Shortcut. Onbekende invoer geeft None.
#[cfg(desktop)]
fn parse_voice_accelerator(value: &str) -> Option<tauri_plugin_global_shortcut::Shortcut> {
    use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut};
    let mut mods = Modifiers::empty();
    let mut code = None;
    for part in value.split('+').map(|p| p.trim().to_ascii_lowercase()) {
        match part.as_str() {
            "ctrl" | "control" => mods |= Modifiers::CONTROL,
            "shift" => mods |= Modifiers::SHIFT,
            "alt" => mods |= Modifiers::ALT,
            "space" | "spatie" => code = Some(Code::Space),
            "v" => code = Some(Code::KeyV),
            _ => return None,
        }
    }
    if mods.is_empty() { return None; }
    Some(Shortcut::new(Some(mods), code?))
}

/// Kiest de spraak-sneltoets. Alleen de vaste lijst is toegestaan; de keuze wordt in de app bewaard.
#[tauri::command]
fn set_voice_shortcut(app: tauri::AppHandle, accelerator: String) -> Result<String, String> {
    #[cfg(desktop)]
    {
        use tauri_plugin_global_shortcut::GlobalShortcutExt;
        let next = parse_voice_accelerator(&accelerator)
            .ok_or_else(|| "Onbekende sneltoets. Kies een van: Ctrl+Shift+Space, Ctrl+Alt+V, Ctrl+Shift+V.".to_string())?;
        if !VOICE_ACCELERATORS.contains(&accelerator.as_str()) {
            return Err("Deze sneltoets is niet toegestaan.".into());
        }
        // Oude spraak-sneltoets(en) vrijgeven; welke actief was, weten we niet meer en hoeft ook niet.
        for candidate in VOICE_ACCELERATORS {
            if let Some(shortcut) = parse_voice_accelerator(candidate) {
                let _ = app.global_shortcut().unregister(shortcut);
            }
        }
        app.global_shortcut().register(next).map_err(|error| format!("Sneltoets kon niet worden geregistreerd: {error}"))?;
        Ok(accelerator)
    }
    #[cfg(mobile)]
    {
        let _ = (app, accelerator);
        Err("Sneltoetsen zijn alleen beschikbaar op desktop.".into())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            #[cfg(mobile)]
            {
                secret_store::install_mobile_secret_store();
                if let Ok(dir) = app.path().app_data_dir() {
                    if let Err(error) = secret_store::migrate_legacy_mobile_secrets(&dir) {
                        eprintln!("Mobiele sleutel-migratie vereist aandacht: {error}");
                    }
                }
            }
            #[cfg(desktop)]
            {
                use tauri::{
                    menu::{Menu, MenuItem},
                    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
                };
                if let (Ok(comp_i), Ok(pet_i), Ok(dash_i), Ok(quit_i)) = (
                    MenuItem::with_id(app, "companion", "Companion tonen / verbergen (Ctrl+Alt+C)", true, None::<&str>),
                    MenuItem::with_id(app, "pet", "Desktop pet tonen / verbergen", true, None::<&str>),
                    MenuItem::with_id(app, "dashboard", "Open dashboard", true, None::<&str>),
                    MenuItem::with_id(app, "quit", "Afsluiten", true, None::<&str>),
                ) {
                    if let Ok(menu) = Menu::with_items(app, &[&comp_i, &pet_i, &dash_i, &quit_i]) {
                        let mut builder = TrayIconBuilder::new()
                            .tooltip("The Council")
                            .menu(&menu)
                            .show_menu_on_left_click(false)
                            .on_menu_event(|app, event| match event.id.as_ref() {
                                "companion" => { let _ = toggle_companion_impl(app); }
                                "pet" => { let _ = toggle_pet_impl(app); }
                                "dashboard" => { let _ = focus_main_impl(app); }
                                "quit" => app.exit(0),
                                _ => {}
                            })
                            .on_tray_icon_event(|tray, event| {
                                if let TrayIconEvent::Click {
                                    button: MouseButton::Left,
                                    button_state: MouseButtonState::Up,
                                    ..
                                } = event
                                {
                                    let _ = toggle_companion_impl(tray.app_handle());
                                }
                            });
                        if let Some(icon) = app.default_window_icon() {
                            builder = builder.icon(icon.clone());
                        }
                        let _ = builder.build(app);
                    }
                }

                use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
                let companion_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyC);
                // Spraak-cockpit: vanuit heel Windows opnemen starten/stoppen (PRO_ROADMAP A1).
                let voice_shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
                if app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new()
                        .with_handler(move |app, shortcut, event| {
                            if shortcut == &companion_shortcut {
                                if event.state() == ShortcutState::Pressed {
                                    let _ = toggle_companion_impl(app);
                                }
                            } else if VOICE_ACCELERATORS.iter().filter_map(|a| parse_voice_accelerator(a)).any(|s| s == *shortcut) {
                                // Indrukken start de opname, loslaten stopt ze (push-to-talk).
                                // De frontend luistert naar dit event.
                                use tauri::Emitter;
                                let action = if event.state() == ShortcutState::Pressed { "start" } else { "stop" };
                                let _ = app.emit("voice-shortcut", serde_json::json!({ "action": action }));
                                if action == "start" {
                                    let _ = focus_main_impl(app);
                                }
                            }
                        })
                        .build(),
                ).is_ok() {
                    let _ = app.global_shortcut().register(companion_shortcut);
                    let _ = app.global_shortcut().register(voice_shortcut);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![ollama_list_models, ollama_chat, ollama_pull,
            ollama_setup::ollama_status, ollama_setup::ollama_install, ollama_setup::ollama_start,
            open_project_window,
            open_companion_window, toggle_companion_window, set_companion_always_on_top,
            open_pet_window, toggle_pet_window, set_voice_shortcut,
            stt::stt_status, stt::stt_prepare, stt::stt_transcribe,
            focus_main_window, open_external, sitrep::sitrep_fetch,
            browser::browser_create, browser::browser_navigate, browser::browser_wait_load, browser::browser_snapshot,
            browser::browser_click, browser::browser_type, browser::browser_press, browser::browser_submit,
            browser::browser_back, browser::browser_forward, browser::browser_reload, browser::browser_geometry,
            browser::browser_show, browser::browser_hide, browser::browser_close,
            load_app_state, save_app_state,
            providers::provider_list, providers::provider_save_key, providers::provider_delete_key,
            providers::cloud_list_models, providers::cloud_chat, providers::cli_status, providers::cli_chat,
            providers::ai_tools_status, providers::ai_tool_update,
            library::library_root_path, library::library_list, library::library_import, library::library_read_text,
            library::library_trash, library::library_open_folder, library::claude_task,
            updater::update_status, updater::update_save_token, updater::update_delete_token, updater::update_check, updater::update_install, updater::update_rollback,
            sync::sync_pull, sync::sync_push, sync::sync_knowledge, sync::repo_github_readme, sync::repo_github_commits, sync::repo_github_prs,
            selfwork::self_status, selfwork::self_prepare, selfwork::self_work,
            task_registry::task_registry_pull, task_registry::task_registry_claim, task_registry::task_registry_update])
        .run(tauri::generate_context!())
        .expect("error while running The Council");
}

use serde::{Deserialize, Serialize};
use std::time::Duration;
use std::fs;
use std::path::PathBuf;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use tauri::Manager;
#[cfg(desktop)]
use tauri::{WebviewUrl, WebviewWindowBuilder};

const OLLAMA_BASE: &str = "http://127.0.0.1:11434";

#[derive(Deserialize)]
struct OllamaTagsResponse {
    #[serde(default)]
    models: Vec<OllamaModel>,
}

#[derive(Deserialize)]
struct OllamaModel {
    name: String,
    size: Option<u64>,
    details: Option<OllamaModelDetails>,
}

#[derive(Deserialize)]
struct OllamaModelDetails {
    parameter_size: Option<String>,
}

#[derive(Serialize)]
struct LocalModelInfo {
    name: String,
    size: Option<u64>,
    parameter_size: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Deserialize)]
struct OllamaChatResponse {
    message: OllamaChatMessage,
}

#[derive(Deserialize)]
struct OllamaChatMessage {
    content: String,
}

fn ollama_client(timeout: Duration) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(3))
        .timeout(timeout)
        .build()
        .map_err(|error| format!("Lokale AI-client kon niet starten: {error}"))
}

#[tauri::command]
async fn ollama_list_models() -> Result<Vec<LocalModelInfo>, String> {
    let client = ollama_client(Duration::from_secs(8))?;
    let response = client
        .get(format!("{OLLAMA_BASE}/api/tags"))
        .send()
        .await
        .map_err(|_| "Ollama is niet bereikbaar op 127.0.0.1:11434. Start Ollama en probeer opnieuw.".to_string())?;

    if !response.status().is_success() {
        return Err(format!("Ollama gaf HTTP-status {} terug.", response.status()));
    }

    let payload: OllamaTagsResponse = response
        .json()
        .await
        .map_err(|error| format!("Ollama stuurde een ongeldig modellenoverzicht: {error}"))?;

    Ok(payload.models.into_iter().map(|model| LocalModelInfo {
        name: model.name,
        size: model.size,
        parameter_size: model.details.and_then(|details| details.parameter_size),
    }).collect())
}

/// Downloads a local model through Ollama (owner 2026-12-15: "dit allemaal binnen de app doen",
/// e.g. Japanese/Russian models). Accepts Ollama library tags and hf.co/<org>/<repo>[:quant] GGUF repos.
#[tauri::command]
async fn ollama_pull(model: String) -> Result<String, String> {
    let model = model.trim().to_string();
    if model.is_empty() || model.len() > 160 || model.contains("..") ||
        !model.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:/".contains(c)) {
        return Err("Ongeldige lokale modelnaam.".to_string());
    }
    let client = ollama_client(Duration::from_secs(3 * 3600))?;
    let response = client
        .post(format!("{OLLAMA_BASE}/api/pull"))
        .json(&serde_json::json!({ "model": model, "stream": false }))
        .send()
        .await
        .map_err(|_| "Ollama is niet bereikbaar op 127.0.0.1:11434. Installeer en start Ollama (ollama.com/download).".to_string())?;
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    if !status.is_success() {
        let detail = serde_json::from_str::<serde_json::Value>(&body).ok()
            .and_then(|v| v["error"].as_str().map(str::to_string)).unwrap_or_else(|| format!("HTTP {status}"));
        return Err(format!("Downloaden mislukt: {detail}"));
    }
    Ok(model)
}

#[tauri::command]
async fn ollama_chat(model: String, messages: Vec<ChatMessage>) -> Result<String, String> {
    let model = model.trim();
    if model.is_empty() || model.len() > 128 ||
        !model.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:/".contains(c)) {
        return Err("Ongeldige lokale modelnaam.".to_string());
    }
    if messages.is_empty() || messages.len() > 24 {
        return Err("Een gesprek moet 1 tot 24 berichten bevatten.".to_string());
    }
    let mut total_chars = 0usize;
    for message in &messages {
        if !matches!(message.role.as_str(), "system" | "user" | "assistant") {
            return Err("Ongeldig berichttype in chatgeschiedenis.".to_string());
        }
        let length = message.content.chars().count();
        if length == 0 || length > 12_000 {
            return Err("Een chatbericht is leeg of overschrijdt 12.000 tekens.".to_string());
        }
        total_chars += length;
    }
    if total_chars > 48_000 {
        return Err("De chatgeschiedenis is te groot voor deze lokale aanvraag.".to_string());
    }

    let client = ollama_client(Duration::from_secs(180))?;
    let response = client
        .post(format!("{OLLAMA_BASE}/api/chat"))
        .json(&serde_json::json!({
            "model": model,
            "messages": messages,
            "stream": false
        }))
        .send()
        .await
        .map_err(|_| "De lokale AI-aanvraag is mislukt. Controleer of Ollama actief is en het model geladen kan worden.".to_string())?;

    if !response.status().is_success() {
        let status = response.status();
        let detail = response.text().await.unwrap_or_default();
        return Err(format!("Ollama gaf HTTP-status {status}: {}", detail.chars().take(300).collect::<String>()));
    }

    let payload: OllamaChatResponse = response
        .json()
        .await
        .map_err(|error| format!("Ollama-antwoord kon niet worden gelezen: {error}"))?;
    let answer = payload.message.content.trim().to_string();
    if answer.is_empty() {
        return Err("Het lokale model gaf een leeg antwoord.".to_string());
    }
    Ok(answer)
}

#[tauri::command]
fn open_project_window(app: tauri::AppHandle, project_id: String) -> Result<(), String> {
    if project_id.is_empty() || project_id.len() > 80 ||
        !project_id.chars().all(|c| c.is_ascii_alphanumeric() || "-_".contains(c)) {
        return Err("Ongeldige projectidentificatie.".to_string());
    }
    #[cfg(desktop)]
    {
        let label = format!("project-{project_id}");
        if let Some(window) = app.get_webview_window(&label) {
            window.set_focus().map_err(|e| format!("Projectvenster kon niet focussen: {e}"))?;
            return Ok(());
        }
        // project_id is validated above (ASCII letters, digits, - and _ only), so it is safe in the script.
        let script = format!("window.__COUNCIL_PROJECT = '{project_id}';");
        WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
            .initialization_script(&script)
            .title("The Council — Project")
            .inner_size(1180.0, 820.0)
            .min_inner_size(850.0, 620.0)
            .resizable(true)
            .disable_drag_drop_handler()
            .build()
            .map(|_| ())
            .map_err(|e| format!("Projectvenster kon niet worden geopend: {e}"))
    }
    #[cfg(mobile)]
    {
        let _ = app;
        Err("Aparte projectvensters zijn alleen beschikbaar op desktop; wissel op gsm rechtstreeks van project in de app.".into())
    }
}

#[derive(Serialize)]
struct PersistedState {
    revision: i64,
    state_json: String,
}

fn state_database_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let directory = app.path().app_data_dir()
        .map_err(|error| format!("App-gegevensmap kon niet worden bepaald: {error}"))?;
    fs::create_dir_all(&directory)
        .map_err(|error| format!("App-gegevensmap kon niet worden aangemaakt: {error}"))?;
    Ok(directory.join("the-council.sqlite3"))
}

fn open_state_database(app: &tauri::AppHandle) -> Result<Connection, String> {
    let path = state_database_path(app)?;
    let connection = Connection::open(path)
        .map_err(|error| format!("Lokale database kon niet worden geopend: {error}"))?;
    connection.busy_timeout(Duration::from_secs(5))
        .map_err(|error| format!("Database-timeout kon niet worden ingesteld: {error}"))?;
    connection.execute_batch(
        "PRAGMA journal_mode=WAL;
         PRAGMA synchronous=NORMAL;
         PRAGMA foreign_keys=ON;
         CREATE TABLE IF NOT EXISTS app_state (
             state_id INTEGER PRIMARY KEY CHECK (state_id = 1),
             revision INTEGER NOT NULL,
             payload_json TEXT NOT NULL,
             updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
         );
         PRAGMA user_version=1;"
    ).map_err(|error| format!("Database-schema kon niet worden voorbereid: {error}"))?;
    Ok(connection)
}

/// Consistent copy of the SQLite state (WAL-safe via VACUUM INTO) before risky steps
/// such as an update. Keeps the newest 10 backups. Returns the backup path.
pub(crate) fn backup_state_database(app: &tauri::AppHandle, label: &str) -> Result<String, String> {
    let db = state_database_path(app)?;
    let dir = db.parent().ok_or("Geen gegevensmap.")?.join("backups");
    fs::create_dir_all(&dir).map_err(|error| format!("Back-upmap kon niet worden aangemaakt: {error}"))?;
    let safe: String = label.chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '.' { c } else { '_' }).collect();
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let target = dir.join(format!("the-council-{stamp}-{safe}.sqlite3"));
    let connection = open_state_database(app)?;
    connection.execute("VACUUM INTO ?1", [target.to_string_lossy().to_string()])
        .map_err(|error| format!("Back-up mislukt: {error}"))?;
    let mut backups: Vec<_> = fs::read_dir(&dir).map_err(|e| e.to_string())?
        .filter_map(|e| e.ok()).map(|e| e.path())
        .filter(|p| p.extension().map(|x| x == "sqlite3").unwrap_or(false)).collect();
    backups.sort();
    while backups.len() > 10 { let _ = fs::remove_file(backups.remove(0)); }
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn load_app_state(app: tauri::AppHandle) -> Result<Option<PersistedState>, String> {
    let connection = open_state_database(&app)?;
    connection.query_row(
        "SELECT revision, payload_json FROM app_state WHERE state_id = 1",
        [],
        |row| Ok(PersistedState {
            revision: row.get(0)?,
            state_json: row.get(1)?,
        }),
    ).optional().map_err(|error| format!("Lokale gegevens konden niet worden gelezen: {error}"))
}

#[tauri::command]
fn save_app_state(
    app: tauri::AppHandle,
    expected_revision: i64,
    state_json: String,
) -> Result<i64, String> {
    if state_json.len() > 100 * 1024 * 1024 {
        return Err("De lokale werkruimte is groter dan 100 MB; exporteer oude logs of bestanden.".to_string());
    }
    let parsed: serde_json::Value = serde_json::from_str(&state_json)
        .map_err(|_| "De werkruimte bevat ongeldige JSON en is niet opgeslagen.".to_string())?;
    if !parsed.is_object() {
        return Err("De werkruimte moet een JSON-object zijn.".to_string());
    }

    let mut connection = open_state_database(&app)?;
    save_state_to_connection(&mut connection, expected_revision, &state_json)
}

fn save_state_to_connection(
    connection: &mut Connection,
    expected_revision: i64,
    state_json: &str,
) -> Result<i64, String> {
    let parsed: serde_json::Value = serde_json::from_str(state_json)
        .map_err(|_| "De werkruimte bevat ongeldige JSON en is niet opgeslagen.".to_string())?;
    if !parsed.is_object() {
        return Err("De werkruimte moet een JSON-object zijn.".to_string());
    }
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|error| format!("Database-transactie kon niet starten: {error}"))?;
    let current_revision: i64 = transaction.query_row(
        "SELECT revision FROM app_state WHERE state_id = 1",
        [],
        |row| row.get(0),
    ).optional().map_err(|error| format!("Databaseversie kon niet worden gelezen: {error}"))?.unwrap_or(0);

    if current_revision != expected_revision {
        return Err(format!(
            "WORKSPACE_CONFLICT: lokale versie {} wijkt af van opgeslagen versie {}. Herlaad de werkruimte voordat je verdergaat.",
            expected_revision, current_revision
        ));
    }

    let next_revision = current_revision + 1;
    transaction.execute(
        "INSERT INTO app_state (state_id, revision, payload_json, updated_at)
         VALUES (1, ?1, ?2, CURRENT_TIMESTAMP)
         ON CONFLICT(state_id) DO UPDATE SET
             revision = excluded.revision,
             payload_json = excluded.payload_json,
             updated_at = CURRENT_TIMESTAMP",
        params![next_revision, state_json],
    ).map_err(|error| format!("Werkruimte kon niet worden opgeslagen: {error}"))?;
    transaction.commit().map_err(|error| format!("Database-transactie kon niet worden afgerond: {error}"))?;
    Ok(next_revision)
}


#[cfg(test)]
mod storage_tests {
    use super::*;

    fn test_database() -> Connection {
        let connection = Connection::open_in_memory().expect("in-memory SQLite should open");
        connection.execute_batch(
            "CREATE TABLE app_state (
                state_id INTEGER PRIMARY KEY CHECK (state_id = 1),
                revision INTEGER NOT NULL,
                payload_json TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );"
        ).expect("test schema should initialize");
        connection
    }

    #[test]
    fn first_save_increments_revision_and_persists_payload() {
        let mut connection = test_database();
        let revision = save_state_to_connection(&mut connection, 0, r#"{"projects":[]}"#)
            .expect("first save should succeed");
        assert_eq!(revision, 1);
        let stored: String = connection.query_row(
            "SELECT payload_json FROM app_state WHERE state_id = 1",
            [],
            |row| row.get(0),
        ).expect("saved payload should be readable");
        assert_eq!(stored, r#"{"projects":[]}"#);
    }

    #[test]
    fn stale_revision_is_rejected_without_overwriting_newer_data() {
        let mut connection = test_database();
        save_state_to_connection(&mut connection, 0, r#"{"value":"new"}"#)
            .expect("initial save should succeed");
        let error = save_state_to_connection(&mut connection, 0, r#"{"value":"stale"}"#)
            .expect_err("stale revision must fail");
        assert!(error.contains("WORKSPACE_CONFLICT"));
        let stored: String = connection.query_row(
            "SELECT payload_json FROM app_state WHERE state_id = 1",
            [],
            |row| row.get(0),
        ).expect("latest payload should remain readable");
        assert_eq!(stored, r#"{"value":"new"}"#);
    }

    #[test]
    fn invalid_or_non_object_json_is_rejected() {
        let mut connection = test_database();
        assert!(save_state_to_connection(&mut connection, 0, "not json").is_err());
        assert!(save_state_to_connection(&mut connection, 0, "[]").is_err());
        let count: i64 = connection.query_row("SELECT COUNT(*) FROM app_state", [], |row| row.get(0))
            .expect("table should remain readable");
        assert_eq!(count, 0);
    }
}
