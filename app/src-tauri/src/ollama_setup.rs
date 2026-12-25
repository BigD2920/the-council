//! Ollama detecteren, starten en installeren vanuit de app (issue #402).
//!
//! Alle externe opdrachten gebruiken vaste, onveranderlijke argumentlijsten:
//! geen vrije gebruikers- of AI-invoer wordt ooit doorgegeven aan winget of ollama.
//! Bronnen:
//! - winget-pakket `Ollama.Ollama` (`microsoft/winget-pkgs`)
//! - Officiële download: https://ollama.com/download/windows
//! - Schijfruimte: https://docs.ollama.com/windows (minstens 4 GB vrije ruimte)

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

pub const OLLAMA_WINGET_ID: &str = "Ollama.Ollama";
pub const OLLAMA_DOWNLOAD_URL: &str = "https://ollama.com/download/windows";
pub const OLLAMA_INSTALL_SIZE_NOTE: &str = "ca. 0,7–1 GB download · minstens 4 GB vrije schijfruimte nodig";
const OLLAMA_TAGS_URL: &str = "http://127.0.0.1:11434/api/tags";
#[cfg(windows)]
const INSTALL_TIMEOUT: Duration = Duration::from_secs(10 * 60);

pub const WINGET_INSTALL_ARGS: &[&str] = &[
    "install",
    "--id",
    OLLAMA_WINGET_ID,
    "--exact",
    "--source",
    "winget",
    "--accept-package-agreements",
    "--accept-source-agreements",
    "--disable-interactivity",
];

pub const OLLAMA_SERVE_ARGS: &[&str] = &["serve"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum OllamaState {
    NotInstalled,
    InstalledStopped,
    Running,
}

#[derive(Debug, Clone, Serialize)]
pub struct OllamaStatus {
    pub state: OllamaState,
    pub installed: bool,
    pub running: bool,
    pub can_auto_install: bool,
    pub winget_available: bool,
    pub winget_id: String,
    pub download_url: String,
    pub size_note: String,
}

pub fn classify_ollama_state(binary_found: bool, server_reachable: bool) -> OllamaState {
    if server_reachable {
        OllamaState::Running
    } else if binary_found {
        OllamaState::InstalledStopped
    } else {
        OllamaState::NotInstalled
    }
}

pub fn build_ollama_status(
    binary_found: bool,
    server_reachable: bool,
    can_auto_install: bool,
    winget_available: bool,
) -> OllamaStatus {
    let state = classify_ollama_state(binary_found, server_reachable);
    OllamaStatus {
        state,
        installed: binary_found || server_reachable,
        running: server_reachable,
        can_auto_install,
        winget_available,
        winget_id: OLLAMA_WINGET_ID.to_string(),
        download_url: OLLAMA_DOWNLOAD_URL.to_string(),
        size_note: OLLAMA_INSTALL_SIZE_NOTE.to_string(),
    }
}

pub fn winget_missing_error() -> String {
    format!(
        "Automatische installatie is niet beschikbaar omdat Windows Package Manager (winget) ontbreekt. Download Ollama handmatig via {OLLAMA_DOWNLOAD_URL}."
    )
}

pub fn install_failed_error(detail: &str) -> String {
    let detail = detail.trim();
    if detail.is_empty() {
        format!("Installatie van Ollama is mislukt. Download Ollama eventueel handmatig via {OLLAMA_DOWNLOAD_URL}.")
    } else {
        format!("Installatie van Ollama is mislukt ({detail}). Download Ollama eventueel handmatig via {OLLAMA_DOWNLOAD_URL}.")
    }
}

fn find_in_path(exe_name: &str) -> Option<PathBuf> {
    let paths = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&paths) {
        let candidate = dir.join(exe_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn find_ollama_binary() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        if let Some(p) = find_in_path("ollama.exe") {
            return Some(p);
        }
        if let Some(local) = std::env::var_os("LOCALAPPDATA") {
            let candidate = PathBuf::from(local).join("Programs").join("Ollama").join("ollama.exe");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
        None
    }
    #[cfg(not(windows))]
    {
        if let Some(p) = find_in_path("ollama") {
            return Some(p);
        }
        let fallback = PathBuf::from("/usr/local/bin/ollama");
        fallback.is_file().then_some(fallback)
    }
}

#[cfg(windows)]
fn find_winget_binary() -> Option<PathBuf> {
    if let Some(p) = find_in_path("winget.exe") {
        return Some(p);
    }
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let candidate = PathBuf::from(local)
            .join("Microsoft")
            .join("WindowsApps")
            .join("winget.exe");
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn has_winget() -> bool {
    #[cfg(windows)]
    {
        find_winget_binary().is_some()
    }
    #[cfg(not(windows))]
    {
        false
    }
}

async fn is_ollama_reachable() -> bool {
    let Ok(client) = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(2))
        .timeout(Duration::from_secs(2))
        .build()
    else {
        return false;
    };
    match client.get(OLLAMA_TAGS_URL).send().await {
        Ok(resp) => resp.status().is_success(),
        Err(_) => false,
    }
}

fn spawn_ollama_detached(binary: &Path) -> Result<(), String> {
    let mut cmd = Command::new(binary);
    cmd.args(OLLAMA_SERVE_ARGS)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd.spawn()
        .map(|_| ())
        .map_err(|error| format!("Ollama kon niet worden gestart: {error}"))
}

const PIPE_TAIL_MAX_BYTES: usize = 8 * 1024;

fn read_pipe_tail<R: std::io::Read>(mut reader: R, max_bytes: usize) -> String {
    let mut buf = [0u8; 4096];
    let mut tail: Vec<u8> = Vec::new();
    while let Ok(n) = reader.read(&mut buf) {
        if n == 0 {
            break;
        }
        tail.extend_from_slice(&buf[..n]);
        if tail.len() > max_bytes {
            let excess = tail.len() - max_bytes;
            tail.drain(..excess);
        }
    }
    String::from_utf8_lossy(&tail).into_owned()
}

pub(crate) fn last_output_detail(stdout: &str, stderr: &str, code: Option<i32>) -> String {
    let pick_last = |text: &str| -> Option<String> {
        text.split(['\n', '\r'])
            .rev()
            .map(str::trim)
            .find(|line| !line.is_empty())
            .map(ToString::to_string)
    };
    let detail = pick_last(stderr)
        .or_else(|| pick_last(stdout))
        .unwrap_or_else(|| {
            format!(
                "exitcode {}",
                code.map(|c| c.to_string()).unwrap_or_else(|| "onbekend".into())
            )
        });
    detail.chars().take(200).collect()
}

/// Wacht op een child-proces terwijl stdout en stderr continu in aparte threads
/// worden uitgelezen (begrensd op de laatste bytes), zodat een volle pipebuffer
/// (zoals bij winget-voortgang) de installatie nooit kan laten vastlopen.
pub(crate) fn run_child_with_timeout(
    mut child: std::process::Child,
    timeout: Duration,
    timeout_detail: &str,
) -> Result<(std::process::ExitStatus, String, String), String> {
    let stdout_handle = child
        .stdout
        .take()
        .map(|out| std::thread::spawn(move || read_pipe_tail(out, PIPE_TAIL_MAX_BYTES)));
    let stderr_handle = child
        .stderr
        .take()
        .map(|err| std::thread::spawn(move || read_pipe_tail(err, PIPE_TAIL_MAX_BYTES)));

    let start = std::time::Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Ok(status),
            Ok(None) => {
                if start.elapsed() >= timeout {
                    let _ = child.kill();
                    let _ = child.wait();
                    break Err(install_failed_error(timeout_detail));
                }
                std::thread::sleep(Duration::from_millis(50));
            }
            Err(error) => {
                let _ = child.kill();
                let _ = child.wait();
                break Err(install_failed_error(&error.to_string()));
            }
        }
    };

    let out = stdout_handle
        .and_then(|handle| handle.join().ok())
        .unwrap_or_default();
    let err = stderr_handle
        .and_then(|handle| handle.join().ok())
        .unwrap_or_default();

    status.map(|st| (st, out, err))
}

