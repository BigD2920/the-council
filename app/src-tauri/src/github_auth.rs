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
    last_poll_at: u64,
}

static DEVICE_FLOW: OnceLock<Mutex<Option<DeviceFlow>>> = OnceLock::new();

fn flow_state() -> &'static Mutex<Option<DeviceFlow>> {
    DEVICE_FLOW.get_or_init(|| Mutex::new(None))
}

fn poll_is_too_early(flow: &DeviceFlow, now: u64) -> bool {
    flow.last_poll_at > 0 && now < flow.last_poll_at.saturating_add(flow.interval)
}

fn valid_user_code(code: &str) -> bool {
    let bytes = code.as_bytes();
    bytes.len() == 9 && bytes[4] == b'-'
        && bytes[..4].iter().all(u8::is_ascii_alphanumeric)
        && bytes[5..].iter().all(u8::is_ascii_alphanumeric)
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
struct RepositoryAccess {
    #[serde(default)]
    permissions: Option<RepositoryPermissions>,
}

#[derive(Deserialize)]
struct RepositoryPermissions {
    push: Option<bool>,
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

async fn validate_data_repository_access(token: &str) -> Result<(), String> {
    let response = http_client()?
        .get("https://api.github.com/repos/BigD2920/the-council-data")
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send().await
        .map_err(|error| format!("Toegang tot de privé-datarepo kon niet worden gecontroleerd: {error}"))?;
    if response.status().as_u16() == 404 {
        return Err("GitHub-aanmelding gelukt, maar de privérepo the-council-data is niet toegankelijk. Installeer de Council GitHub App op alleen deze repo en geef Contents: Read and write.".into());
    }
    if !response.status().is_success() {
        return Err(format!("GitHub-aanmelding gelukt, maar controle van the-council-data faalde (HTTP {}).", response.status()));
    }
    let repository: RepositoryAccess = response.json().await
        .map_err(|_| "GitHub gaf geen geldig toegangsresultaat voor the-council-data terug.".to_string())?;
    if repository.permissions.and_then(|permissions| permissions.push) != Some(true) {
        return Err("De GitHub App heeft geen schrijfrecht op the-council-data. Stel Contents: Read and write in en installeer de app opnieuw.".into());
    }
    Ok(())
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
    read_session().ok().flatten().is_some_and(|session| session.refresh_expires_at > now_unix())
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
            delete_account(SESSION_ACCOUNT)?;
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
            "bad_refresh_token" => {
                delete_account(SESSION_ACCOUNT)?;
                "Je GitHub-vernieuwtoken is verlopen. Meld opnieuw aan.".into()
            },
            _ => format!("GitHub kon de aanmelding niet vernieuwen: {}", payload.error_description.unwrap_or(error)),
        });
    }
    let access = payload.access_token.filter(|value| value.starts_with("ghu_")).ok_or("GitHub stuurde geen geldig toegangstoken terug; meld opnieuw aan.")?;
    let refresh = payload.refresh_token.filter(|value| value.starts_with("ghr_")).ok_or("GitHub stuurde geen geldig vernieuwtoken terug; meld opnieuw aan.")?;
    let access_lifetime = payload.expires_in.filter(|value| *value > 0).ok_or("GitHub gaf geen geldige toegangstoken-vervaltijd terug.")?;
    let refresh_lifetime = payload.refresh_token_expires_in.filter(|value| *value > 0).ok_or("GitHub gaf geen geldige vernieuwtoken-vervaltijd terug.")?;
    let session = OAuthSession {
        access_token: access.clone(),
        refresh_token: refresh,
        access_expires_at: now_unix().saturating_add(access_lifetime),
        refresh_expires_at: now_unix().saturating_add(refresh_lifetime),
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
        ])
        .send().await
        .map_err(|error| format!("GitHub-aanmelding starten mislukt: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("GitHub kon de aanmelding niet starten (HTTP {}).", response.status()));
    }
    let payload: DeviceCodeResponse = response.json().await
        .map_err(|error| format!("GitHub stuurde een ongeldig apparaatcode-antwoord: {error}"))?;
    if payload.device_code.len() != 40 || !valid_user_code(&payload.user_code)
        || payload.verification_uri != "https://github.com/login/device"
        || payload.expires_in == 0 || payload.interval == 0 {
        return Err("GitHub stuurde ongeldige aanmeldgegevens terug.".into());
    }
    let flow = DeviceFlow {
        client_id: id,
        device_code: payload.device_code,
        expires_at: now_unix().saturating_add(payload.expires_in),
        interval: payload.interval.max(5),
        last_poll_at: 0,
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
    let flow = {
        let mut state = flow_state().lock()
            .map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")?;
        let current = state.as_mut().ok_or("Start eerst de GitHub-aanmelding.")?;
        let now = now_unix();
        if poll_is_too_early(current, now) {
            return Ok(DeviceLoginPoll {
                status: "pending".into(),
                interval: current.interval,
                message: "Even wachten voordat GitHub opnieuw wordt gecontroleerd.".into(),
            });
        }
        current.last_poll_at = now;
        current.clone()
    };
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
            ("repository_id", DATA_REPOSITORY_ID),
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
    *flow_state().lock().map_err(|_| "GitHub-aanmeldstatus is tijdelijk niet beschikbaar.")? = None;
    if !access.starts_with("ghu_") {
        return Err("GitHub stuurde geen geldig GitHub App-gebruikertoken terug.".into());
    }
    validate_data_repository_access(&access).await?;
    let refresh = payload.refresh_token.filter(|value| value.starts_with("ghr_")).ok_or("GitHub stuurde geen geldig vernieuwtoken terug. Controleer offline_access in de GitHub App.")?;
    let access_lifetime = payload.expires_in.filter(|value| *value > 0).ok_or("GitHub gaf geen geldige toegangstoken-vervaltijd terug.")?;
    let refresh_lifetime = payload.refresh_token_expires_in.filter(|value| *value > 0).ok_or("GitHub gaf geen geldige vernieuwtoken-vervaltijd terug.")?;
    let session = OAuthSession {
        access_token: access,
        refresh_token: refresh,
        access_expires_at: now_unix().saturating_add(access_lifetime),
        refresh_expires_at: now_unix().saturating_add(refresh_lifetime),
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
    read_session().ok().flatten().is_some_and(|session| session.refresh_expires_at > now_unix())
}

#[tauri::command]
pub fn github_logout() -> Result<(), String> {
    logout()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn device_code_validation_and_poll_interval_are_strict() {
        assert!(valid_user_code("AB12-CD34"));
        assert!(!valid_user_code("AB12CD34"));
        assert!(!valid_user_code("AB12-CD3!"));
        let flow = DeviceFlow { client_id: "public-client-id".into(), device_code: "x".repeat(40), expires_at: 10_000, interval: 5, last_poll_at: 100 };
        assert!(poll_is_too_early(&flow, 104));
        assert!(!poll_is_too_early(&flow, 105));
    }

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
