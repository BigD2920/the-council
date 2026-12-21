//! Sync between the owner's PCs (owner decision 2026-12-14: "eerst alleen 2 pc's",
//! via a private GitHub data repository). Each device writes only its own file
//! `devices/<device-id>.json`, so two PCs never overwrite each other; the frontend
//! merges all device files (see app/src/sync.js). Sign-in is keyless (GitHub App
//! Device Flow, see below); a pasted fine-grained key stays supported as fallback.
//! Code updates and data sync stay separate features: sync never touches the app
//! binary, updates never touch data (and updates need no key at all).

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
        401 => "De GitHub-aanmelding is verlopen of ingetrokken. Meld opnieuw aan (Instellingen → Updates en synchronisatie).".into(),
        404 => "Datarepo the-council-data niet gevonden, of de GitHub-sleutel heeft er geen toegang toe (Contents: Read and write).".into(),
        other => crate::updater::status_message(other),
    }
}

fn api(path: &str) -> String {
    format!("https://api.github.com/repos/{}/contents/{path}", repo())
}

// ---------------------------------------------------------------------------
// Keyless sign-in (GitHub App "Device Flow"). No key to create or paste: the
// user opens github.com/login/device once, types a short code and approves.
// The app only gets Contents read/write on the private data repository, and
// the token (plus refresh token) lives in the OS keystore (Windows Credential
// Manager / Android Keystore), never in SQLite, the frontend, Git or logs.
// The client ID is public by design (no secret is needed for the device flow).
// ---------------------------------------------------------------------------

const DEFAULT_APP_CLIENT_ID: &str = "Iv23liScnUdy21dQy1f8";
const KEYRING_SERVICE: &str = "the-council";
const KEYRING_APP_USER: &str = "github-app-session";
const DEVICE_CODE_URL: &str = "https://github.com/login/device/code";
const ACCESS_TOKEN_URL: &str = "https://github.com/login/oauth/access_token";
/// Refresh a little before the real expiry so a request never races the clock.
const REFRESH_MARGIN_SECS: u64 = 120;

fn app_client_id() -> &'static str {
    match option_env!("COUNCIL_GITHUB_APP_CLIENT_ID") {
        Some(id) if !id.trim().is_empty() => id,
        _ => DEFAULT_APP_CLIENT_ID,
    }
}