async fn async_sleep(duration: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(duration)).await;
}

async fn wait_until_reachable(attempts: usize, step_ms: u64) -> bool {
    for attempt in 0..attempts {
        if is_ollama_reachable().await {
            return true;
        }
        if attempt + 1 < attempts {
            async_sleep(Duration::from_millis(step_ms)).await;
        }
    }
    false
}

/// Geeft de actuele status van Ollama terug (niet geïnstalleerd, niet actief, of actief).
#[tauri::command]
pub async fn ollama_status() -> OllamaStatus {
    let binary_found = find_ollama_binary().is_some();
    let server_reachable = is_ollama_reachable().await;
    let can_auto_install = cfg!(windows);
    let winget_available = has_winget();
    build_ollama_status(binary_found, server_reachable, can_auto_install, winget_available)
}

/// Start een reeds geïnstalleerde Ollama-server met vaste argumenten (`serve`).
#[tauri::command]
pub async fn ollama_start() -> Result<OllamaStatus, String> {
    if is_ollama_reachable().await {
        return Ok(ollama_status().await);
    }
    let binary = find_ollama_binary().ok_or_else(|| {
        format!("Ollama is nog niet geïnstalleerd. Installeer het eerst of download via {OLLAMA_DOWNLOAD_URL}.")
    })?;
    spawn_ollama_detached(&binary)?;
    if wait_until_reachable(20, 400).await {
        Ok(ollama_status().await)
    } else {
        Err(format!(
            "Ollama is gestart, maar reageert nog niet op 127.0.0.1:11434. Wacht even en klik op Opnieuw zoeken, of open {OLLAMA_DOWNLOAD_URL}."
        ))
    }
}

