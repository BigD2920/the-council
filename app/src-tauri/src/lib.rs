#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![ollama_list_models, ollama_chat, open_project_window])
        .run(tauri::generate_context!())
        .expect("error while running The Council");
}

use serde::{Deserialize, Serialize};
use std::time::Duration;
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
        .build()
        .map(|_| ())
        .map_err(|e| format!("Projectvenster kon niet worden geopend: {e}"))
}