fn now_secs() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct AppSession {
    pub access_token: String,
    #[serde(default)]
    pub refresh_token: Option<String>,
    /// Unix seconds; None = token never expires.
    #[serde(default)]
    pub expires_at: Option<u64>,
    #[serde(default)]
    pub refresh_expires_at: Option<u64>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct DeviceStart {
    pub device_code: String,
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Deserialize)]
struct DeviceStartRaw {
    device_code: Option<String>,
    user_code: Option<String>,
    verification_uri: Option<String>,
    expires_in: Option<u64>,
    interval: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

pub fn parse_device_start(body: &str) -> Result<DeviceStart, String> {
    let raw: DeviceStartRaw = serde_json::from_str(body).map_err(|_| "Onverwacht antwoord van GitHub bij het starten van de aanmelding.".to_string())?;
    if let Some(error) = raw.error {
        return Err(match error.as_str() {
            "device_flow_disabled" => "Aanmelden met een code staat nog niet aan voor de GitHub App (zet 'Enable Device Flow' aan).".to_string(),
            _ => format!("GitHub weigerde de aanmelding: {}", raw.error_description.unwrap_or(error)),
        });
    }
    let (Some(device_code), Some(user_code)) = (raw.device_code, raw.user_code) else {
        return Err("GitHub gaf geen aanmeldcode.".into());
    };
    let verification_uri = raw.verification_uri.unwrap_or_else(|| "https://github.com/login/device".to_string());
    if !verification_uri.starts_with("https://github.com/") {
        return Err("GitHub gaf een onverwacht aanmeldadres; geweigerd.".into());
    }
    Ok(DeviceStart {
        device_code,
        user_code,
        verification_uri,
        expires_in: raw.expires_in.unwrap_or(900).clamp(60, 1800),
        interval: raw.interval.unwrap_or(5).clamp(1, 60),
    })
}

#[derive(Debug, PartialEq)]
pub enum PollOutcome {
    Pending,
    SlowDown(u64),
    Expired,
    Denied,
    Done(AppSession),
    Failed(String),
}

#[derive(Deserialize)]
struct TokenRaw {
    access_token: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    refresh_token_expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
    interval: Option<u64>,
}

fn session_from_raw(raw: &TokenRaw, now: u64) -> Option<AppSession> {
    let access = raw.access_token.as_ref().filter(|t| !t.trim().is_empty())?;
    Some(AppSession {
        access_token: access.clone(),
        refresh_token: raw.refresh_token.clone().filter(|t| !t.trim().is_empty()),
        expires_at: raw.expires_in.map(|s| now + s),
        refresh_expires_at: raw.refresh_token_expires_in.map(|s| now + s),
    })
}

pub fn parse_poll(body: &str, now: u64) -> PollOutcome {
    let Ok(raw) = serde_json::from_str::<TokenRaw>(body) else {
        return PollOutcome::Failed("Onverwacht antwoord van GitHub tijdens het aanmelden.".into());
    };
    match raw.error.as_deref() {
        Some("authorization_pending") => PollOutcome::Pending,
        Some("slow_down") => PollOutcome::SlowDown(raw.interval.unwrap_or(10).clamp(5, 120)),
        Some("expired_token") => PollOutcome::Expired,
        Some("access_denied") => PollOutcome::Denied,
        Some(other) => PollOutcome::Failed(raw.error_description.clone().unwrap_or_else(|| other.to_string())),
        None => match session_from_raw(&raw, now) {
            Some(session) => PollOutcome::Done(session),
            None => PollOutcome::Failed("GitHub gaf geen toegangstoken.".into()),
        },
    }
}

/// True when the access token is (about to be) expired and must be refreshed first.
pub fn needs_refresh(session: &AppSession, now: u64) -> bool {
    session.expires_at.is_some_and(|at| at <= now + REFRESH_MARGIN_SECS)
}

/// True when a refresh token exists and has not itself expired.
pub fn can_refresh(session: &AppSession, now: u64) -> bool {
    session.refresh_token.is_some() && session.refresh_expires_at.map_or(true, |at| at > now)
}

fn app_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_APP_USER)
        .map_err(|error| format!("De beveiligde sleutelopslag is niet beschikbaar: {error}"))
}

fn load_session() -> Option<AppSession> {
    let raw = app_entry().ok()?.get_password().ok()?;
    serde_json::from_str(&raw).ok()
}

fn store_session(session: &AppSession) -> Result<(), String> {
    let raw = serde_json::to_string(session).map_err(|error| format!("Bewaren mislukt: {error}"))?;
    crate::updater::store_secret(&app_entry()?, &raw)
}

/// Het access-token van de keyless GitHub-sessie, als die er is en nog geldig is.
/// De updater gebruikt het om de anonieme API-limiet te vermijden; het token gaat nooit
/// naar de frontend, SQLite, Git of logboeken.
pub(crate) fn app_token() -> Option<String> {
    let session = load_session()?;
    if needs_refresh(&session, now_secs()) {
        return None;
    }
    Some(session.access_token)
}

pub(crate) fn clear_app_session() -> Result<(), String> {
    match app_entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Afmelden mislukt: {error}")),
    }
}

/// "app" (keyless sign-in), "pat" (legacy pasted key) or "none".
fn session_is_usable(session: &AppSession, now: u64) -> bool {
    !needs_refresh(session, now) || can_refresh(session, now)
}

/// "app" (usable or refreshable keyless session), "pat" (legacy key), "expired" or "none".
pub(crate) fn auth_kind() -> &'static str {
    match load_session() {
        Some(session) if session_is_usable(&session, now_secs()) => "app",
        Some(_) if crate::updater::read_token().is_ok() => "pat",
        Some(_) => "expired",
        None if crate::updater::read_token().is_ok() => "pat",
        None => "none",
    }
}

