//! Automatic updates (owner decision 2026-12-14: private repo + one read-only key).
//!
//! * The release workflow builds every merge into `main` and publishes a GitHub
//!   release `v0.2.<run>` with the NSIS setup, the MSI and `SHA256SUMS.txt`.
//! * The app keeps one fine-grained GitHub token (Contents: read on the-council,
//!   read/write on the-council-data for sync) in Windows Credential Manager,
//!   never in SQLite, the WebView or Git.
//! * At start the frontend calls `update_check`; when a newer release exists it
//!   calls `update_install`: download, verify SHA-256, start the matching
//!   installer silently after the app has closed, then start the app again.

use serde::{Deserialize, Serialize};
use std::time::Duration;

const REPO: &str = "BigD2920/the-council";
const KEYRING_SERVICE: &str = "the-council";
const KEYRING_USER: &str = "github-token";
const MAX_INSTALLER_BYTES: usize = 400 * 1024 * 1024;

#[derive(Serialize)]
pub struct UpdateStatus {
    pub current: String,
    pub has_token: bool,
}

#[derive(Serialize)]
pub struct UpdateInfo {
    pub current: String,
    pub latest: String,
    pub available: bool,
    pub notes: String,
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    assets: Vec<Asset>,
}

#[derive(Deserialize, Clone)]
struct Asset {
    id: u64,
    name: String,
    #[serde(default)]
    size: u64,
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

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|error| format!("Windows Referentiebeheer is niet beschikbaar: {error}"))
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
        401 => "De update-sleutel is ongeldig of verlopen. Maak een nieuwe en bewaar die bij AI-verbindingen.".into(),
        403 => "GitHub weigert de update-sleutel (rechten of limiet). Controleer: alleen the-council, Contents: Read-only.".into(),
        404 => "Nog geen release gevonden. Die verschijnt zodra er iets in main is samengevoegd.".into(),
        other => format!("GitHub gaf foutcode {other}."),
    }
}

async fn latest_release(token: &str) -> Result<Release, String> {
    let response = client()?
        .get(format!("https://api.github.com/repos/{REPO}/releases/latest"))
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|error| format!("Geen verbinding met GitHub: {error}"))?;
    if !response.status().is_success() {
        return Err(status_message(response.status().as_u16()));
    }
    response.json::<Release>().await.map_err(|error| format!("Onverwacht antwoord van GitHub: {error}"))
}

async fn download_asset(token: &str, asset: &Asset) -> Result<Vec<u8>, String> {
    if asset.size as usize > MAX_INSTALLER_BYTES {
        return Err(format!("{} is te groot.", asset.name));
    }
    let response = client()?
        .get(format!("https://api.github.com/repos/{REPO}/releases/assets/{}", asset.id))
        .bearer_auth(token)
        .header("Accept", "application/octet-stream")
        .send()
        .await
        .map_err(|error| format!("Download van {} mislukt: {error}", asset.name))?;
    if !response.status().is_success() {
        return Err(status_message(response.status().as_u16()));
    }
    let bytes = response.bytes().await.map_err(|error| format!("Download van {} mislukt: {error}", asset.name))?;
    if bytes.len() > MAX_INSTALLER_BYTES {
        return Err(format!("{} is te groot.", asset.name));
    }
    Ok(bytes.to_vec())
}

fn current_version(app: &tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub fn update_status(app: tauri::AppHandle) -> UpdateStatus {
    UpdateStatus { current: current_version(&app), has_token: read_token().is_ok() }
}

#[tauri::command]
pub fn update_save_token(token: String) -> Result<(), String> {
    let token = validate_token(&token)?;
    entry()?.set_password(&token).map_err(|error| format!("Bewaren mislukt: {error}"))
}

#[tauri::command]
pub fn update_delete_token() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Verwijderen mislukt: {error}")),
    }
}

#[tauri::command]
pub async fn update_check(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let token = read_token()?;
    let release = latest_release(&token).await?;
    let current = current_version(&app);
    Ok(UpdateInfo {
        available: is_newer(&release.tag_name, &current),
        latest: release.tag_name.trim_start_matches('v').to_string(),
        notes: release.body.unwrap_or_default().chars().take(2000).collect(),
        current,
    })
}

