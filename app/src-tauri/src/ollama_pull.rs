//! Streaming model-download via Ollama (`/api/pull`) met voortgangsevents en annuleren (issue #403).
//!
//! Behoudt de strenge modelnaamcontrole uit `lib.rs` (bibliotheek-tags en `hf.co/<org>/<repo>[:quant]`).
//! Emittet `ollama-pull-progress`-events met status, bytes, totaal en percentage.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;
use tauri::Emitter;

const OLLAMA_BASE: &str = "http://127.0.0.1:11434";
pub const PULL_PROGRESS_EVENT: &str = "ollama-pull-progress";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PullProgress {
    pub model: String,
    pub status: String,
    pub completed: u64,
    pub total: u64,
    pub percent: Option<u8>,
    pub done: bool,
}

#[derive(Debug, Deserialize)]
struct OllamaPullChunk {
    #[serde(default)]
    status: String,
    #[serde(default)]
    completed: Option<u64>,
    #[serde(default)]
    total: Option<u64>,
    #[serde(default)]
    error: Option<String>,
}

/// Exact dezelfde validatie als eerder in `lib.rs`: alleen veilige bibliotheek-tags en `hf.co/...` repos.
pub fn validate_model_name(model: &str) -> Result<String, String> {
    let model = model.trim().to_string();
    if model.is_empty()
        || model.len() > 160
        || model.contains("..")
        || !model.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:/".contains(c))
    {
        return Err("Ongeldige lokale modelnaam.".to_string());
    }
    Ok(model)
}

/// Parseert één JSON-regel uit Ollama's streaming `/api/pull`-respons.
pub fn parse_progress_line(model: &str, line: &str) -> Result<Option<PullProgress>, String> {
    let trimmed = line.trim();
    if trimmed.is_empty() {
        return Ok(None);
    }
    let chunk: OllamaPullChunk = serde_json::from_str(trimmed)
        .map_err(|error| format!("Onleesbare voortgangsregel van Ollama: {error}"))?;
    if let Some(err) = chunk.error.as_deref() {
        let msg = err.trim();
        return Err(format!("Downloaden mislukt: {}", if msg.is_empty() { "onbekende fout" } else { msg }));
    }
    let completed = chunk.completed.unwrap_or(0);
    let total = chunk.total.unwrap_or(0);
    let percent = if total > 0 {
        Some(((completed.saturating_mul(100)) / total).min(100) as u8)
    } else if chunk.status == "success" {
        Some(100)
    } else {
        None
    };
    Ok(Some(PullProgress {
        model: model.to_string(),
        status: chunk.status.clone(),
        completed,
        total,
        percent,
        done: chunk.status == "success",
    }))
}

/// Buffer voor streaming JSON-lines: werkt ook wanneer één regel over meerdere TCP-chunks verdeeld is.
#[derive(Debug, Default)]
pub struct PullLineParser {
    buffer: Vec<u8>,
}

impl PullLineParser {
    pub fn new() -> Self {
        Self { buffer: Vec::new() }
    }

    pub fn push(&mut self, model: &str, chunk: &[u8]) -> Result<Vec<PullProgress>, String> {
        self.buffer.extend_from_slice(chunk);
        let mut events = Vec::new();
        while let Some(pos) = self.buffer.iter().position(|b| *b == b'\n') {
            let line_bytes: Vec<u8> = self.buffer.drain(..=pos).collect();
            let line = String::from_utf8_lossy(&line_bytes);
            if let Some(progress) = parse_progress_line(model, &line)? {
                events.push(progress);
            }
        }
        Ok(events)
    }

    pub fn flush(&mut self, model: &str) -> Result<Option<PullProgress>, String> {
        if self.buffer.is_empty() {
            return Ok(None);
        }
        let line_bytes = std::mem::take(&mut self.buffer);
        let line = String::from_utf8_lossy(&line_bytes);
        parse_progress_line(model, &line)
    }
}

fn active_pulls() -> &'static Mutex<HashMap<String, Arc<AtomicBool>>> {
    static PULLS: OnceLock<Mutex<HashMap<String, Arc<AtomicBool>>>> = OnceLock::new();
    PULLS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn register_pull(model: &str) -> Arc<AtomicBool> {
    let flag = Arc::new(AtomicBool::new(false));
    if let Ok(mut map) = active_pulls().lock() {
        map.insert(model.to_string(), Arc::clone(&flag));
    }
    flag
}

fn unregister_pull(model: &str, flag: &Arc<AtomicBool>) {
    if let Ok(mut map) = active_pulls().lock() {
        if let Some(existing) = map.get(model) {
            if Arc::ptr_eq(existing, flag) {
                map.remove(model);
            }
        }
    }
}

fn set_cancel_flag(model: &str) -> bool {
    if let Ok(map) = active_pulls().lock() {
        if let Some(flag) = map.get(model) {
            flag.store(true, Ordering::SeqCst);
            return true;
        }
    }
    false
}

