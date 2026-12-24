//! Automatic updates with authenticated release manifests.
//!
//! * BigD2920/the-council is PUBLIC. Release metadata is first requested with the existing
//!   GitHub sign-in (if any) to avoid the small anonymous rate limit, and ALWAYS falls back
//!   to an anonymous request: an expired or revoked key can never block an update.
//! * The separate private data repository uses the keyless GitHub App sign-in (or the
//!   legacy pasted key) from sync.rs; tokens are never copied into SQLite, the frontend,
//!   Git or release artifacts.
//! * The release workflow signs SHA256SUMS.txt with Ed25519; the public key is embedded at build time.
//! * The updater verifies the signature and installer hash, backs up SQLite,
//!   waits for the installer exit code, and restarts only after success.

use base64::Engine;
use ed25519_dalek::{Signature, VerifyingKey};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::Emitter;

const REPO: &str = "BigD2920/the-council";
const KEYRING_SERVICE: &str = "the-council";
const KEYRING_USER: &str = "github-token";
const MAX_INSTALLER_BYTES: usize = 400 * 1024 * 1024;
const SIGNATURE_ASSET: &str = "SHA256SUMS.txt.sig";

#[derive(Serialize)]
pub struct UpdateStatus {
    pub current: String,
    /// True when ANY sync credential exists (keyless sign-in or legacy pasted key).
    pub has_token: bool,
    /// "app" = keyless GitHub sign-in, "pat" = legacy pasted key, "none".
    pub auth_kind: String,
    /// True when the running platform can install updates itself (Windows only).
    pub can_self_update: bool,
}

#[derive(Serialize)]
pub struct UpdateInfo {
    pub current: String,
    pub latest: String,
    pub available: bool,
    pub notes: String,
    pub channel: String,
    pub prerelease: bool,
}

#[derive(Deserialize, Clone)]
struct Release {
    tag_name: String,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    assets: Vec<Asset>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
}

#[derive(Deserialize, Clone)]
struct Asset {
    id: u64,
    name: String,
    #[serde(default)]
    size: u64,
}

/// Updatekanaal: `Stable` (standaard, alleen definitieve releases) of `Test` (ziet beide).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UpdateChannel {
    Stable,
    Test,
}

impl UpdateChannel {
    pub fn as_str(&self) -> &'static str {
        match self {
            UpdateChannel::Stable => "stable",
            UpdateChannel::Test => "test",
        }
    }
}

pub fn parse_channel(input: Option<&str>) -> UpdateChannel {
    match input.map(|value| value.trim().to_ascii_lowercase()).as_deref() {
        Some("test") => UpdateChannel::Test,
        _ => UpdateChannel::Stable,
    }
}

/// Kiest de hoogste geldige release voor het gekozen kanaal.
/// Concepten en ongeldige tags worden altijd overgeslagen; `Stable` slaat ook testversies over.
fn pick_latest_release<'a>(releases: &'a [Release], channel: UpdateChannel) -> Option<&'a Release> {
    releases
        .iter()
        .filter(|release| !release.draft && valid_release_tag(&release.tag_name))
        .filter(|release| channel == UpdateChannel::Test || !release.prerelease)
        .filter_map(|release| parse_version(&release.tag_name).map(|version| (version, release)))
        .max_by(|left, right| left.0.cmp(&right.0))
        .map(|(_, release)| release)
}

/// Geeft alleen een updatekandidaat terug als die strikt nieuwer is dan `current`.
#[cfg_attr(not(test), allow(dead_code))]
fn pick_available_update<'a>(releases: &'a [Release], current: &str, channel: UpdateChannel) -> Option<&'a Release> {
    let candidate = pick_latest_release(releases, channel)?;
    is_newer(&candidate.tag_name, current).then_some(candidate)
}

pub fn validate_token(token: &str) -> Result<String, String> {
    let token = token.trim();
    let shape_ok = (token.starts_with("github_pat_") || token.starts_with("ghp_"))
        && token.len() >= 30
        && token.len() <= 300
        && token.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    if shape_ok {
        Ok(token.to_string())
    } else {
        Err("Dit lijkt geen GitHub-sleutel. Hij begint met github_pat_ (of ghp_).".into())
    }
}

/// "v0.2.15" -> (0, 2, 15)
pub fn parse_version(text: &str) -> Option<(u64, u64, u64)> {
    let core = text.trim().trim_start_matches('v').split(['-', '+']).next()?;
    let mut parts = core.split('.').map(|p| p.parse::<u64>().ok());
    let v = (parts.next()??, parts.next()??, parts.next()??);
    if parts.next().is_some() {
        return None;
    }
    Some(v)
}

pub fn is_newer(latest: &str, current: &str) -> bool {
    match (parse_version(latest), parse_version(current)) {
        (Some(l), Some(c)) => l > c,
        _ => false,
    }
}

