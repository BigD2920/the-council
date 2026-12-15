//! AI connections for The Council (step 1).
//!
//! Two kinds of connection:
//! * Cloud providers with a free tier and an OpenAI-compatible endpoint
//!   (Groq, Google Gemini via AI Studio, OpenRouter `:free` models).
//!   API keys are stored in the operating system credential store
//!   (Windows Credential Manager) through the `keyring` crate. They never
//!   enter SQLite, the WebView state, logs or backups.
//! * Programs on the user's PC that are already signed in with the user's own
//!   account: Claude Code (`claude -p`) and Gemini CLI (`gemini`). The prompt
//!   is sent over stdin, never as a command-line argument.

use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const KEYRING_SERVICE: &str = "the-council";
const MAX_MESSAGES: usize = 24;
const MAX_MESSAGE_CHARS: usize = 12_000;
const MAX_TOTAL_CHARS: usize = 48_000;
const MAX_IMAGE_DATA_URL_BYTES: usize = 4 * 1024 * 1024;
const MAX_IMAGES_PER_REQUEST: usize = 2;
const CLI_TIMEOUT: Duration = Duration::from_secs(240);

pub struct CloudProvider {
    pub id: &'static str,
    pub label: &'static str,
    pub base_url: &'static str,
    /// Only models whose id ends with this suffix may be used (keeps OpenRouter free).
    pub required_model_suffix: Option<&'static str>,
    /// Model list URL when it is not `<base_url>/models` (GitHub Models catalog).
    pub models_url: Option<&'static str>,
}

pub const CLOUD_PROVIDERS: &[CloudProvider] = &[
    CloudProvider { id: "groq", label: "Groq", base_url: "https://api.groq.com/openai/v1", required_model_suffix: None, models_url: None },
    CloudProvider { id: "gemini", label: "Google Gemini (AI Studio)", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", required_model_suffix: None, models_url: None },
    CloudProvider { id: "openrouter", label: "OpenRouter (alleen gratis modellen)", base_url: "https://openrouter.ai/api/v1", required_model_suffix: Some(":free"), models_url: None },
    // Added 2026-12-14 for member recruitment (owner: "alle mogelijke gratis modellen").
    CloudProvider { id: "cerebras", label: "Cerebras", base_url: "https://api.cerebras.ai/v1", required_model_suffix: None, models_url: None },
    CloudProvider { id: "mistral", label: "Mistral (Europa, gratis Experiment-plan)", base_url: "https://api.mistral.ai/v1", required_model_suffix: None, models_url: None },
    CloudProvider { id: "github", label: "GitHub Models (gratis met je GitHub-account)", base_url: "https://models.github.ai/inference", required_model_suffix: None, models_url: Some("https://models.github.ai/catalog/models") },
];

pub const CLI_TOOLS: &[&str] = &["claude", "gemini"];

#[derive(Deserialize, Serialize, Clone)]
pub struct ProviderMessage {
    pub role: String,
    pub content: String,
    #[serde(default)]
    pub image_data_url: Option<String>,
}

#[derive(Serialize)]
pub struct ProviderStatus {
    pub id: String,
    pub label: String,
    pub has_key: bool,
}

#[derive(Serialize)]
pub struct CliStatus {
    pub tool: String,
    pub available: bool,
}

pub fn find_provider(id: &str) -> Result<&'static CloudProvider, String> {
    CLOUD_PROVIDERS
        .iter()
        .find(|provider| provider.id == id)
        .ok_or_else(|| "Onbekende AI-aanbieder.".to_string())
}

pub fn validate_key(key: &str) -> Result<(), String> {
    let key = key.trim();
    if key.len() < 16 || key.len() > 512 || !key.chars().all(|c| c.is_ascii_graphic()) {
        return Err("Deze sleutel ziet er ongeldig uit. Plak de volledige API-sleutel zonder spaties.".to_string());
    }
    Ok(())
}

pub fn validate_model(provider: &CloudProvider, model: &str) -> Result<(), String> {
    if model.is_empty() || model.len() > 160 ||
        !model.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:/@".contains(c)) {
        return Err("Ongeldige modelnaam.".to_string());
    }
    if let Some(suffix) = provider.required_model_suffix {
        if !model.ends_with(suffix) {
            return Err(format!("Bij {} zijn alleen gratis modellen (eindigend op {suffix}) toegestaan.", provider.label));
        }
    }
    Ok(())
}

