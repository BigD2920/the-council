//! GitHub App device-flow authentication for the private Council data repository.
//! No client secret or personal access token is embedded. The public Client ID is supplied
//! at build time as GITHUB_APP_CLIENT_ID. The short-lived device code remains in Rust memory;
//! only the user code is returned to the UI. OAuth tokens are stored in the OS keyring.

use serde::{Deserialize, Serialize};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

const DATA_REPOSITORY_ID: &str = "1497792127";
const SERVICE: &str = "the-council";
const SESSION_ACCOUNT: &str = "github-oauth-session";
const LEGACY_PAT_ACCOUNT: &str = "github-token";
const DEVICE_GRANT: &str = "urn:ietf:params:oauth:grant-type:device_code";
const EARLY_REFRESH_SECONDS: u64 = 300;

#[derive(Clone)]
struct DeviceFlow {
    client_id: String,
    device_code: String,
    expires_at: u64,
    interval: u64,
}

static DEVICE_FLOW: OnceLock<Mutex<Option<DeviceFlow>>> = OnceLock::new();

fn flow_state() -> &'static Mutex<Option<DeviceFlow>> {
    DEVICE_FLOW.get_or_init(|| Mutex::new(None))
}

fn now_unix() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
}

fn client_id() -> Result<String, String> {
    option_env!("GITHUB_APP_CLIENT_ID")
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .ok_or_else(|| "GitHub-aanmelding is nog niet geconfigureerd. De eigenaar moet eerst een GitHub App registreren en GITHUB_APP_CLIENT_ID instellen.".into())
}

fn credential(account: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, account)
        .map_err(|error| format!("Beveiligde sleutelopslag is niet beschikbaar: {error}"))
}

#[derive(Clone, Serialize, Deserialize)]
struct OAuthSession {
    access_token: String,
    refresh_token: String,
    access_expires_at: u64,
    refresh_expires_at: u64,
}

impl std::fmt::Debug for OAuthSession {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("OAuthSession")
            .field("access_token", &"<redacted>")
            .field("refresh_token", &"<redacted>")
            .field("access_expires_at", &self.access_expires_at)
            .field("refresh_expires_at", &self.refresh_expires_at)
            .finish()
    }
}

#[derive(Deserialize)]
struct DeviceCodeResponse {
    device_code: String,
    user_code: String,
    verification_uri: String,
    expires_in: u64,
    interval: u64,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    refresh_token_expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Serialize)]
pub struct DeviceLoginStart {
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
    pub interval: u64,
}

#[derive(Serialize)]
pub struct DeviceLoginPoll {
    pub status: String,
    pub interval: u64,
    pub message: String,
}

fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(10))
        .timeout(std::time::Duration::from_secs(20))
        .user_agent("the-council")
        .build()
        .map_err(|error| format!("GitHub-aanmeldclient kon niet starten: {error}"))
}

fn read_session() -> Result<Option<OAuthSession>, String> {
    match credential(SESSION_ACCOUNT)?.get_password() {
        Ok(value) => serde_json::from_str(&value)
            .map(Some)
            .map_err(|_| "De opgeslagen GitHub-aanmeldsessie is ongeldig. Meld opnieuw aan.".into()),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("GitHub-aanmeldsessie kon niet worden gelezen: {error}")),
    }
}

fn save_session(session: &OAuthSession) -> Result<(), String> {
    let json = serde_json::to_string(session)
        .map_err(|error| format!("GitHub-aanmeldsessie kon niet worden gecodeerd: {error}"))?;
    credential(SESSION_ACCOUNT)?.set_password(&json)
        .map_err(|error| format!("GitHub-aanmeldsessie veilig opslaan mislukt: {error}"))
}

fn delete_account(account: &str) -> Result<(), String> {
    match credential(account)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("GitHub-aanmeldgegevens verwijderen mislukt: {error}")),
    }
}

pub fn has_token() -> bool {
    read_session().ok().flatten().is_some()
        || credential(LEGACY_PAT_ACCOUNT).and_then(|entry| entry.get_password().map_err(|e| e.to_string())).is_ok()
}