/// Installeert Ollama via winget (`Ollama.Ollama`) met vaste argumenten en zonder vrije invoer.
/// De frontend moet vooraf expliciete bevestiging van de eigenaar vragen.
#[tauri::command]
pub async fn ollama_install() -> Result<OllamaStatus, String> {
    #[cfg(not(windows))]
    {
        Err(format!(
            "Automatisch installeren met één knop werkt op Windows (via winget). Op dit systeem download je Ollama via {OLLAMA_DOWNLOAD_URL}."
        ))
    }
    #[cfg(windows)]
    {
        let winget = find_winget_binary().ok_or_else(winget_missing_error)?;
        let install_result = tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
            use std::os::windows::process::CommandExt;

            let child = Command::new(winget)
                .args(WINGET_INSTALL_ARGS)
                .stdin(Stdio::null())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped())
                .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
                .spawn()
                .map_err(|error| install_failed_error(&error.to_string()))?;

            let (status, out, err) = run_child_with_timeout(
                child,
                INSTALL_TIMEOUT,
                "de installatie duurde langer dan 10 minuten",
            )?;

            if status.success() {
                return Ok(());
            }

            let short = last_output_detail(&out, &err, status.code());
            Err(install_failed_error(&short))
        })
        .await
        .map_err(|error| install_failed_error(&error.to_string()))?;

        install_result?;

        if !is_ollama_reachable().await {
            if let Some(binary) = find_ollama_binary() {
                let _ = spawn_ollama_detached(&binary);
                let _ = wait_until_reachable(15, 400).await;
            }
        }
        Ok(ollama_status().await)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn drie_toestanden_worden_juist_herkend() {
        assert_eq!(classify_ollama_state(false, false), OllamaState::NotInstalled);
        assert_eq!(classify_ollama_state(true, false), OllamaState::InstalledStopped);
        assert_eq!(classify_ollama_state(true, true), OllamaState::Running);
        assert_eq!(classify_ollama_state(false, true), OllamaState::Running, "server bereikbaar telt altijd als actief");

        let s_missing = build_ollama_status(false, false, true, false);
        assert_eq!(s_missing.state, OllamaState::NotInstalled);
        assert!(!s_missing.installed && !s_missing.running);
        assert_eq!(s_missing.winget_id, OLLAMA_WINGET_ID);
        assert_eq!(s_missing.download_url, OLLAMA_DOWNLOAD_URL);

        let s_stopped = build_ollama_status(true, false, true, true);
        assert_eq!(s_stopped.state, OllamaState::InstalledStopped);
        assert!(s_stopped.installed && !s_stopped.running);

        let s_running = build_ollama_status(true, true, true, true);
        assert_eq!(s_running.state, OllamaState::Running);
        assert!(s_running.installed && s_running.running);
    }

    #[test]
    fn vaste_argumentlijsten_bevatten_officieel_winget_pakket_en_geen_vrije_invoer() {
        assert_eq!(OLLAMA_WINGET_ID, "Ollama.Ollama");
        assert!(WINGET_INSTALL_ARGS.contains(&"Ollama.Ollama"));
        assert!(WINGET_INSTALL_ARGS.contains(&"--exact"));
        assert!(WINGET_INSTALL_ARGS.contains(&"--source"));
        assert!(WINGET_INSTALL_ARGS.contains(&"winget"));
        assert_eq!(OLLAMA_SERVE_ARGS, &["serve"]);
    }

    #[test]
    fn foutmeldingen_bevatten_officiele_downloadlink() {
        let missing = winget_missing_error();
        assert!(missing.contains("winget"));
        assert!(missing.contains(OLLAMA_DOWNLOAD_URL));

        let empty_fail = install_failed_error("   ");
        assert!(empty_fail.contains(OLLAMA_DOWNLOAD_URL));

        let detail_fail = install_failed_error("exitcode 1");
        assert!(detail_fail.contains("exitcode 1"));
        assert!(detail_fail.contains(OLLAMA_DOWNLOAD_URL));
    }

    #[test]
    fn proces_met_meer_dan_200kb_uitvoer_loopt_niet_vast_en_bewaart_staart() {
        #[cfg(unix)]
        let child = Command::new("sh")
            .args([
                "-c",
                "awk 'BEGIN { s=sprintf(\"%1024s\", \"\"); gsub(/ /, \"A\", s); for(i=0;i<260;i++){ print s; print s > \"/dev/stderr\" } print \"laatste-stdout-regel\"; print \"laatste-stderr-regel\" > \"/dev/stderr\" }'",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("testproces starten op Unix");

        #[cfg(windows)]
        let child = Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "$s = 'A' * 260000; [Console]::Out.WriteLine($s); [Console]::Out.WriteLine('laatste-stdout-regel'); [Console]::Error.WriteLine($s); [Console]::Error.WriteLine('laatste-stderr-regel')",
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .expect("testproces starten op Windows");

        let (status, out, err) =
            run_child_with_timeout(child, Duration::from_secs(15), "timeout in pipe-test")
                .expect("proces met >200 KB uitvoer mag niet vastlopen");

        assert!(status.success(), "testproces moet slagen");
        assert!(out.len() <= PIPE_TAIL_MAX_BYTES, "stdout-staart moet begrensd zijn");
        assert!(err.len() <= PIPE_TAIL_MAX_BYTES, "stderr-staart moet begrensd zijn");
        assert_eq!(last_output_detail(&out, "", status.code()), "laatste-stdout-regel");
        assert_eq!(last_output_detail(&out, &err, status.code()), "laatste-stderr-regel");
    }
}