fn valid_release_tag(tag: &str) -> bool {
    let Some(version) = tag.strip_prefix('v') else { return false };
    !version.is_empty()
        && version.chars().all(|c| c.is_ascii_digit() || c == '.')
        && parse_version(tag).is_some()
}

/// MSI installs live under Program Files; NSIS installs per user (AppData).
pub fn installer_kind(exe_path: &str) -> &'static str {
    if exe_path.to_lowercase().contains("program files") { "msi" } else { "nsis" }
}

pub fn pick_asset_name<'a>(names: &[&'a str], kind: &str) -> Option<&'a str> {
    names.iter().copied().find(|n| {
        let n = n.to_lowercase();
        if kind == "msi" { n.ends_with(".msi") } else { n.ends_with("-setup.exe") }
    })
}

/// Line format of `sha256sum`: "<64 hex>  <name>" (also accepts "*<name>").
/// File names may contain spaces; GitHub stores spaces in asset names as dots,
/// so both spellings match.
pub fn checksum_for(sums: &str, name: &str) -> Option<String> {
    let norm = |n: &str| n.trim().trim_start_matches('*').replace(' ', ".");
    let wanted = norm(name);
    sums.lines().find_map(|line| {
        let line = line.trim();
        let (hash, file) = line.split_once(char::is_whitespace)?;
        (norm(file) == wanted && hash.len() == 64 && hash.chars().all(|c| c.is_ascii_hexdigit())).then(|| hash.to_lowercase())
    })
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

/// Verify the manifest with the Ed25519 public key embedded at build time.
/// Missing or malformed configuration is a hard failure: no unsigned update is installed.
fn verify_manifest_signature_with_key(manifest: &[u8], signature_b64: &str, public_key_b64: &str) -> Result<(), String> {
    let key = base64::engine::general_purpose::STANDARD.decode(public_key_b64.trim())
        .map_err(|_| "De publieke updatesleutel is ongeldig.".to_string())?;
    let key_bytes: [u8; 32] = key.try_into()
        .map_err(|_| "De publieke updatesleutel moet 32 bytes bevatten.".to_string())?;
    let verifying_key = VerifyingKey::from_bytes(&key_bytes)
        .map_err(|_| "De publieke updatesleutel kon niet worden gelezen.".to_string())?;
    let signature_bytes = base64::engine::general_purpose::STANDARD.decode(signature_b64.trim())
        .map_err(|_| "De releasehandtekening is ongeldig gecodeerd.".to_string())?;
    let signature = Signature::from_slice(&signature_bytes)
        .map_err(|_| "De releasehandtekening heeft een ongeldige lengte.".to_string())?;
    verifying_key.verify_strict(manifest, &signature)
        .map_err(|_| "De releasehandtekening klopt niet. Er wordt niets geïnstalleerd.".to_string())
}

fn verify_manifest_signature(manifest: &[u8], signature_b64: &str) -> Result<(), String> {
    let public_key = option_env!("UPDATE_SIGNING_PUBLIC_KEY")
        .ok_or_else(|| "Beveiligde updates zijn nog niet geconfigureerd. Installeer voorlopig geen update; de beheerder moet eerst de ondertekeningssleutel instellen.".to_string())?;
    verify_manifest_signature_with_key(manifest, signature_b64, public_key)
}

fn safe_asset_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= 180
        && name.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        && !name.contains("..")
}

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|error| format!("Windows Referentiebeheer is niet beschikbaar: {error}"))
}

/// Duidelijke uitleg bij een fout van de OS-sleutelopslag.
pub(crate) fn storage_error(message: &str) -> String {
    if message.contains("code 8") {
        format!("Bewaren mislukt: {message}. Windows Referentiebeheer kon het geheim niet opslaan. Controleer of de dienst 'Credential Manager' draait en verwijder oude The Council-inloggegevens via Configuratiescherm → Referentiebeheer.")
    } else {
        format!("Bewaren mislukt: {message}")
    }
}

/// Bewaart een geheim in de OS-opslag. Windows kan het vervangen van een bestaand geheim
/// weigeren (fout 8); dan wordt het oude geheim eerst verwijderd en één keer opnieuw geprobeerd.
pub(crate) fn store_secret(entry: &keyring::Entry, value: &str) -> Result<(), String> {
    if entry.set_password(value).is_ok() {
        return Ok(());
    }
    let _ = entry.delete_credential();
    entry.set_password(value).map_err(|error| storage_error(&error.to_string()))
}

pub(crate) fn read_token() -> Result<String, String> {
    entry()?
        .get_password()
        .map_err(|_| "Nog geen GitHub-sleutel bewaard (Instellingen → Updates en synchronisatie).".to_string())
}