/// Downloads and verifies the newest installer, starts it silently once the app
/// has closed and then restarts The Council. Exits the app on success.
#[tauri::command]
pub async fn update_install(app: tauri::AppHandle) -> Result<String, String> {
    let token = read_token()?;
    let release = latest_release(&token).await?;
    let current = current_version(&app);
    if !is_newer(&release.tag_name, &current) {
        return Ok(format!("Je hebt al de nieuwste versie ({current})."));
    }
    let exe = std::env::current_exe().map_err(|error| format!("Programmapad onbekend: {error}"))?;
    let kind = installer_kind(&exe.to_string_lossy());
    let names: Vec<&str> = release.assets.iter().map(|a| a.name.as_str()).collect();
    let name = pick_asset_name(&names, kind).ok_or("De release bevat geen passend installatiebestand.")?.to_string();
    let installer = release.assets.iter().find(|a| a.name == name).cloned().ok_or("Installatiebestand ontbreekt.")?;
    let sums_asset = release.assets.iter().find(|a| a.name == "SHA256SUMS.txt").cloned().ok_or("De release mist SHA256SUMS.txt; update geweigerd.")?;
    let sums = String::from_utf8(download_asset(&token, &sums_asset).await?).map_err(|_| "SHA256SUMS.txt is ongeldig.")?;
    let expected = checksum_for(&sums, &name).ok_or("Geen controlegetal voor het installatiebestand; update geweigerd.")?;
    let bytes = download_asset(&token, &installer).await?;
    if sha256_hex(&bytes) != expected {
        return Err("Controlegetal klopt niet; het bestand is niet geïnstalleerd.".into());
    }
    let backup = crate::backup_state_database(&app, &format!("voor-update-{}", release.tag_name.trim_start_matches('v')))?;
    let dir = std::env::temp_dir().join(format!("the-council-update-{}", release.tag_name.trim_start_matches('v')));
    std::fs::create_dir_all(&dir).map_err(|error| format!("Tijdelijke map mislukt: {error}"))?;
    let installer_path = dir.join(&name);
    std::fs::write(&installer_path, &bytes).map_err(|error| format!("Opslaan mislukt: {error}"))?;
    let install_line = if kind == "msi" {
        format!("msiexec /i \"{}\" /passive /norestart", installer_path.display())
    } else {
        format!("\"{}\" /S", installer_path.display())
    };
    let script = format!(
        "@echo off\r\ntimeout /t 3 /nobreak >nul\r\n{install_line}\r\nstart \"\" \"{}\"\r\n",
        exe.display()
    );
    let script_path = dir.join("update.cmd");
    std::fs::write(&script_path, script).map_err(|error| format!("Updatescript mislukt: {error}"))?;
    let mut command = std::process::Command::new("cmd");
    command.args(["/D", "/C"]).arg(&script_path);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    command.spawn().map_err(|error| format!("Installatie starten mislukt: {error}"))?;
    let handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(800));
        handle.exit(0);
    });
    Ok(format!("Versie {} wordt geïnstalleerd. Back-up: {}. The Council start zo opnieuw.", release.tag_name.trim_start_matches('v'), backup))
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
    fn checksums_and_tokens() {
        let h = sha256_hex(b"abc");
        assert_eq!(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        let sums = format!("{h}  The Council_0.2.3_x64-setup.exe\n{h} *x.msi\n");
        assert_eq!(checksum_for(&sums, "The Council_0.2.3_x64-setup.exe").as_deref(), Some(h.as_str()));
        assert_eq!(checksum_for(&sums, "x.msi").as_deref(), Some(h.as_str()));
        assert_eq!(checksum_for(&sums, "other.exe"), None);
        assert_eq!(checksum_for(&sums, "The.Council_0.2.3_x64-setup.exe").as_deref(), Some(h.as_str()), "GitHub zet spaties om in punten");
        assert!(validate_token("github_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz").is_ok());
        assert!(validate_token("sk-123").is_err());
        assert!(validate_token("github_pat_bad token with spaces 1234567890").is_err());
    }
}
