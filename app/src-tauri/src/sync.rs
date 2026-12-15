//! Sync between the owner's PCs (owner decision 2026-12-14: "eerst alleen 2 pc's",
//! via a private GitHub data repository). Each device writes only its own file
//! `devices/<device-id>.json`, so two PCs never overwrite each other; the frontend
//! merges all device files (see app/src/sync.js). The token is the same GitHub key
//! as for updates (Windows Credential Manager). Code updates and data sync stay
//! separate features: sync never touches the app binary, updates never touch data.

use base64::Engine;
use serde::{Deserialize, Serialize};

const DATA_REPO: &str = "BigD2920/the-council-data";
const MAX_FILE_BYTES: usize = 20 * 1024 * 1024;
const MAX_DEVICES: usize = 20;

fn repo() -> String {
    DATA_REPO.to_string()
}

#[derive(Serialize)]
pub struct DeviceSnapshot {
    pub device: String,
    pub content: String,
}

#[derive(Deserialize)]
struct ContentEntry {
    name: String,
    #[serde(rename = "type")]
    kind: String,
    #[serde(default)]
    size: u64,
}

#[derive(Deserialize)]
struct ContentFile {
    sha: String,
}

pub fn validate_device_id(id: &str) -> Result<(), String> {
    let ok = (8..=64).contains(&id.len()) && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
    if ok { Ok(()) } else { Err("Ongeldige apparaat-id.".into()) }
}

fn device_from_file(name: &str) -> Option<String> {
    let id = name.strip_suffix(".json")?;
    validate_device_id(id).ok().map(|_| id.to_string())
}

fn sync_status_message(status: u16) -> String {
    match status {
        404 => "Datarepo the-council-data niet gevonden, of je GitHub-account heeft er geen toegang toe (Contents: Read and write).".into(),
        other => crate::updater::status_message(other),
    }
}

fn api(path: &str) -> String {
    format!("https://api.github.com/repos/{}/contents/{path}", repo())
}

/// Reads every device file. Returns an empty list when nothing was synced yet.
#[tauri::command]
pub async fn sync_pull() -> Result<Vec<DeviceSnapshot>, String> {
    let token = crate::github_auth::access_token().await?;
    let client = crate::updater::client()?;
    let response = client.get(api("devices"))
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 404 {
        // Folder does not exist yet; check that the repo itself is reachable.
        let repo_check = client.get(format!("https://api.github.com/repos/{}", repo()))
            .bearer_auth(&token).header("Accept", "application/vnd.github+json")
            .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
        return if repo_check.status().is_success() { Ok(vec![]) } else { Err(sync_status_message(repo_check.status().as_u16())) };
    }
    if !response.status().is_success() {
        return Err(sync_status_message(response.status().as_u16()));
    }
    let entries: Vec<ContentEntry> = response.json().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))?;
    let mut out = Vec::new();
    for entry in entries.into_iter().filter(|e| e.kind == "file").take(MAX_DEVICES) {
        let Some(device) = device_from_file(&entry.name) else { continue };
        if entry.size as usize > MAX_FILE_BYTES { continue; }
        let file = client.get(api(&format!("devices/{}", entry.name)))
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github.raw")
            .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
        if !file.status().is_success() {
            return Err(sync_status_message(file.status().as_u16()));
        }
        let content = file.text().await.map_err(|error| format!("Lezen mislukt: {error}"))?;
        if content.len() <= MAX_FILE_BYTES {
            out.push(DeviceSnapshot { device, content });
        }
    }
    Ok(out)
}

/// Writes this device's own snapshot (creates or replaces devices/<id>.json).
#[tauri::command]
pub async fn sync_push(device_id: String, content: String) -> Result<(), String> {
    validate_device_id(&device_id)?;
    if content.len() > MAX_FILE_BYTES {
        return Err("De gegevens zijn groter dan 20 MB; synchronisatie overgeslagen.".into());
    }
    serde_json::from_str::<serde_json::Value>(&content).map_err(|_| "Ongeldige gegevens (geen JSON).".to_string())?;
    let token = crate::github_auth::access_token().await?;
    let client = crate::updater::client()?;
    let url = api(&format!("devices/{device_id}.json"));
    let existing = client.get(&url).bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    let sha = if existing.status().is_success() {
        Some(existing.json::<ContentFile>().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))?.sha)
    } else if existing.status().as_u16() == 404 {
        None
    } else {
        return Err(sync_status_message(existing.status().as_u16()));
    };
    let mut body = serde_json::json!({
        "message": format!("sync: {device_id}"),
        "content": base64::engine::general_purpose::STANDARD.encode(content.as_bytes()),
    });
    if let Some(sha) = sha { body["sha"] = serde_json::Value::String(sha); }
    let response = client.put(&url).bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .json(&body)
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if !response.status().is_success() {
        return Err(sync_status_message(response.status().as_u16()));
    }
    Ok(())
}

#[derive(Serialize)]
pub struct KnowledgeFile {
    pub name: String,
    pub content: String,
}

const MAX_KNOWLEDGE_FILES: usize = 40;
const MAX_KNOWLEDGE_BYTES: u64 = 256 * 1024;

fn is_knowledge_file(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    !name.starts_with('.') && !name.contains("..") && (lower.ends_with(".md") || lower.ends_with(".txt"))
}

/// Reads the owner's knowledge files (kennis/*.md, kennis/*.txt) from the private data repo,
/// so the council knows the owner's situation without retyping it (owner request 2026-12-14).
/// Missing folder = empty list.
#[tauri::command]
pub async fn sync_knowledge() -> Result<Vec<KnowledgeFile>, String> {
    let token = crate::github_auth::access_token().await?;
    let client = crate::updater::client()?;
    let response = client.get(api("kennis"))
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 404 { return Ok(vec![]); }
    if !response.status().is_success() { return Err(sync_status_message(response.status().as_u16())); }
    let entries: Vec<ContentEntry> = response.json().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))?;
    let mut out = Vec::new();
    for entry in entries.into_iter()
        .filter(|e| e.kind == "file" && is_knowledge_file(&e.name) && e.size <= MAX_KNOWLEDGE_BYTES)
        .take(MAX_KNOWLEDGE_FILES) {
        let file = client.get(api(&format!("kennis/{}", entry.name)))
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github.raw")
            .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
        if !file.status().is_success() { continue; }
        let content = file.text().await.map_err(|error| format!("Lezen mislukt: {error}"))?;
        out.push(KnowledgeFile { name: entry.name, content });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn device_ids_and_files() {
        assert!(validate_device_id("pc-3f2a9c1d").is_ok());
        assert!(validate_device_id("mob-9a8b7c6d").is_ok());
        assert!(validate_device_id("../etc/passwd").is_err());
        assert!(validate_device_id("UPPER-case-id").is_err());
        assert!(validate_device_id("short").is_err());
        assert_eq!(device_from_file("pc-3f2a9c1d.json").as_deref(), Some("pc-3f2a9c1d"));
        assert_eq!(device_from_file("mob-9a8b7c6d.json").as_deref(), Some("mob-9a8b7c6d"));
        assert_eq!(device_from_file("README.md"), None);
        assert_eq!(repo(), "BigD2920/the-council-data");
        assert!(is_knowledge_file("over-mij.md"));
        assert!(is_knowledge_file("Werk.TXT"));
        assert!(!is_knowledge_file("foto.png"));
        assert!(!is_knowledge_file(".verborgen.md"));
    }
}