pub(crate) fn client() -> Result<reqwest::Client, String> {
    // reqwest drops the Authorization header when a redirect goes to another host
    // (release downloads redirect to GitHub's file storage).
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(600))
        .user_agent("the-council-updater")
        .build()
        .map_err(|error| format!("Update-client kon niet starten: {error}"))
}

pub(crate) fn status_message(status: u16) -> String {
    match status {
        401 => "GitHub heeft de openbare release-aanvraag geweigerd. Probeer later opnieuw.".into(),
        403 => "GitHub beperkt de openbare release-aanvraag. Probeer later opnieuw.".into(),
        404 => "Er is nog geen stabiele release beschikbaar. De beveiligde eerste versie moet eerst handmatig worden geïnstalleerd.".into(),
        other => format!("GitHub gaf foutcode {other}."),
    }
}

/// Bestaande GitHub-aanmelding (keyless app-sessie of oude sleutel), als die er is.
fn github_token() -> Option<String> {
    crate::sync::app_token().or_else(|| read_token().ok())
}

async fn api_request(url: &str, token: Option<&str>) -> Result<reqwest::Response, String> {
    let mut request = client()?
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    if let Some(token) = token {
        request = request.bearer_auth(token);
    }
    request
        .send()
        .await
        .map_err(|error| format!("Geen verbinding met GitHub: {error}"))
}

async fn release_request(token: Option<&str>) -> Result<reqwest::Response, String> {
    api_request(&format!("https://api.github.com/repos/{REPO}/releases/latest"), token).await
}

/// Haalt de nieuwste releases op (maximaal 30) om een eerdere versie te kunnen terugrollen.
async fn list_releases() -> Result<Vec<Release>, String> {
    let url = format!("https://api.github.com/repos/{REPO}/releases?per_page=30");
    // Eerst met de bestaande GitHub-aanmelding (hogere limiet), daarna altijd anoniem.
    let token = github_token();
    let mut response = api_request(&url, token.as_deref()).await?;
    if !response.status().is_success() && token.is_some() && matches!(response.status().as_u16(), 401 | 403) {
        response = api_request(&url, None).await?;
    }
    if !response.status().is_success() {
        return Err(rate_limit_message(&response, now_secs())
            .unwrap_or_else(|| status_message(response.status().as_u16())));
    }
    response.json::<Vec<Release>>().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))
}

/// Vriendelijke uitleg met wachttijd als GitHub de anonieme limiet meldt; anders None.
pub(crate) fn rate_limit_text(remaining: Option<&str>, reset: Option<&str>, now: u64) -> Option<String> {
    if remaining != Some("0") {
        return None;
    }
    let reset = reset?.parse::<u64>().ok()?;
    let minutes = (reset.saturating_sub(now) + 59) / 60;
    Some(if minutes > 1 {
        format!("GitHub-limiet bereikt. Probeer opnieuw over ongeveer {minutes} minuten, of meld je aan bij GitHub onderaan bij synchronisatie (dat verhoogt de limiet).")
    } else {
        "GitHub-limiet bereikt. Probeer over een minuut opnieuw.".to_string()
    })
}

fn rate_limit_message(response: &reqwest::Response, now: u64) -> Option<String> {
    let header = |name: &str| response.headers().get(name).and_then(|value| value.to_str().ok());
    rate_limit_text(header("x-ratelimit-remaining"), header("x-ratelimit-reset"), now)
}

fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

/// Hoe lang een mislukte of niet-doorgekomen installatiepoging van dezelfde versie telt.
const ATTEMPT_WINDOW_SECS: u64 = 6 * 60 * 60;

fn attempt_marker_path() -> std::path::PathBuf {
    std::env::temp_dir().join("the-council-update-attempt.txt")
}

/// Voorkomt een update-lus: herstart de app na een installatie nog steeds op de oude versie,
/// dan wordt dezelfde versie niet meteen opnieuw gedownload en geïnstalleerd.
pub fn same_update_recently_attempted(marker: &str, target_tag: &str, now: u64, window_secs: u64) -> bool {
    let mut parts = marker.split_whitespace();
    let Some(tag) = parts.next() else { return false };
    let Some(at) = parts.next().and_then(|value| value.parse::<u64>().ok()) else { return false };
    tag == target_tag && now.saturating_sub(at) < window_secs
}

fn recently_attempted(tag: &str) -> bool {
    let marker = std::fs::read_to_string(attempt_marker_path()).unwrap_or_default();
    same_update_recently_attempted(&marker, tag, now_secs(), ATTEMPT_WINDOW_SECS)
}

fn remember_attempt(tag: &str) {
    let _ = std::fs::write(attempt_marker_path(), format!("{tag} {}", now_secs()));
}