pub fn validate_image_data_url(url: &str) -> Result<(), String> {
    if url.len() > MAX_IMAGE_DATA_URL_BYTES {
        return Err("De schermafbeelding is groter dan 4 MB.".to_string());
    }
    const PREFIXES: &[&str] = &[
        "data:image/jpeg;base64,",
        "data:image/png;base64,",
        "data:image/webp;base64,",
    ];
    let rest = PREFIXES
        .iter()
        .find_map(|prefix| url.strip_prefix(prefix))
        .ok_or_else(|| "Alleen PNG-, JPEG- of WebP-afbeeldingen zijn toegestaan.".to_string())?;
    if rest.is_empty() || !rest.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'=')) {
        return Err("Ongeldige afbeeldingsdata.".to_string());
    }
    Ok(())
}

pub fn validate_messages(messages: &[ProviderMessage]) -> Result<(), String> {
    if messages.is_empty() || messages.len() > MAX_MESSAGES {
        return Err(format!("Een gesprek moet 1 tot {MAX_MESSAGES} berichten bevatten."));
    }
    let mut total = 0usize;
    let mut image_count = 0usize;
    for message in messages {
        if !matches!(message.role.as_str(), "system" | "user" | "assistant") {
            return Err("Ongeldig berichttype in chatgeschiedenis.".to_string());
        }
        let length = message.content.chars().count();
        if length == 0 || length > MAX_MESSAGE_CHARS {
            return Err("Een chatbericht is leeg of overschrijdt 12.000 tekens.".to_string());
        }
        if let Some(ref image_url) = message.image_data_url {
            if message.role != "user" {
                return Err("Afbeeldingen mogen alleen in gebruikersberichten worden meegestuurd.".to_string());
            }
            validate_image_data_url(image_url)?;
            image_count += 1;
            if image_count > MAX_IMAGES_PER_REQUEST {
                return Err(format!("Maximaal {MAX_IMAGES_PER_REQUEST} afbeeldingen per aanvraag."));
            }
        }
        total += length;
    }
    if total > MAX_TOTAL_CHARS {
        return Err("De chatgeschiedenis is te groot voor één aanvraag.".to_string());
    }
    Ok(())
}

pub fn serialize_messages_for_api(messages: &[ProviderMessage]) -> serde_json::Value {
    serde_json::Value::Array(
        messages
            .iter()
            .map(|m| match &m.image_data_url {
                Some(url) => serde_json::json!({
                    "role": m.role,
                    "content": [
                        { "type": "text", "text": m.content },
                        { "type": "image_url", "image_url": { "url": url } }
                    ]
                }),
                None => serde_json::json!({
                    "role": m.role,
                    "content": m.content
                }),
            })
            .collect(),
    )
}

/// Reads `choices[0].message.content` (plain string or OpenAI/Gemini array of text parts)
/// and rejects provider error envelopes, content_filter stops, raw control bytes, or U+FFFD corruption.
pub fn parse_chat_response(body: &str) -> Result<String, String> {
    let value: serde_json::Value = serde_json::from_str(body)
        .map_err(|_| "Het antwoord van de AI-aanbieder kon niet worden gelezen.".to_string())?;
    if let Some(err_msg) = value["error"]["message"].as_str() {
        let short: String = err_msg.trim().chars().take(200).collect();
        return Err(format!("De AI-aanbieder meldde een fout: {short}"));
    }
    let choice = &value["choices"][0];
    if choice["finish_reason"].as_str() == Some("content_filter") {
        return Err("De AI-aanbieder blokkeerde dit antwoord (content_filter).".to_string());
    }
    let raw_answer = match &choice["message"]["content"] {
        serde_json::Value::String(s) => s.clone(),
        serde_json::Value::Array(parts) => parts
            .iter()
            .filter_map(|p| {
                if p["type"].as_str() == Some("text") || p["type"].is_null() {
                    p["text"].as_str()
                } else {
                    None
                }
            })
            .collect::<Vec<_>>()
            .join("\n"),
        _ => String::new(),
    };
    let answer = raw_answer.trim().to_string();
    if answer.is_empty() {
        return Err("De AI-aanbieder gaf een leeg antwoord.".to_string());
    }
    if answer.contains('\u{FFFD}') || answer.chars().any(|c| matches!(c, '\x00'..='\x08' | '\x0B' | '\x0C' | '\x0E'..='\x1F' | '\x7F')) {
        return Err("Het antwoord van de AI-aanbieder bevat beschadigde tekens en is afgewezen.".to_string());
    }
    Ok(answer)
}