pub fn logout() -> Result<(), String> {
    delete_account(SESSION_ACCOUNT)?;
    delete_account(LEGACY_PAT_ACCOUNT)
}

pub async fn access_token() -> Result<String, String> {
    if let Some(session) = read_session()? {
        if session.access_expires_at > now_unix().saturating_add(EARLY_REFRESH_SECONDS) {
            return Ok(session.access_token);
        }
        if session.refresh_expires_at <= now_unix() {
            return Err("Je GitHub-aanmelding is verlopen. Meld opnieuw aan via GitHub.".into());
        }
        return refresh_session(session).await;
    }

    credential(LEGACY_PAT_ACCOUNT)?
        .get_password()
        .map_err(|_| "Nog niet aangemeld bij GitHub. Kies 'Aanmelden met GitHub' in Instellingen.".into())
}

async fn refresh_session(old: OAuthSession) -> Result<String, String> {
    let id = client_id()?;
    let response = http_client()?
        .post("https://github.com/login/oauth/access_token")
        .header("Accept", "application/json")
        .form(&[
            ("client_id", id.as_str()),
            ("grant_type", "refresh_token"),
            ("refresh_token", old.refresh_token.as_str()),
        ])
        .send().await
        .map_err(|error| format!("GitHub-aanmelding vernieuwen mislukt: {error}"))?;
    let payload: TokenResponse = response.json().await
        .map_err(|error| format!("GitHub stuurde een ongeldig vernieuwingsantwoord: {error}"))?;
    if let Some(error) = payload.error {
        return Err(match error.as_str() {
            "bad_refresh_token" => "Je GitHub-vernieuwtoken is verlopen. Meld opnieuw aan.".into(),
            _ => format!("GitHub kon de aanmelding niet vernieuwen: {}", payload.error_description.unwrap_or(error)),
        });
    }
    let access = payload.access_token.ok_or("GitHub stuurde geen toegangstoken terug.")?;
    let refresh = payload.refresh_token.ok_or("GitHub stuurde geen vernieuwtoken terug; meld opnieuw aan.")?;
    let session = OAuthSession {
        access_token: access.clone(),
        refresh_token: refresh,
        access_expires_at: now_unix().saturating_add(payload.expires_in.unwrap_or(28_800)),
        refresh_expires_at: now_unix().saturating_add(payload.refresh_token_expires_in.unwrap_or(15_897_600)),
    };
    save_session(&session)?;
    Ok(access)
}