async fn latest_release() -> Result<Release, String> {
    // Eerst met de bestaande GitHub-aanmelding (hogere limiet), daarna altijd anoniem:
    // een verlopen of geweigerde sleutel mag een update nooit blokkeren.
    let token = github_token();
    let mut response = release_request(token.as_deref()).await?;
    if !response.status().is_success() && token.is_some() && matches!(response.status().as_u16(), 401 | 403) {
        response = release_request(None).await?;
    }
    if !response.status().is_success() {
        return Err(rate_limit_message(&response, now_secs())
            .unwrap_or_else(|| status_message(response.status().as_u16())));
    }
    let release = response.json::<Release>().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))?;
    if release.draft || release.prerelease || !valid_release_tag(&release.tag_name) {
        return Err("GitHub-release is geen geldige stabiele versie; update geweigerd.".into());
    }
    Ok(release)
}

async fn latest_release_for_channel(channel: UpdateChannel) -> Result<Release, String> {
    match channel {
        UpdateChannel::Stable => latest_release().await,
        UpdateChannel::Test => {
            let releases = list_releases().await?;
            pick_latest_release(&releases, UpdateChannel::Test)
                .cloned()
                .ok_or_else(|| "Er is nog geen release beschikbaar op het testkanaal.".to_string())
        }
    }
}

#[derive(Clone, serde::Serialize)]
struct DownloadProgress {
    asset: String,
    downloaded: u64,
    total: u64,
}

/// Downloadt een release-bestand in stukken en meldt de voortgang aan de UI,
/// zodat een langzame of vastgelopen download zichtbaar is in het balkje rechtsboven.
async fn download_asset(asset: &Asset, app: &tauri::AppHandle) -> Result<Vec<u8>, String> {
    if asset.size as usize > MAX_INSTALLER_BYTES {
        return Err(format!("{} is te groot.", asset.name));
    }
    if !safe_asset_name(&asset.name) {
        return Err("De release bevat een onveilige bestandsnaam; update geweigerd.".into());
    }
    let response = client()?
        .get(format!("https://api.github.com/repos/{REPO}/releases/assets/{}", asset.id))
        .header("Accept", "application/octet-stream")
        .send()
        .await
        .map_err(|error| format!("Download van {} mislukt: {error}", asset.name))?;
    if !response.status().is_success() {
        return Err(status_message(response.status().as_u16()));
    }
    if response.content_length().is_some_and(|length| length > MAX_INSTALLER_BYTES as u64) {
        return Err(format!("{} is te groot.", asset.name));
    }
    let total = response.content_length().unwrap_or(asset.size);
    let mut stream = response;
    let mut bytes: Vec<u8> = Vec::new();
    let mut downloaded: u64 = 0;
    while let Some(chunk) = stream.chunk().await.map_err(|error| format!("Download van {} mislukt: {error}", asset.name))? {
        downloaded += chunk.len() as u64;
        if downloaded > MAX_INSTALLER_BYTES as u64 {
            return Err(format!("{} is te groot.", asset.name));
        }
        bytes.extend_from_slice(&chunk);
        let _ = app.emit("update-download", DownloadProgress { asset: asset.name.clone(), downloaded, total });
    }
    Ok(bytes)
}

fn current_version(app: &tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub fn update_status(app: tauri::AppHandle) -> UpdateStatus {
    let auth_kind = crate::sync::auth_kind();
    let has_token = matches!(auth_kind, "app" | "pat");
    UpdateStatus {
        current: current_version(&app),
        has_token,
        auth_kind: auth_kind.to_string(),
        can_self_update: cfg!(windows),
    }
}

/// Credential command for data sync. Without `mode` it stores a legacy pasted key (unchanged
/// contract). `mode = "device_start"` begins the keyless GitHub sign-in and returns the code to
/// show; `mode = "device_poll"` (with `token` = device code) performs one poll step. Kept on this
/// existing command so no new handler has to be registered in the shared lib.rs.
#[tauri::command]
pub async fn update_save_token(token: String, mode: Option<String>) -> Result<serde_json::Value, String> {
    match mode.as_deref() {
        None | Some("") | Some("pat") => {
            let token = validate_token(&token)?;
            store_secret(&entry()?, &token)?;
            Ok(serde_json::Value::Null)
        }
        Some("device_start") => {
            let start = crate::sync::device_start().await?;
            serde_json::to_value(start).map_err(|error| error.to_string())
        }
        Some("device_poll") => crate::sync::device_poll(&token).await,
        Some(_) => Err("Onbekende aanmeldmodus.".into()),
    }
}

/// Signs out: removes the keyless session AND any legacy pasted key (never touches updates).
#[tauri::command]
pub fn update_delete_token() -> Result<(), String> {
    // Try both stores so one failure never leaves the other credential behind.
    let app = crate::sync::clear_app_session();
    let pat = match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Verwijderen mislukt: {error}")),
    };
    app.and(pat)
}