/// Annuleert een lopende download voor `model`. Geeft `true` terug als er een actieve download liep.
#[tauri::command]
pub fn ollama_pull_cancel(model: String) -> Result<bool, String> {
    let model = validate_model_name(&model)?;
    Ok(set_cancel_flag(&model))
}

/// Downloadt een lokaal model via Ollama met streaming voortgangsevents en annuleer-ondersteuning.
#[tauri::command]
pub async fn ollama_pull(app: tauri::AppHandle, model: String) -> Result<String, String> {
    let model = validate_model_name(&model)?;
    let cancel_flag = register_pull(&model);
    let result = stream_pull(&app, &model, &cancel_flag).await;
    unregister_pull(&model, &cancel_flag);
    result
}

async fn stream_pull(
    app: &tauri::AppHandle,
    model: &str,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(3 * 3600))
        .build()
        .map_err(|error| format!("Lokale AI-client kon niet starten: {error}"))?;

    let mut response = client
        .post(format!("{OLLAMA_BASE}/api/pull"))
        .json(&serde_json::json!({ "model": model, "stream": true }))
        .send()
        .await
        .map_err(|_| {
            "Ollama is niet bereikbaar op 127.0.0.1:11434. Installeer en start Ollama (ollama.com/download).".to_string()
        })?;

    let status = response.status();
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        let detail = serde_json::from_str::<serde_json::Value>(&body)
            .ok()
            .and_then(|v| v["error"].as_str().map(str::to_string))
            .unwrap_or_else(|| format!("HTTP {status}"));
        return Err(format!("Downloaden mislukt: {detail}"));
    }

    let mut parser = PullLineParser::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|error| format!("Downloaden onderbroken: {error}"))?
    {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Download geannuleerd.".to_string());
        }
        for event in parser.push(model, &chunk)? {
            let _ = app.emit(PULL_PROGRESS_EVENT, event);
        }
    }

    if cancel_flag.load(Ordering::SeqCst) {
        return Err("Download geannuleerd.".to_string());
    }
    if let Some(event) = parser.flush(model)? {
        let _ = app.emit(PULL_PROGRESS_EVENT, event);
    }

    Ok(model.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn modelnaam_validatie_blijft_streng() {
        assert_eq!(validate_model_name("llama3.2:3b").unwrap(), "llama3.2:3b");
        assert_eq!(
            validate_model_name("  hf.co/org/model-gguf:Q4_K_M  ").unwrap(),
            "hf.co/org/model-gguf:Q4_K_M"
        );
        assert!(validate_model_name("").is_err());
        assert!(validate_model_name("   ").is_err());
        assert!(validate_model_name("foo/../bar").is_err());
        assert!(validate_model_name("model;rm -rf /").is_err());
        assert!(validate_model_name(&"a".repeat(161)).is_err());
    }

    #[test]
    fn voortgangsregels_werken_ook_als_een_regel_in_twee_stukken_binnenkomt() {
        let mut parser = PullLineParser::new();
        let part1 = br#"{"status":"pulling abc","completed":50"#;
        let part2 = br#"0,"total":1000}
{"status":"pulling def","compl"#;
        let part3 = br#"eted":1000,"total":1000}
{"status":"success"}"#;

        let e1 = parser.push("qwen3:4b", part1).unwrap();
        assert!(e1.is_empty(), "onvolledige regel wacht op de rest");

        let e2 = parser.push("qwen3:4b", part2).unwrap();
        assert_eq!(e2.len(), 1);
        assert_eq!(e2[0].completed, 500);
        assert_eq!(e2[0].total, 1000);
        assert_eq!(e2[0].percent, Some(50));
        assert!(!e2[0].done);

        let e3 = parser.push("qwen3:4b", part3).unwrap();
        assert_eq!(e3.len(), 1);
        assert_eq!(e3[0].completed, 1000);
        assert_eq!(e3[0].percent, Some(100));
        assert!(!e3[0].done);

        let tail = parser.flush("qwen3:4b").unwrap().unwrap();
        assert_eq!(tail.status, "success");
        assert_eq!(tail.percent, Some(100));
        assert!(tail.done);
    }

    #[test]
    fn streamfout_uit_ollama_wordt_foutmelding() {
        let mut parser = PullLineParser::new();
        let err = parser
            .push("onbekend:1b", br#"{"error":"pull model manifest: file does not exist"}"#)
            .unwrap();
        assert!(err.is_empty(), "zonder newline pas bij flush");
        let flushed = parser.flush("onbekend:1b").unwrap_err();
        assert!(flushed.contains("file does not exist"));
    }

    #[test]
    fn annuleervlag_kan_worden_gezet_en_opgeruimd() {
        let model = "test-cancel-model:1b";
        let flag = register_pull(model);
        assert!(!flag.load(Ordering::SeqCst));
        assert!(set_cancel_flag(model));
        assert!(flag.load(Ordering::SeqCst));
        unregister_pull(model, &flag);
        assert!(!set_cancel_flag(model), "na opruimen staat er geen actieve download meer");
    }
}