#[tauri::command]
pub async fn github_login_start() -> Result<DeviceLoginStart, String> {
    let id = client_id()?;
    let response = http_client()?
        .post("https://github.com/login/device/code")
        .header("Accept", "application/json")
        .form(&[
            ("client_id", id.as_str()),
            ("scope", "offline_access"),
            ("repository_id", DATA_REPOSITORY_ID),
        ])
        .send().await
        .map_err(|error| format!("GitHub-aanmelding starten mislukt: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("GitHub kon de aanmelding niet starten (HTTP {}).", response.status()));
    }
    let payload: DeviceCodeResponse = response.json().await
        .map_err(|error| format!("GitHub stuurde een ongeldig apparaatcode-antwoord: {error}"))?;
    if payload.device_code.is_empty() || payload.user_code.is_empty()
        || payload.verification_uri != "https://github.com/login/device"
        || payload.expires_in == 0 || payload.interval == 0 {
        return Err("GitHub stuurde ongeldige aanmeldgegevens terug.".into());
    }
    let flow = DeviceFlow {
        client_id: id,
        device_code: payload.device_code,
        expires_at: now_unix().saturating_add(payload.expires_in),
        interval: payload.interval.max(5),
    };
    *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = Some(flow);
    Ok(DeviceLoginStart {
        user_code: payload.user_code,
        verification_uri: payload.verification_uri,
        expires_in: payload.expires_in,
        interval: payload.interval.max(5),
    })
}

#[tauri::command]
pub async fn github_login_poll() -> Result<DeviceLoginPoll, String> {
    let flow = flow_state().lock()
        .map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")?
        .clone()
        .ok_or("Start eerst de GitHub-aanmelding.")?;
    if flow.expires_at <= now_unix() {
        *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
        return Err("De tijdelijke GitHub-code is verlopen. Start de aanmelding opnieuw.".into());
    }
    let response = http_client()?
        .post("https://github.com/login/oauth/access_token")
        .header("Accept", "application/json")
        .form(&[
            ("client_id", flow.client_id.as_str()),
            ("device_code", flow.device_code.as_str()),
            ("grant_type", DEVICE_GRANT),
        ])
        .send().await
        .map_err(|error| format!("GitHub-aanmelding controleren mislukt: {error}"))?;
    let payload: TokenResponse = response.json().await
        .map_err(|error| format!("GitHub stuurde een ongeldig aanmeldantwoord: {error}"))?;
    if let Some(error) = payload.error {
        return match error.as_str() {
            "authorization_pending" => Ok(DeviceLoginPoll { status: "pending".into(), interval: flow.interval, message: "Wacht op bevestiging in GitHub.".into() }),
            "slow_down" => {
                let interval = flow.interval.saturating_add(5);
                if let Ok(mut state) = flow_state().lock() {
                    if let Some(current) = state.as_mut() { current.interval = interval; }
                }
                Ok(DeviceLoginPoll { status: "pending".into(), interval, message: "GitHub vraagt om iets trager te controleren.".into() })
            }
            "expired_token" => {
                *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
                Err("De tijdelijke GitHub-code is verlopen. Start de aanmelding opnieuw.".into())
            }
            "access_denied" => {
                *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
                Err("Je hebt de GitHub-aanmelding geannuleerd.".into())
            }
            "device_flow_disabled" => Err("Device Flow staat nog niet aan in de GitHub App-instellingen.".into()),
            _ => Err(format!("GitHub-aanmelding mislukt: {}", payload.error_description.unwrap_or(error))),
        };
    }
    let access = payload.access_token.ok_or("GitHub stuurde geen toegangstoken terug.")?;
    let refresh = payload.refresh_token.ok_or("GitHub stuurde geen vernieuwtoken terug. Controleer offline_access in de GitHub App.")?;
    let session = OAuthSession {
        access_token: access,
        refresh_token: refresh,
        access_expires_at: now_unix().saturating_add(payload.expires_in.unwrap_or(28_800)),
        refresh_expires_at: now_unix().saturating_add(payload.refresh_token_expires_in.unwrap_or(15_897_600)),
    };
    save_session(&session)?;
    *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
    Ok(DeviceLoginPoll { status: "authorized".into(), interval: flow.interval, message: "Je bent veilig aangemeld bij GitHub.".into() })
}

#[tauri::command]
pub fn github_login_cancel() -> Result<(), String> {
    *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
    Ok(())
}

#[tauri::command]
pub fn github_auth_status() -> bool {
    has_token()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn early_refresh_window_is_bounded() {
        let now = 1_000;
        assert!(1_299 <= now + EARLY_REFRESH_SECONDS);
        assert!(1_301 > now + EARLY_REFRESH_SECONDS);
    }

    #[test]
    fn repository_scope_is_only_the_private_data_repo() {
        assert_eq!(DATA_REPOSITORY_ID, "1497792127");
        assert_ne!(DATA_REPOSITORY_ID, "");
    }

    #[test]
    fn oauth_session_serializes_without_debugging_secrets() {
        let session = OAuthSession {
            access_token: "ghu_access".into(),
            refresh_token: "ghr_refresh".into(),
            access_expires_at: 100,
            refresh_expires_at: 200,
        };
        let encoded = serde_json::to_string(&session).unwrap();
        assert!(encoded.contains("ghu_access"));
        assert!(!format!("{:?}", session).contains("ghu_access"));
    }
}
