mod providers;
mod library;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ollama_list_models, ollama_chat, open_project_window, load_app_state, save_app_state,
            providers::provider_list, providers::provider_save_key, providers::provider_delete_key,
            providers::cloud_list_models, providers::cloud_chat, providers::cli_status, providers::cli_chat,
            library::library_root_path, library::library_list, library::library_import, library::library_read_text,
            library::library_trash, library::library_open_folder, library::claude_task])
        .run(tauri::generate_context!())
        .expect("error while running The Council");
}

use serde::{Deserialize, Serialize};
use std::time::Duration;
use std::fs;
use std::path::PathBuf;
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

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
    let label = format!("project-{project_id}");
    if let Some(window) = app.get_webview_window(&label) {
        window.set_focus().map_err(|e| format!("Projectvenster kon niet focussen: {e}"))?;
        return Ok(());
    }
    let url = format!("index.html?project={project_id}");
    WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(url.into()))
        .title("The Council — Project")
        .inner_size(1180.0, 820.0)
        .min_inner_size(850.0, 620.0)
        .resizable(true)
        .disable_drag_drop_handler()
        .build()
        .map(|_| ())
        .map_err(|e| format!("Projectvenster kon niet worden geopend: {e}"))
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