async fn token_request(body: serde_json::Value) -> Result<String, String> {
    let response = crate::updater::client()?
        .post(ACCESS_TOKEN_URL)
        .header("Accept", "application/json")
        .json(&body)
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("GitHub gaf foutcode {} tijdens het aanmelden.", response.status().as_u16()));
    }
    response.text().await.map_err(|error| format!("Lezen mislukt: {error}"))
}

/// Starts the sign-in: returns the short code the user types at github.com/login/device.
pub(crate) async fn device_start() -> Result<DeviceStart, String> {
    let response = crate::updater::client()?
        .post(DEVICE_CODE_URL)
        .header("Accept", "application/json")
        .json(&serde_json::json!({ "client_id": app_client_id() }))
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    let status = response.status().as_u16();
    let body = response.text().await.map_err(|error| format!("Lezen mislukt: {error}"))?;
    if status >= 500 { return Err(crate::updater::status_message(status)); }
    parse_device_start(&body)
}

/// One poll step (the frontend repeats it at GitHub's interval). On success the session is
/// stored in the keystore and access to the data repository is verified.
pub(crate) async fn device_poll(device_code: &str) -> Result<serde_json::Value, String> {
    if device_code.trim().len() < 8 || device_code.len() > 200 { return Err("Ongeldige aanmeldcode.".into()); }
    let body = token_request(serde_json::json!({
        "client_id": app_client_id(),
        "device_code": device_code,
        "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
    })).await?;
    Ok(match parse_poll(&body, now_secs()) {
        PollOutcome::Pending => serde_json::json!({ "state": "pending" }),
        PollOutcome::SlowDown(interval) => serde_json::json!({ "state": "slow_down", "interval": interval }),
        PollOutcome::Expired => serde_json::json!({ "state": "expired" }),
        PollOutcome::Denied => serde_json::json!({ "state": "denied" }),
        PollOutcome::Failed(message) => return Err(message),
        PollOutcome::Done(session) => {
            let access = check_data_repo_access(&session.access_token).await?;
            store_session(&session)?;
            serde_json::json!({ "state": "done", "access": access })
        }
    })
}

/// Parse the permission field returned by GET /repos/{owner}/{repo}.
/// Read access alone is insufficient because sync writes device and coordination files.
fn repo_token_can_push(body: &serde_json::Value) -> bool {
    body.get("permissions")
        .and_then(|permissions| permissions.get("push"))
        .and_then(serde_json::Value::as_bool)
        .unwrap_or(false)
}

/// The new session must have write access to the private data repo, not merely read access.
async fn check_data_repo_access(token: &str) -> Result<&'static str, String> {
    let response = crate::updater::client()?
        .get(format!("https://api.github.com/repos/{}", repo()))
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    let status = response.status().as_u16();
    if status == 403 || status == 404 {
        return Err("Aangemeld, maar de GitHub App 'The Council Workspace' heeft geen toegang tot the-council-data. Installeer de app op die repo (GitHub → Settings → Applications → Installed GitHub Apps).".into());
    }
    if status != 200 {
        return Err(crate::updater::status_message(status));
    }
    let body: serde_json::Value = response.json().await
        .map_err(|error| format!("GitHub gaf geen geldig repository-permissieantwoord: {error}"))?;
    if !repo_token_can_push(&body) {
        return Err("De GitHub-aanmelding heeft alleen leesrechten op the-council-data. Geef de GitHub App Contents: Read and write en probeer opnieuw.".into());
    }
    Ok("ok")
}

async fn refresh_session(session: &AppSession) -> Result<AppSession, String> {
    let refresh = session.refresh_token.clone().ok_or("Geen vernieuwingssleutel; meld opnieuw aan.")?;
    let body = token_request(serde_json::json!({
        "client_id": app_client_id(),
        "grant_type": "refresh_token",
        "refresh_token": refresh,
    })).await?;
    match parse_poll(&body, now_secs()) {
        PollOutcome::Done(fresh) => Ok(fresh),
        _ => Err("De GitHub-aanmelding kon niet worden vernieuwd. Meld opnieuw aan (Instellingen → Updates en synchronisatie).".into()),
    }
}

