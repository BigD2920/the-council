//! Shared, optimistic-concurrency task registry for cross-agent coordination.
//!
//! The registry contains task metadata only. It is stored separately from workspace snapshots
//! in the owner's private data repository. GitHub's Contents API SHA is used as a compare-and-swap
//! token: competing claims re-read and retry, so two agents cannot silently overwrite one another.
//! This is coordination, not agent authentication: every contributor still uses the owner's
//! GitHub credential, and agent/provider labels are self-reported.

use base64::Engine;
use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

const DATA_REPO: &str = "BigD2920/the-council-data";
const REGISTRY_PATH: &str = "coordination/tasks.json";
const REGISTRY_FORMAT: &str = "the-council-task-registry-v1";
const MAX_REGISTRY_BYTES: usize = 1024 * 1024;
const MAX_TASKS: usize = 200;
const MAX_RETRIES: usize = 5;

fn now_unix() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn api_url() -> String {
    format!("https://api.github.com/repos/{DATA_REPO}/contents/{REGISTRY_PATH}")
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskRecord {
    pub id: String,
    pub agent: String,
    pub provider: String,
    pub title: String,
    #[serde(default)]
    pub issue_number: Option<u64>,
    #[serde(default)]
    pub branch: String,
    #[serde(default)]
    pub pull_request_url: Option<String>,
    pub status: String,
    #[serde(default)]
    pub claimed_paths: Vec<String>,
    #[serde(default)]
    pub phase: String,
    #[serde(default)]
    pub dependencies: Vec<String>,
    #[serde(default)]
    pub blockers: Vec<String>,
    #[serde(default)]
    pub next_action: String,
    #[serde(default)]
    pub heartbeat_at: u64,
    #[serde(default)]
    pub created_at: u64,
    #[serde(default)]
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskRegistry {
    pub format: String,
    #[serde(default)]
    pub updated_at: u64,
    #[serde(default)]
    pub tasks: Vec<TaskRecord>,
}

impl Default for TaskRegistry {
    fn default() -> Self {
        Self { format: REGISTRY_FORMAT.into(), updated_at: now_unix(), tasks: Vec::new() }
    }
}

#[derive(Deserialize)]
struct RegistryFile {
    sha: String,
    content: String,
    #[serde(default)]
    encoding: String,
}

fn validate_short(value: &str, max: usize, label: &str) -> Result<(), String> {
    let value = value.trim();
    if value.is_empty() || value.chars().count() > max || value.chars().any(char::is_control) {
        return Err(format!("Ongeldig veld '{label}' in de taakregistratie."));
    }
    Ok(())
}

fn validate_path(path: &str) -> Result<(), String> {
    let path = path.trim();
    if path.is_empty() || path.len() > 300 || path.starts_with('/') || path.contains('\\')
        || path.split('/').any(|part| part.is_empty() || part == "." || part == "..")
        || path.chars().any(char::is_control)
    {
        return Err(format!("Ongeldig bestandspad in claim: {path}"));
    }
    Ok(())
}

fn validate_task(task: &TaskRecord) -> Result<(), String> {
    validate_short(&task.id, 100, "id")?;
    validate_short(&task.agent, 80, "agent")?;
    validate_short(&task.provider, 80, "provider")?;
    validate_short(&task.title, 240, "title")?;
    if task.branch.len() > 240 || task.phase.len() > 120 || task.next_action.len() > 500 {
        return Err("Een taakveld is te lang.".into());
    }
    if !matches!(task.status.as_str(), "claimed" | "in_progress" | "blocked" | "done" | "failed" | "cancelled") {
        return Err("Ongeldige taakstatus.".into());
    }
    if task.claimed_paths.len() > 40 || task.dependencies.len() > 30 || task.blockers.len() > 30 {
        return Err("Te veel claims, afhankelijkheden of blokkades in één taak.".into());
    }
    for path in &task.claimed_paths { validate_path(path)?; }
    for item in task.dependencies.iter().chain(task.blockers.iter()) {
        if item.len() > 300 || item.chars().any(char::is_control) {
            return Err("Ongeldige afhankelijkheid of blokkade.".into());
        }
    }
    if let Some(url) = &task.pull_request_url {
        if !url.is_empty() && (!url.starts_with("https://github.com/") || url.len() > 500) {
            return Err("Ongeldige pull-requestlink.".into());
        }
    }
    Ok(())
}

fn is_active(task: &TaskRecord) -> bool {
    !matches!(task.status.as_str(), "done" | "failed" | "cancelled")
}

fn paths_overlap(left: &str, right: &str) -> bool {
    let a = left.to_ascii_lowercase();
    let b = right.to_ascii_lowercase();
    a == b || a.strip_prefix(&(b.clone() + "/")).is_some() || b.strip_prefix(&(a + "/")).is_some()
}

fn find_claim_conflict(tasks: &[TaskRecord], candidate: &TaskRecord) -> Option<(String, String)> {
    for existing in tasks.iter().filter(|task| task.id != candidate.id && is_active(task)) {
        for claimed in &candidate.claimed_paths {
            for held in &existing.claimed_paths {
                if paths_overlap(claimed, held) {
                    return Some((existing.id.clone(), held.clone()));
                }
            }
        }
    }
    None
}

async fn read_registry() -> Result<(TaskRegistry, Option<String>), String> {
    let token = crate::github_auth::access_token().await?;
    let client = crate::updater::client()?;
    let response = client.get(api_url())
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;

    if response.status().as_u16() == 404 {
        let repo_check = client.get(format!("https://api.github.com/repos/{DATA_REPO}"))
            .bearer_auth(&token)
            .header("Accept", "application/vnd.github+json")
            .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
        if repo_check.status().is_success() {
            return Ok((TaskRegistry::default(), None));
        }
        return Err("De privé-datarepo 'the-council-data' ontbreekt of je GitHub-account heeft er geen toegang toe.".into());
    }
    if !response.status().is_success() {
        return Err(format!("Taakregistratie ophalen mislukt (HTTP {}).", response.status().as_u16()));
    }

    let file: RegistryFile = response.json().await
        .map_err(|error| format!("Ongeldig GitHub-antwoord voor de taakregistratie: {error}"))?;
    if !file.encoding.is_empty() && file.encoding != "base64" {
        return Err("De taakregistratie heeft een onbekende codering.".into());
    }
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(file.content.replace('\n', "").replace('\r', ""))
        .map_err(|_| "De taakregistratie is geen geldige Base64.".to_string())?;
    if bytes.len() > MAX_REGISTRY_BYTES {
        return Err("De gedeelde taakregistratie is groter dan 1 MB.".into());
    }
    let registry: TaskRegistry = serde_json::from_slice(&bytes)
        .map_err(|_| "De gedeelde taakregistratie bevat ongeldige JSON; er is niets overschreven.".to_string())?;
    if registry.format != REGISTRY_FORMAT || registry.tasks.len() > MAX_TASKS {
        return Err("De gedeelde taakregistratie heeft een onbekende versie of te veel taken.".into());
    }
    for task in &registry.tasks { validate_task(task)?; }
    Ok((registry, Some(file.sha)))
}

async fn write_registry(registry: &TaskRegistry, sha: Option<&str>) -> Result<bool, String> {
    let token = crate::github_auth::access_token().await?;
    let client = crate::updater::client()?;
    let content = serde_json::to_vec_pretty(registry).map_err(|error| format!("Taakregistratie serialiseren mislukt: {error}"))?;
    if content.len() > MAX_REGISTRY_BYTES {
        return Err("De gedeelde taakregistratie is groter dan 1 MB.".into());
    }
    let mut body = serde_json::json!({
        "message": "coordination: update shared task registry",
        "content": base64::engine::general_purpose::STANDARD.encode(content),
    });
    if let Some(sha) = sha { body["sha"] = serde_json::Value::String(sha.to_string()); }
    let response = client.put(api_url())
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .json(&body)
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 409 { return Ok(false); }
    if !response.status().is_success() {
        return Err(format!("Taakregistratie opslaan mislukt (HTTP {}). Controleer Contents: Read and write op the-council-data.", response.status().as_u16()));
    }
    Ok(true)
}

#[tauri::command]
pub async fn task_registry_pull() -> Result<TaskRegistry, String> {
    let (registry, _) = read_registry().await?;
    Ok(registry)
}

/// Acquires file claims atomically using GitHub's content SHA as a compare-and-swap token.
/// A conflicting or stale claim is never silently overwritten.
#[tauri::command]
pub async fn task_registry_claim(mut task: TaskRecord) -> Result<TaskRegistry, String> {
    validate_task(&task)?;
    task.status = "claimed".into();
    let now = now_unix();
    task.created_at = now;
    task.updated_at = now;
    task.heartbeat_at = now;

    for _ in 0..MAX_RETRIES {
        let (mut registry, sha) = read_registry().await?;
        if registry.tasks.iter().any(|existing| existing.id == task.id) {
            return Err("Deze taak-ID bestaat al in de gedeelde registratie.".into());
        }
        if let Some((owner, path)) = find_claim_conflict(&registry.tasks, &task) {
            return Err(format!("Claim geweigerd: '{path}' is al geclaimd door taak {owner}. Kies een ander bestandspakket."));
        }
        if registry.tasks.len() >= MAX_TASKS {
            return Err("De gedeelde taakregistratie is vol. Rond oude taken af voordat je een nieuwe claim maakt.".into());
        }
        registry.tasks.push(task.clone());
        registry.updated_at = now_unix();
        if write_registry(&registry, sha.as_deref()).await? { return Ok(registry); }
    }
    Err("De taakregistratie veranderde gelijktijdig door andere agents. Probeer de claim opnieuw.".into())
}

/// Updates only the task owned by the same declared agent. Completion releases its file claims.
#[tauri::command]
pub async fn task_registry_update(mut task: TaskRecord) -> Result<TaskRegistry, String> {
    validate_task(&task)?;
    for _ in 0..MAX_RETRIES {
        let (mut registry, sha) = read_registry().await?;
        let Some(index) = registry.tasks.iter().position(|existing| existing.id == task.id) else {
            return Err("Deze taak staat niet in de gedeelde registratie.".into());
        };
        let existing = &registry.tasks[index];
        if existing.agent != task.agent || existing.provider != task.provider {
            return Err("Alleen de geregistreerde agent/provider kan deze taak bijwerken.".into());
        }
        if let Some((owner, path)) = find_claim_conflict(&registry.tasks, &task) {
            return Err(format!("Claimwijziging geweigerd: '{path}' is al geclaimd door taak {owner}."));
        }
        task.created_at = existing.created_at;
        task.updated_at = now_unix();
        task.heartbeat_at = task.updated_at;
        registry.tasks[index] = task.clone();
        registry.updated_at = task.updated_at;
        if write_registry(&registry, sha.as_deref()).await? { return Ok(registry); }
    }
    Err("De taakregistratie veranderde gelijktijdig door andere agents. Probeer de update opnieuw.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn task(id: &str, path: &str) -> TaskRecord {
        TaskRecord {
            id: id.into(), agent: "Copilot".into(), provider: "GitHub Copilot".into(),
            title: "Testtaak".into(), issue_number: None, branch: "ai/copilot/test".into(),
            pull_request_url: None, status: "claimed".into(), claimed_paths: vec![path.into()],
            phase: "planning".into(), dependencies: vec![], blockers: vec![],
            next_action: "Tests uitvoeren".into(), heartbeat_at: 1, created_at: 1, updated_at: 1,
        }
    }

    #[test]
    fn rejects_overlapping_file_and_directory_claims_case_insensitively() {
        assert!(paths_overlap("app/src/main.js", "app/src/main.js"));
        assert!(paths_overlap("app/src", "app/src/main.js"));
        assert!(paths_overlap("APP/SRC/main.js", "app/src"));
        assert!(!paths_overlap("app/src/a.js", "app/src/b.js"));
    }

    #[test]
    fn completed_tasks_release_claims_but_blocked_tasks_keep_them() {
        let mut held = task("one", "app/src/main.js");
        let candidate = task("two", "app/src/main.js");
        assert!(find_claim_conflict(&[held.clone()], &candidate).is_some());
        held.status = "blocked".into();
        assert!(find_claim_conflict(&[held.clone()], &candidate).is_some());
        held.status = "done".into();
        assert!(find_claim_conflict(&[held], &candidate).is_none());
    }

    #[test]
    fn rejects_path_traversal_and_invalid_states() {
        let mut value = task("one", "../secrets.txt");
        assert!(validate_task(&value).is_err());
        value.claimed_paths = vec!["app/src/main.js".into()];
        value.status = "merged".into();
        assert!(validate_task(&value).is_err());
    }

    #[test]
    fn registry_serializes_with_version_and_round_trips() {
        let registry = TaskRegistry { format: REGISTRY_FORMAT.into(), updated_at: 7, tasks: vec![task("one", "app/src/main.js")] };
        let encoded = serde_json::to_vec(&registry).unwrap();
        let decoded: TaskRegistry = serde_json::from_slice(&encoded).unwrap();
        assert_eq!(decoded.format, REGISTRY_FORMAT);
        assert_eq!(decoded.tasks[0].id, "one");
    }
}