/// Reads the model ids from an OpenAI-compatible `/models` response.
pub fn parse_model_list(provider: &CloudProvider, body: &str) -> Result<Vec<String>, String> {
    let value: serde_json::Value = serde_json::from_str(body)
        .map_err(|_| "De modellenlijst kon niet worden gelezen.".to_string())?;
    // OpenAI-style {"data":[{"id":..}]} or a bare array (GitHub Models catalog).
    let mut models: Vec<String> = value["data"]
        .as_array()
        .or_else(|| value.as_array())
        .map(|items| items.iter().filter_map(|item| item["id"].as_str().map(str::to_string)).collect())
        .unwrap_or_default();
    // Gemini lists ids as "models/<name>"; the chat endpoint takes the bare name.
    for id in models.iter_mut() {
        if let Some(stripped) = id.strip_prefix("models/") {
            *id = stripped.to_string();
        }
    }
    models.retain(|id| validate_model(provider, id).is_ok() && is_chat_model(id));
    models.sort();
    models.dedup();
    Ok(models)
}

/// Drops models that cannot chat or are unsuitable niche/utility endpoints (speech, images, embeddings, moderation, non-NL 7B).
pub fn is_chat_model(id: &str) -> bool {
    const NON_CHAT: &[&str] = &[
        "embed", "whisper", "tts", "guard", "safeguard", "imagen", "veo", "image",
        "audio", "live", "aqa", "moderation", "rerank", "allam", "playai", "orpheus",
        "compound", "bge-", "nomic-",
    ];
    let id = id.to_ascii_lowercase();
    !NON_CHAT.iter().any(|word| id.contains(word))
}

pub fn http_error_message(provider: &CloudProvider, status: u16) -> String {
    match status {
        401 | 403 => format!("{} weigert de sleutel. Controleer of je de juiste API-sleutel hebt geplakt.", provider.label),
        404 => format!("{} biedt dit model niet aan met jouw (gratis) sleutel. Kies een ander model, bijvoorbeeld een met ★.", provider.label),
        429 => format!("De gratis limiet van {} is bereikt. Probeer later opnieuw of gebruik een andere aanbieder.", provider.label),
        500..=599 => format!("{} heeft een storing (HTTP {status}). Probeer later opnieuw.", provider.label),
        _ => format!("{} gaf HTTP-status {status}.", provider.label),
    }
}

fn key_entry(provider_id: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, &format!("api-key:{provider_id}"))
        .map_err(|error| format!("Windows Referentiebeheer is niet beschikbaar: {error}"))
}

fn read_key(provider_id: &str) -> Result<String, String> {
    key_entry(provider_id)?
        .get_password()
        .map_err(|_| "Er is nog geen sleutel bewaard voor deze aanbieder.".to_string())
}

fn http_client(timeout: Duration) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(timeout)
        .build()
        .map_err(|error| format!("AI-client kon niet starten: {error}"))
}