/// Token for data sync: a refreshed app session when signed in keylessly, else the legacy PAT.
pub(crate) async fn sync_token() -> Result<String, String> {
    // GitHub refresh tokens are single-use: serialize load, refresh and store so two parallel
    // syncs can never burn the token or lose the session.
    static REFRESH_LOCK: std::sync::OnceLock<tauri::async_runtime::Mutex<()>> = std::sync::OnceLock::new();
    let _guard = REFRESH_LOCK.get_or_init(|| tauri::async_runtime::Mutex::new(())).lock().await;
    let Some(session) = load_session() else {
        return crate::updater::read_token().map_err(|_| "Nog niet aangemeld bij GitHub (Instellingen → Updates en synchronisatie → Aanmelden met GitHub).".to_string());
    };
    let now = now_secs();
    if !needs_refresh(&session, now) {
        return Ok(session.access_token);
    }
    if !can_refresh(&session, now) {
        return crate::updater::read_token().map_err(|_| "De GitHub-aanmelding is verlopen. Meld opnieuw aan (Instellingen → Updates en synchronisatie).".to_string());
    }
    match refresh_session(&session).await {
        Ok(fresh) => {
            store_session(&fresh)?;
            Ok(fresh.access_token)
        }
        Err(error) => {
            // A parallel sync may have just rotated the (single-use) refresh token; use its result.
            match load_session() {
                Some(latest) if !needs_refresh(&latest, now_secs()) => Ok(latest.access_token),
                _ => crate::updater::read_token().map_err(|_| error),
            }
        }
    }
}