#[tauri::command]
pub async fn update_check(app: tauri::AppHandle, channel: Option<String>) -> Result<UpdateInfo, String> {
    let ch = parse_channel(channel.as_deref());
    let release = latest_release_for_channel(ch).await?;
    let current = current_version(&app);
    Ok(UpdateInfo {
        available: is_newer(&release.tag_name, &current),
        latest: release.tag_name.trim_start_matches('v').to_string(),
        notes: release.body.unwrap_or_default().chars().take(2000).collect(),
        current,
        channel: ch.as_str().to_string(),
        prerelease: release.prerelease,
    })
}

/// Downloads and verifies the newest installer, starts it silently once the app
/// has closed and then restarts The Council. Exits the app on success.
/// Kiest de nieuwste stabiele release die ouder is dan `current`: de versie om naar terug te rollen.
/// Concepten, pre-releases en ongeldige tags worden overgeslagen.
fn pick_rollback_release<'a>(releases: &'a [Release], current: &str) -> Option<&'a Release> {
    let current_version = parse_version(current)?;
    releases
        .iter()
        .filter(|release| !release.draft && !release.prerelease && valid_release_tag(&release.tag_name))
        .filter_map(|release| parse_version(&release.tag_name).map(|version| (version, release)))
        .filter(|(version, _)| *version < current_version)
        .max_by(|left, right| left.0.cmp(&right.0))
        .map(|(_, release)| release)
}

/// Downloadt en verifieert de passende installer van `release` (Ed25519-handtekening op
/// SHA256SUMS.txt + SHA-256 van het bestand), maakt een databaseback-up, start de stille
/// installatie en sluit de app. Geeft het pad van de back-up terug.
async fn install_release(app: &tauri::AppHandle, release: &Release, backup_label: &str) -> Result<String, String> {
    let exe = std::env::current_exe().map_err(|error| format!("Programmapad onbekend: {error}"))?;
    let kind = installer_kind(&exe.to_string_lossy());
    let names: Vec<&str> = release.assets.iter().map(|a| a.name.as_str()).collect();
    let matching: Vec<&str> = names.iter().copied().filter(|n| {
        if kind == "msi" { n.to_ascii_lowercase().ends_with(".msi") } else { n.to_ascii_lowercase().ends_with("-setup.exe") }
    }).collect();
    if matching.len() != 1 {
        return Err("De release moet precies één passend installatiebestand bevatten; update geweigerd.".into());
    }
    let name = pick_asset_name(&names, kind).ok_or("De release bevat geen passend installatiebestand.")?.to_string();
    let installer = release.assets.iter().find(|a| a.name == name).cloned().ok_or("Installatiebestand ontbreekt.")?;
    let sums_asset = release.assets.iter().find(|a| a.name == "SHA256SUMS.txt").cloned().ok_or("De release mist SHA256SUMS.txt; update geweigerd.")?;
    let sig_asset = release.assets.iter().find(|a| a.name == SIGNATURE_ASSET).cloned().ok_or("De release mist de cryptografische handtekening; update geweigerd.")?;
    let sums_bytes = download_asset(&sums_asset, app).await?;
    let signature = String::from_utf8(download_asset(&sig_asset, app).await?).map_err(|_| "Releasehandtekening is ongeldig.")?;
    verify_manifest_signature(&sums_bytes, &signature)?;
    let sums = String::from_utf8(sums_bytes).map_err(|_| "SHA256SUMS.txt is ongeldig.")?;
    let expected = checksum_for(&sums, &name).ok_or("Geen controlegetal voor het installatiebestand; update geweigerd.")?;
    let bytes = download_asset(&installer, app).await?;
    if sha256_hex(&bytes) != expected {
        return Err("Controlegetal klopt niet; het bestand is niet geïnstalleerd.".into());
    }
    let version = release.tag_name.trim_start_matches('v');
    let backup = crate::backup_state_database(app, &format!("{backup_label}-{version}"))?;
    let dir = std::env::temp_dir().join(format!("the-council-update-{version}"));
    std::fs::create_dir_all(&dir).map_err(|error| format!("Tijdelijke map mislukt: {error}"))?;
    let installer_path = dir.join(&name);
    std::fs::write(&installer_path, &bytes).map_err(|error| format!("Opslaan mislukt: {error}"))?;
    let script_path = dir.join("update.ps1");
    let ps_quote = |value: &str| format!("'{}'", value.replace('\'', "''"));
    let log_path = dir.join("update.log");
    let install_command = if kind == "msi" {
        " $p = Start-Process -FilePath 'msiexec.exe' -ArgumentList @('/i', $installer, '/passive', '/norestart') -Wait -PassThru "
    } else {
        " $p = Start-Process -FilePath $installer -ArgumentList '/S' -Wait -PassThru "
    };
    let script = format!(
        "$ErrorActionPreference = 'Stop'\n$processId = {}\n$installer = {}\n$exe = {}\n$log = {}\ntry {{\n  Wait-Process -Id $processId -ErrorAction SilentlyContinue\n  {}\n  if ($p.ExitCode -notin @(0, 3010)) {{ throw ('Installer exitcode: ' + $p.ExitCode) }}\n  Start-Process -FilePath $exe\n}} catch {{ Add-Content -LiteralPath $log -Value $_; exit 1 }}\n",
        std::process::id(), ps_quote(&installer_path.to_string_lossy()), ps_quote(&exe.to_string_lossy()),
        ps_quote(&log_path.to_string_lossy()), install_command
    );
    std::fs::write(&script_path, script).map_err(|error| format!("Updatescript mislukt: {error}"))?;
    remember_attempt(&release.tag_name);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File"])
            .arg(&script_path)
            .creation_flags(0x0800_0000)
            .spawn().map_err(|error| format!("Installatie starten mislukt: {error}"))?;
    }
    #[cfg(not(windows))]
    return Err("Automatische installatie is momenteel alleen beschikbaar op Windows.".into());
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(800));
        handle.exit(0);
    });
    Ok(backup)
}