#[tauri::command]
pub async fn provider_list() -> Vec<ProviderStatus> {
    // Off the main thread: a slow Credential Manager must not freeze the window.
    tauri::async_runtime::spawn_blocking(|| {
        CLOUD_PROVIDERS
            .iter()
            .map(|provider| ProviderStatus {
                id: provider.id.to_string(),
                label: provider.label.to_string(),
                has_key: read_key(provider.id).is_ok(),
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub fn provider_save_key(provider: String, key: String) -> Result<(), String> {
    let provider = find_provider(&provider)?;
    validate_key(&key)?;
    key_entry(provider.id)?
        .set_password(key.trim())
        .map_err(|error| format!("Sleutel kon niet worden bewaard: {error}"))
}

#[tauri::command]
pub fn provider_delete_key(provider: String) -> Result<(), String> {
    let provider = find_provider(&provider)?;
    match key_entry(provider.id)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Sleutel kon niet worden verwijderd: {error}")),
    }
}

#[tauri::command]
pub async fn cloud_list_models(provider: String) -> Result<Vec<String>, String> {
    let provider = find_provider(&provider)?;
    let key = read_key(provider.id)?;
    let response = http_client(Duration::from_secs(20))?
        .get(provider.models_url.map(str::to_string).unwrap_or_else(|| format!("{}/models", provider.base_url)))
        .bearer_auth(key)
        .send()
        .await
        .map_err(|_| format!("{} is niet bereikbaar. Controleer je internetverbinding.", provider.label))?;
    let status = response.status().as_u16();
    if !response.status().is_success() {
        return Err(http_error_message(provider, status));
    }
    let body = response.text().await.map_err(|_| "De modellenlijst kon niet worden gelezen.".to_string())?;
    parse_model_list(provider, &body)
}

#[tauri::command]
pub async fn cloud_chat(provider: String, model: String, messages: Vec<ProviderMessage>) -> Result<String, String> {
    let provider = find_provider(&provider)?;
    let model = model.trim().to_string();
    validate_model(provider, &model)?;
    validate_messages(&messages)?;
    let key = read_key(provider.id)?;
    let serialized_messages = serialize_messages_for_api(&messages);
    let response = http_client(Duration::from_secs(180))?
        .post(format!("{}/chat/completions", provider.base_url))
        .bearer_auth(key)
        .json(&serde_json::json!({ "model": model, "messages": serialized_messages, "stream": false }))
        .send()
        .await
        .map_err(|_| format!("{} is niet bereikbaar. Controleer je internetverbinding.", provider.label))?;
    let status = response.status().as_u16();
    if !response.status().is_success() {
        return Err(http_error_message(provider, status));
    }
    let body = response.text().await.map_err(|_| "Het antwoord kon niet worden gelezen.".to_string())?;
    parse_chat_response(&body)
}

pub fn cli_args(tool: &str) -> Result<Vec<&'static str>, String> {
    match tool {
        // Print mode: answer once and exit. The prompt arrives on stdin.
        "claude" => Ok(vec!["-p", "--output-format", "text"]),
        // Gemini CLI answers non-interactively when stdin is piped.
        "gemini" => Ok(vec![]),
        _ => Err("Onbekend programma. Alleen Claude Code en Gemini CLI zijn toegestaan.".to_string()),
    }
}

fn base_command(tool: &str) -> Command {
    // npm installs these tools as .cmd shims on Windows, which only cmd.exe can start.
    // Only fixed, validated arguments go through cmd.exe; user text goes over stdin.
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let mut command = Command::new("cmd");
        command.args(["/D", "/C", tool]);
        command.creation_flags(CREATE_NO_WINDOW);
        command
    }
    #[cfg(not(windows))]
    {
        Command::new(tool)
    }
}

fn run_cli(tool: &str, prompt: &str, timeout: Duration) -> Result<String, String> {
    let args = cli_args(tool)?;
    let workdir = std::env::temp_dir().join("the-council-cli");
    std::fs::create_dir_all(&workdir).map_err(|e| format!("Werkmap kon niet worden gemaakt: {e}"))?;
    run_process(tool, &args, prompt, &workdir, timeout)
}

/// Starts an allowed CLI tool with fixed arguments in `workdir`, sends `prompt` over stdin
/// and returns stdout. Only `CLI_TOOLS` may be started.
pub fn run_process(tool: &str, args: &[&str], prompt: &str, workdir: &std::path::Path, timeout: Duration) -> Result<String, String> {
    if !CLI_TOOLS.contains(&tool) {
        return Err("Onbekend programma.".to_string());
    }
    if args.iter().any(|a| !a.chars().all(|c| c.is_ascii_alphanumeric() || "-_".contains(c))) {
        return Err("Ongeldige programma-argumenten.".to_string());
    }
    let mut child = base_command(tool)
        .args(args)
        .current_dir(workdir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|_| format!("{tool} kon niet worden gestart. Is het geïnstalleerd en ben je aangemeld?"))?;

    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(prompt.as_bytes()).map_err(|e| format!("Vraag kon niet worden doorgegeven: {e}"))?;
    }
    let mut stdout = child.stdout.take().ok_or("Uitvoer niet beschikbaar.")?;
    let mut stderr = child.stderr.take().ok_or("Foutuitvoer niet beschikbaar.")?;
    let out_reader = std::thread::spawn(move || { let mut b = Vec::new(); let _ = stdout.read_to_end(&mut b); String::from_utf8_lossy(&b).into_owned() });
    let err_reader = std::thread::spawn(move || { let mut b = Vec::new(); let _ = stderr.read_to_end(&mut b); String::from_utf8_lossy(&b).into_owned() });

    let started = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if started.elapsed() > timeout => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("{tool} antwoordde niet binnen {} seconden.", timeout.as_secs()));
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(200)),
            Err(e) => return Err(format!("{tool} kon niet worden gevolgd: {e}")),
        }
    };
    let output = out_reader.join().unwrap_or_default();
    let errors = err_reader.join().unwrap_or_default();
    if !status.success() {
        let detail: String = errors.trim().chars().take(300).collect();
        return Err(format!("{tool} gaf een fout: {detail}"));
    }
    let answer = output.trim().to_string();
    if answer.is_empty() {
        return Err(format!("{tool} gaf een leeg antwoord."));
    }
    Ok(answer)
}