/// Reads every device file. Returns an empty list when nothing was synced yet.
#[tauri::command]
pub async fn sync_pull() -> Result<Vec<DeviceSnapshot>, String> {
    let token = sync_token().await?;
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
    let token = sync_token().await?;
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
    let token = sync_token().await?;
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

/// Valideert een GitHub-owner/repo combinatie (alleen owner/repo patroon, geen paden).
fn validate_repo_name(value: &str, label: &str) -> Result<(), String> {
    let v = value.trim();
    if v.is_empty() || v.len() > 200 || v.starts_with('/') || v.contains('\\') || v.contains("..") {
        return Err(format!("Ongeldige {label}: {v}"));
    }
    let parts: Vec<&str> = v.split('/').collect();
    if parts.len() != 2 || parts[0].is_empty() || parts[1].is_empty() {
        return Err(format!("{label} moet owner/repo zijn, bv. eigenaar/repo (kreeg: {v})"));
    }
    for part in &parts {
        if part.chars().any(|c| c.is_control() || c == '"' || c == '\'') {
            return Err(format!("Ongeldige {label}: {v}"));
        }
    }
    Ok(())
}

/// Valideert een map-pad binnen een repo (geen absolute paden, geen traversal).
fn validate_repo_path(value: &str, label: &str) -> Result<(), String> {
    let v = value.trim();
    if v.is_empty() || v.len() > 300 || v.starts_with('/') || v.contains('\\') {
        return Err(format!("Ongeldig {label}: {v}"));
    }
    for part in v.split('/') {
        if part.is_empty() || part == "." || part == ".." {
            return Err(format!("Ongeldig {label}: {v}"));
        }
    }
    Ok(())
}

/// README.md inhoud van een map in een GitHub-repo (alleen lezen, bestaande aanmelding).
/// Geeft lege string als de map of het README-bestand ontbreekt.
#[tauri::command]
pub async fn repo_github_readme(owner: String, repo: String, path: String) -> Result<String, String> {
    validate_repo_name(&owner, "owner")?;
    validate_repo_name(&repo, "repo")?;
    validate_repo_path(&path, "map-pad")?;
    let token = sync_token().await?;
    let client = crate::updater::client()?;
    let readme_path = if path.is_empty() { "README.md".to_string() } else { format!("{path}/README.md") };
    let url = format!("https://api.github.com/repos/{owner}/{repo}/contents/{readme_path}");
    let response = client.get(&url)
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github.raw")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 404 { return Ok(String::new()); }
    if !response.status().is_success() { return Err(sync_status_message(response.status().as_u16())); }
    let content = response.text().await.map_err(|error| format!("README lezen mislukt: {error}"))?;
    Ok(content)
}

/// Laatste commits in een map van een GitHub-repo (alleen lezen).
#[tauri::command]
pub async fn repo_github_commits(owner: String, repo: String, path: String) -> Result<Vec<serde_json::Value>, String> {
    validate_repo_name(&owner, "owner")?;
    validate_repo_name(&repo, "repo")?;
    validate_repo_path(&path, "map-pad")?;
    let token = sync_token().await?;
    let client = crate::updater::client()?;
    let mut url = format!("https://api.github.com/repos/{owner}/{repo}/commits?per_page=5");
    if !path.is_empty() { url.push_str(&format!("&path={path}")); }
    let response = client.get(&url)
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 404 { return Ok(vec![]); }
    if !response.status().is_success() { return Err(sync_status_message(response.status().as_u16())); }
    let commits: Vec<serde_json::Value> = response.json().await.map_err(|error| format!("Commits lezen mislukt: {error}"))?;
    Ok(commits.into_iter().map(|c| {
        serde_json::json!({
            "sha": c.get("sha").and_then(|v| v.as_str()).unwrap_or(""),
            "message": c.get("commit").and_then(|cm| cm.get("message")).and_then(|v| v.as_str()).unwrap_or(""),
            "date": c.get("commit").and_then(|cm| cm.get("author")).and_then(|a| a.get("date")).and_then(|v| v.as_str()).unwrap_or(""),
            "author": c.get("commit").and_then(|cm| cm.get("author")).and_then(|a| a.get("name")).and_then(|v| v.as_str()).unwrap_or(""),
        })
    }).collect())
}

/// Open pull requests van een GitHub-repo (alleen lezen).
#[tauri::command]
pub async fn repo_github_prs(owner: String, repo: String) -> Result<Vec<serde_json::Value>, String> {
    validate_repo_name(&owner, "owner")?;
    validate_repo_name(&repo, "repo")?;
    let token = sync_token().await?;
    let client = crate::updater::client()?;
    let url = format!("https://api.github.com/repos/{owner}/{repo}/pulls?state=open&per_page=10");
    let response = client.get(&url)
        .bearer_auth(&token)
        .header("Accept", "application/vnd.github+json")
        .send().await.map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if response.status().as_u16() == 404 { return Ok(vec![]); }
    if !response.status().is_success() { return Err(sync_status_message(response.status().as_u16())); }
    let prs: Vec<serde_json::Value> = response.json().await.map_err(|error| format!("PR's lezen mislukt: {error}"))?;
    Ok(prs.into_iter().map(|p| {
        serde_json::json!({
            "number": p.get("number").and_then(|v| v.as_u64()).unwrap_or(0),
            "title": p.get("title").and_then(|v| v.as_str()).unwrap_or(""),
            "url": p.get("html_url").and_then(|v| v.as_str()).unwrap_or(""),
            "state": p.get("state").and_then(|v| v.as_str()).unwrap_or("open"),
        })
    }).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repo_access_requires_push_permission_not_just_read_access() {
        assert!(repo_token_can_push(&serde_json::json!({"permissions":{"pull":true,"push":true}})));
        assert!(!repo_token_can_push(&serde_json::json!({"permissions":{"pull":true,"push":false}})));
        assert!(!repo_token_can_push(&serde_json::json!({"permissions":{"pull":true}})));
        assert!(!repo_token_can_push(&serde_json::json!({})));
    }

    #[test]
    fn device_start_is_parsed_and_unsafe_answers_are_rejected() {
        let ok = r#"{"device_code":"3584d83530557fdd1f46af8289938c8ef79f9dc5","user_code":"WDJB-MJHT","verification_uri":"https://github.com/login/device","expires_in":900,"interval":5}"#;
        let start = parse_device_start(ok).unwrap();
        assert_eq!(start.user_code, "WDJB-MJHT");
        assert_eq!(start.interval, 5);
        assert!(parse_device_start(r#"{"error":"device_flow_disabled"}"#).unwrap_err().contains("Enable Device Flow"));
        assert!(parse_device_start("not json").is_err());
        let phishing = r#"{"device_code":"abcdefgh12345678","user_code":"AAAA-BBBB","verification_uri":"https://evil.example/device"}"#;
        assert!(parse_device_start(phishing).is_err(), "alleen github.com-aanmeldadressen zijn toegestaan");
        let wild = r#"{"device_code":"abcdefgh12345678","user_code":"AAAA-BBBB","interval":0,"expires_in":999999}"#;
        let s = parse_device_start(wild).unwrap();
        assert_eq!((s.interval, s.expires_in), (1, 1800));
    }

    #[test]
    fn device_poll_states() {
        assert_eq!(parse_poll(r#"{"error":"authorization_pending"}"#, 0), PollOutcome::Pending);
        assert_eq!(parse_poll(r#"{"error":"slow_down","interval":10}"#, 0), PollOutcome::SlowDown(10));
        assert_eq!(parse_poll(r#"{"error":"expired_token"}"#, 0), PollOutcome::Expired);
        assert_eq!(parse_poll(r#"{"error":"access_denied"}"#, 0), PollOutcome::Denied);
        assert!(matches!(parse_poll(r#"{"error":"incorrect_client_credentials"}"#, 0), PollOutcome::Failed(_)));
        assert!(matches!(parse_poll("{}", 0), PollOutcome::Failed(_)));
        let done = r#"{"access_token":"ghu_abc","expires_in":28800,"refresh_token":"ghr_def","refresh_token_expires_in":15897600,"token_type":"bearer","scope":""}"#;
        assert_eq!(parse_poll(done, 1000), PollOutcome::Done(AppSession {
            access_token: "ghu_abc".into(),
            refresh_token: Some("ghr_def".into()),
            expires_at: Some(1000 + 28800),
            refresh_expires_at: Some(1000 + 15897600),
        }));
        let non_expiring = parse_poll(r#"{"access_token":"ghu_abc","token_type":"bearer"}"#, 5);
        let PollOutcome::Done(session) = non_expiring else { panic!("verwacht Done") };
        assert_eq!(session.expires_at, None);
        assert!(!needs_refresh(&session, u64::MAX / 2), "een token zonder vervaldatum hoeft nooit vernieuwd te worden");
    }

    #[test]
    fn expired_app_session_is_not_reported_usable_without_refresh() {
        let session = AppSession {
            access_token: "ghu_expired".into(),
            refresh_token: Some("ghr_expired".into()),
            expires_at: Some(10_000),
            refresh_expires_at: Some(20_000),
        };
        assert!(session_is_usable(&session, 5_000), "a still-valid access token is usable");
        assert!(session_is_usable(&session, 10_000), "a live refresh token keeps the session usable");
        assert!(!session_is_usable(&session, 20_000), "expired refresh token requires re-authentication");
    }

    #[test]
    fn tokens_refresh_before_they_expire_and_never_with_a_dead_refresh_token() {
        let session = AppSession { access_token: "ghu_a".into(), refresh_token: Some("ghr_a".into()), expires_at: Some(10_000), refresh_expires_at: Some(50_000) };
        assert!(!needs_refresh(&session, 1_000));
        assert!(needs_refresh(&session, 10_000 - REFRESH_MARGIN_SECS), "vernieuw vlak vóór het verloop");
        assert!(needs_refresh(&session, 20_000));
        assert!(can_refresh(&session, 20_000));
        assert!(!can_refresh(&session, 50_000), "verlopen vernieuwingssleutel → opnieuw aanmelden");
        let no_refresh = AppSession { refresh_token: None, ..session.clone() };
        assert!(!can_refresh(&no_refresh, 1));
        let stored: AppSession = serde_json::from_str(&serde_json::to_string(&session).unwrap()).unwrap();
        assert_eq!(stored, session);
    }

    #[test]
    fn app_client_id_is_the_public_app_id() {
        assert!(app_client_id().starts_with("Iv"), "GitHub App client-ID's beginnen met Iv");
        assert!(!app_client_id().contains(' '));
    }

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