#[tauri::command]
pub async fn update_install(app: tauri::AppHandle, channel: Option<String>) -> Result<String, String> {
    let ch = parse_channel(channel.as_deref());
    let release = latest_release_for_channel(ch).await?;
    let current = current_version(&app);
    if !is_newer(&release.tag_name, &current) {
        return Ok(format!("Je hebt al de nieuwste versie ({current})."));
    }
    if recently_attempted(&release.tag_name) {
        return Err(format!(
            "Update naar {} is kort geleden al geprobeerd, maar de app draait nog op {current}. De app wacht even en probeert het daarna opnieuw; komt de update niet door, installeer de nieuwste versie dan één keer handmatig vanaf de GitHub-releasepagina.",
            release.tag_name.trim_start_matches('v')
        ));
    }
    let backup = install_release(&app, &release, "voor-update").await?;
    Ok(format!("Versie {} wordt geïnstalleerd. Back-up: {}. The Council start zo opnieuw.", release.tag_name.trim_start_matches('v'), backup))
}

/// Rol terug naar de nieuwste stabiele release die ouder is dan de draaiende versie.
/// Zelfde beveiliging als bijwerken: Ed25519-handtekening, SHA-256-controle en databaseback-up.
#[tauri::command]
pub async fn update_rollback(app: tauri::AppHandle) -> Result<String, String> {
    let current = current_version(&app);
    let releases = list_releases().await?;
    let target = pick_rollback_release(&releases, &current)
        .ok_or_else(|| format!("Geen eerdere versie gevonden om naar terug te rollen (huidige versie {current})."))?;
    let version = target.tag_name.trim_start_matches('v').to_string();
    if recently_attempted(&target.tag_name) {
        return Err(format!(
            "Terugrollen naar {version} is kort geleden al geprobeerd, maar de app draait nog op {current}. De app wacht even en probeert het daarna opnieuw; komt de terugrol niet door, installeer versie {version} dan één keer handmatig vanaf de GitHub-releasepagina."
        ));
    }
    let backup = install_release(&app, target, "voor-rollback").await?;
    Ok(format!("Terugrollen naar versie {version} wordt geïnstalleerd. Back-up: {backup}. The Council start zo opnieuw."))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_compare_numerically() {
        assert_eq!(parse_version("v0.2.15"), Some((0, 2, 15)));
        assert_eq!(parse_version("0.1.0"), Some((0, 1, 0)));
        assert_eq!(parse_version("v1.2"), None);
        assert!(is_newer("v0.2.10", "0.2.9"));
        assert!(is_newer("v0.2.1", "0.1.0"));
        assert!(!is_newer("v0.2.1", "0.2.1"));
        assert!(!is_newer("nonsense", "0.1.0"));
        assert!(valid_release_tag("v0.2.2"));
        assert!(!valid_release_tag("v0.2.2-../../evil"));
        assert!(!valid_release_tag("0.2.2"));
    }

    #[test]
    fn installer_matches_install_location() {
        let names = ["The Council_0.2.3_x64_en-US.msi", "The Council_0.2.3_x64-setup.exe", "SHA256SUMS.txt"];
        assert_eq!(installer_kind(r"C:\Program Files\The Council\the-council.exe"), "msi");
        assert_eq!(installer_kind(r"C:\Users\x\AppData\Local\The Council\the-council.exe"), "nsis");
        assert_eq!(pick_asset_name(&names, "msi"), Some("The Council_0.2.3_x64_en-US.msi"));
        assert_eq!(pick_asset_name(&names, "nsis"), Some("The Council_0.2.3_x64-setup.exe"));
    }

    #[test]
    fn release_manifest_signature_is_verified_and_tampering_is_rejected() {
        // RFC 8032 Ed25519 test vector: public key and signature for an empty message.
        let public_key = "11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=";
        let signature = "5VZDAMNgrHKQhuLMgG6CioSHfx645dl02HPgZSJJAVVfuIIVkKM7rMYeOXAc+bRr0lv18FlbviRlUUFDjnoQCw==";
        assert!(verify_manifest_signature_with_key(b"", signature, public_key).is_ok());
        assert!(verify_manifest_signature_with_key(b"tampered", signature, public_key).is_err());
    }

    #[test]
    fn checksums_and_tokens() {
        let h = sha256_hex(b"abc");
        assert_eq!(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        let sums = format!("{h}  The Council_0.2.3_x64-setup.exe\n{h} *x.msi\n");
        assert_eq!(checksum_for(&sums, "The Council_0.2.3_x64-setup.exe").as_deref(), Some(h.as_str()));
        assert_eq!(checksum_for(&sums, "x.msi").as_deref(), Some(h.as_str()));
        assert_eq!(checksum_for(&sums, "other.exe"), None);
        assert_eq!(checksum_for(&sums, "The.Council_0.2.3_x64-setup.exe").as_deref(), Some(h.as_str()), "GitHub zet spaties om in punten");
        assert!(safe_asset_name("The.Council_0.2.3_x64-setup.exe"));
        assert!(!safe_asset_name("../evil.exe"));
        assert!(!safe_asset_name("bad\\\"name.exe"));
        assert!(validate_token("github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz").is_ok());
        assert!(validate_token("sk-123").is_err());
        assert!(validate_token("github_pat_bad token with spaces 1234567890").is_err());
    }

    #[test]
    fn storage_fouten_krijgen_duidelijke_uitleg() {
        let msg = storage_error("Platform secure storage failure: Windows error code 8");
        assert!(msg.contains("Referentiebeheer"), "{msg}");
        assert_eq!(storage_error("iets anders"), "Bewaren mislukt: iets anders");
    }

    #[test]
    fn rate_limit_uitleg_met_wachttijd() {
        let now = 1_700_000_000u64;
        let text = rate_limit_text(Some("0"), Some(&(now + 300).to_string()), now).unwrap();
        assert!(text.contains("5 minuten"), "{text}");
        assert!(rate_limit_text(Some("0"), Some(&(now + 30).to_string()), now).unwrap().contains("een minuut"));
        assert_eq!(rate_limit_text(Some("12"), Some(&(now + 300).to_string()), now), None, "geen limiet");
        assert_eq!(rate_limit_text(Some("0"), None, now), None, "geen reset-header");
        assert_eq!(rate_limit_text(None, Some("x"), now), None);
        assert!(rate_limit_text(Some("0"), Some("geen-getal"), now).is_none());
    }

    #[test]
    fn dezelfde_update_wordt_niet_in_een_lus_geprobeerd() {
        let now = 1_700_000_000u64;
        let window = 6 * 60 * 60;
        let marker = format!("v0.2.71 {now}");
        assert!(same_update_recently_attempted(&marker, "v0.2.71", now + 60, window), "net geprobeerd: niet opnieuw");
        assert!(!same_update_recently_attempted(&marker, "v0.2.71", now + window, window), "na 6 uur mag het opnieuw");
        assert!(!same_update_recently_attempted(&marker, "v0.2.72", now + 60, window), "een nieuwere versie is geen lus");
        assert!(!same_update_recently_attempted("", "v0.2.71", now, window), "geen markering: gewoon proberen");
        assert!(!same_update_recently_attempted("v0.2.71", "v0.2.71", now, window), "markering zonder tijd telt niet");
    }

    fn test_release(tag: &str) -> Release {
        Release { tag_name: tag.to_string(), body: None, assets: Vec::new(), draft: false, prerelease: false }
    }

    #[test]
    fn rollback_kiest_de_nieuwste_oudere_stabiele_release() {
        let releases = vec![
            test_release("v0.2.20"),
            test_release("v0.2.18"),
            test_release("v0.2.19"),
            test_release("v0.2.9"),
            test_release("v0.1.30"),
        ];
        assert_eq!(pick_rollback_release(&releases, "0.2.20").map(|r| r.tag_name.as_str()), Some("v0.2.19"));
        assert_eq!(pick_rollback_release(&releases, "0.2.21").map(|r| r.tag_name.as_str()), Some("v0.2.20"), "nieuwste stabiele versie onder de draaiende");
        assert_eq!(pick_rollback_release(&releases, "0.2.10").map(|r| r.tag_name.as_str()), Some("v0.2.9"), "numerieke vergelijking, niet tekstueel");
        assert_eq!(pick_rollback_release(&releases, "0.2.19").map(|r| r.tag_name.as_str()), Some("v0.2.18"), "de nieuwste versie zelf telt niet als terugrol");
        assert!(pick_rollback_release(&releases, "0.1.30").is_none(), "niets ouder dan de oudste release");
        assert!(pick_rollback_release(&releases, "onbekend").is_none(), "ongeldige huidige versie");
        assert!(pick_rollback_release(&[], "0.2.20").is_none(), "geen releases");
    }

    #[test]
    fn rollback_slaat_concepten_previews_en_ongeldige_tags_over() {
        let mut draft = test_release("v0.2.20");
        draft.draft = true;
        let mut preview = test_release("v0.2.19");
        preview.prerelease = true;
        let releases = vec![
            draft,
            preview,
            test_release("v0.2.18"),
            test_release("v0.2.17-../../evil"),
            test_release("0.2.16"),
        ];
        assert_eq!(pick_rollback_release(&releases, "0.2.21").map(|r| r.tag_name.as_str()), Some("v0.2.18"));
        assert!(pick_rollback_release(&releases, "0.2.18").is_none(), "alleen ongeldige of nieuwere kandidaten over");
    }

    #[test]
    fn kanaal_standaard_stabiel_en_herkent_test() {
        assert_eq!(parse_channel(None), UpdateChannel::Stable);
        assert_eq!(parse_channel(Some("")), UpdateChannel::Stable);
        assert_eq!(parse_channel(Some("stable")), UpdateChannel::Stable);
        assert_eq!(parse_channel(Some("  STABLE  ")), UpdateChannel::Stable);
        assert_eq!(parse_channel(Some("onbekend")), UpdateChannel::Stable);
        assert_eq!(parse_channel(Some("test")), UpdateChannel::Test);
        assert_eq!(parse_channel(Some("  Test ")), UpdateChannel::Test);
        assert_eq!(UpdateChannel::Stable.as_str(), "stable");
        assert_eq!(UpdateChannel::Test.as_str(), "test");
    }

    #[test]
    fn kanaal_stabiel_negeert_testversies() {
        let mut preview = test_release("v0.2.150");
        preview.prerelease = true;
        let mut draft = test_release("v0.2.160");
        draft.draft = true;
        let releases = vec![test_release("v0.2.139"), preview, draft, test_release("v0.2.140")];
        assert_eq!(
            pick_latest_release(&releases, UpdateChannel::Stable).map(|r| r.tag_name.as_str()),
            Some("v0.2.140"),
        );
        assert_eq!(
            pick_available_update(&releases, "0.2.139", UpdateChannel::Stable).map(|r| r.tag_name.as_str()),
            Some("v0.2.140"),
        );
        assert!(
            pick_available_update(&releases, "0.2.140", UpdateChannel::Stable).is_none(),
            "op stabiel mag v0.2.150-prerelease niet als update worden aangeboden",
        );
    }

    #[test]
    fn kanaal_test_ziet_stabiel_en_testversies_en_negeert_drafts() {
        let mut preview = test_release("v0.2.150");
        preview.prerelease = true;
        let mut draft = test_release("v0.2.199");
        draft.draft = true;
        let invalid = test_release("v0.2.200-../../evil");
        let with_newer_preview = vec![test_release("v0.2.140"), preview.clone(), draft.clone(), invalid];
        assert_eq!(
            pick_latest_release(&with_newer_preview, UpdateChannel::Test).map(|r| r.tag_name.as_str()),
            Some("v0.2.150"),
        );
        let with_newer_stable = vec![preview, test_release("v0.2.155"), draft];
        assert_eq!(
            pick_latest_release(&with_newer_stable, UpdateChannel::Test).map(|r| r.tag_name.as_str()),
            Some("v0.2.155"),
        );
    }

    #[test]
    fn lagere_of_gelijke_versie_wordt_nooit_aangeboden() {
        let mut preview = test_release("v0.2.150");
        preview.prerelease = true;
        let releases = vec![test_release("v0.2.140"), preview];
        assert!(pick_available_update(&releases, "0.2.150", UpdateChannel::Stable).is_none(), "van hogere testversie nooit terug naar lagere stabiele versie");
        assert!(pick_available_update(&releases, "0.2.150", UpdateChannel::Test).is_none());
        assert!(pick_available_update(&releases, "0.2.151", UpdateChannel::Test).is_none());
        assert!(pick_available_update(&releases, "0.2.151", UpdateChannel::Stable).is_none());
        assert!(pick_available_update(&[], "0.2.1", UpdateChannel::Test).is_none());
        assert!(pick_available_update(&releases, "onbekend", UpdateChannel::Stable).is_none());
    }
}