#[tauri::command]
pub async fn cli_status() -> Vec<CliStatus> {
    tauri::async_runtime::spawn_blocking(|| {
        CLI_TOOLS
            .iter()
            .map(|tool| {
                #[cfg(windows)]
                let found = {
                    use std::os::windows::process::CommandExt;
                    Command::new("where").arg(tool).creation_flags(0x0800_0000)
                        .stdout(Stdio::null()).stderr(Stdio::null())
                        .status().map(|s| s.success()).unwrap_or(false)
                };
                #[cfg(not(windows))]
                let found = Command::new("which").arg(tool)
                    .stdout(Stdio::null()).stderr(Stdio::null())
                    .status().map(|s| s.success()).unwrap_or(false);
                CliStatus { tool: tool.to_string(), available: found }
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn cli_chat(tool: String, prompt: String) -> Result<String, String> {
    cli_args(&tool)?;
    let length = prompt.chars().count();
    if length == 0 || length > MAX_TOTAL_CHARS {
        return Err("De vraag is leeg of te lang.".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || run_cli(&tool, &prompt, CLI_TIMEOUT))
        .await
        .map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn msg(role: &str, content: &str) -> ProviderMessage {
        ProviderMessage { role: role.into(), content: content.into(), image_data_url: None }
    }

    #[test]
    fn multimodal_image_urls_are_validated_and_serialized() {
        let valid = "data:image/jpeg;base64,SGVsbG8=";
        assert!(validate_image_data_url(valid).is_ok());
        assert!(validate_image_data_url("javascript:alert(1)").is_err());
        assert!(validate_image_data_url("file:///C:/Windows/win.ini").is_err());
        assert!(validate_image_data_url("data:image/svg+xml;base64,PHN2Zz4=").is_err());
        assert!(validate_image_data_url("data:image/png;base64,not valid!").is_err());

        let m = ProviderMessage { role: "user".into(), content: "Wat zie je?".into(), image_data_url: Some(valid.into()) };
        assert!(validate_messages(&[m.clone()]).is_ok());
        let sys_img = ProviderMessage { role: "system".into(), content: "x".into(), image_data_url: Some(valid.into()) };
        assert!(validate_messages(&[sys_img]).is_err());

        let serialized = serialize_messages_for_api(&[msg("system", "S"), m]);
        assert_eq!(serialized[0]["content"], "S");
        assert_eq!(serialized[1]["content"][0]["type"], "text");
        assert_eq!(serialized[1]["content"][1]["type"], "image_url");
        assert_eq!(serialized[1]["content"][1]["image_url"]["url"], valid);
    }

    #[test]
    fn only_known_providers_are_accepted() {
        assert!(find_provider("groq").is_ok());
        assert!(find_provider("gemini").is_ok());
        assert!(find_provider("openrouter").is_ok());
        assert!(find_provider("evil").is_err());
        assert!(CLOUD_PROVIDERS.iter().all(|p| p.base_url.starts_with("https://")));
    }

    #[test]
    fn keys_are_validated() {
        assert!(validate_key("gsk_abcdefghijklmnop1234").is_ok());
        assert!(validate_key("short").is_err());
        assert!(validate_key("has spaces inside the key 1234").is_err());
    }

    #[test]
    fn openrouter_only_allows_free_models() {
        let openrouter = find_provider("openrouter").unwrap();
        assert!(validate_model(openrouter, "deepseek/deepseek-r1:free").is_ok());
        assert!(validate_model(openrouter, "openai/gpt-4o").is_err());
        let groq = find_provider("groq").unwrap();
        assert!(validate_model(groq, "llama-3.3-70b-versatile").is_ok());
        assert!(validate_model(groq, "bad model; rm").is_err());
    }

    #[test]
    fn model_list_filters_paid_openrouter_models() {
        let openrouter = find_provider("openrouter").unwrap();
        let body = r#"{"data":[{"id":"b/model:free"},{"id":"a/paid"},{"id":"a/model:free"}]}"#;
        assert_eq!(parse_model_list(openrouter, body).unwrap(), vec!["a/model:free", "b/model:free"]);
    }

    #[test]
    fn model_list_strips_gemini_prefix_and_non_chat_models() {
        let gemini = find_provider("gemini").unwrap();
        let body = r#"{"data":[{"id":"models/gemini-2.5-flash"},{"id":"models/text-embedding-004"},{"id":"models/gemini-2.5-flash-preview-tts"},{"id":"models/imagen-3.0"}]}"#;
        assert_eq!(parse_model_list(gemini, body).unwrap(), vec!["gemini-2.5-flash"]);
        let groq = find_provider("groq").unwrap();
        let body = r#"{"data":[{"id":"allam-2-7b"},{"id":"playai-tts"},{"id":"compound-beta"},{"id":"whisper-large-v3"},{"id":"llama-3.3-70b-versatile"},{"id":"meta-llama/llama-guard-4-12b"}]}"#;
        assert_eq!(parse_model_list(groq, body).unwrap(), vec!["llama-3.3-70b-versatile"]);
    }

    #[test]
    fn messages_are_validated() {
        assert!(validate_messages(&[msg("user", "Hallo")]).is_ok());
        assert!(validate_messages(&[]).is_err());
        assert!(validate_messages(&[msg("tool", "x")]).is_err());
        assert!(validate_messages(&[msg("user", "")]).is_err());
    }

    #[test]
    fn chat_response_is_parsed() {
        let body = r#"{"choices":[{"message":{"role":"assistant","content":"  Hallo!  "}}]}"#;
        assert_eq!(parse_chat_response(body).unwrap(), "Hallo!");
        let array_parts = r#"{"choices":[{"message":{"role":"assistant","content":[{"type":"text","text":"Deel 1"},{"type":"text","text":"Deel 2"}]}}]}"#;
        assert_eq!(parse_chat_response(array_parts).unwrap(), "Deel 1\nDeel 2");
        assert!(parse_chat_response(r#"{"error":{"message":"Quota exceeded"}}"#).unwrap_err().contains("Quota exceeded"));
        assert!(parse_chat_response(r#"{"choices":[{"finish_reason":"content_filter","message":{"content":"x"}}]}"#).is_err());
        assert!(parse_chat_response("{\"choices\":[{\"message\":{\"content\":\"kapot \\uFFFD\"}}]}").is_err());
        assert!(parse_chat_response(r#"{"choices":[]}"#).is_err());
        assert!(parse_chat_response("not json").is_err());
    }

    #[test]
    fn http_errors_are_explained_in_dutch() {
        let groq = find_provider("groq").unwrap();
        assert!(http_error_message(groq, 429).contains("limiet"));
        assert!(http_error_message(groq, 401).contains("sleutel"));
    }

    #[test]
    fn only_known_cli_tools_are_allowed() {
        assert!(cli_args("claude").is_ok());
        assert!(cli_args("gemini").is_ok());
        assert!(cli_args("calc & del").is_err());
    }
}
