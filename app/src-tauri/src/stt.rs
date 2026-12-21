//! Lokale spraak-naar-tekst met whisper.cpp.
//!
//! De CLI en het model worden één keer gedownload naar de app-datamap, met een vaste
//! SHA-256-controle; er wordt niets meegebundeld en er gaat geen audio naar buiten.
//! Alleen op Windows ingericht (de updater is dat ook).

use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use tauri::Emitter;
use tauri::Manager;

const WHISPER_ZIP_URL: &str = "https://github.com/ggerganov/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip";
const WHISPER_ZIP_SHA: &str = "49dcc16de826f20bd53d44f947a1ae49dfa81f86cad67a64d80820cb192d674a";
const MODEL_URL: &str = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin";
const MODEL_SHA: &str = "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe";
const MODEL_NAME: &str = "ggml-base.bin";
const MAX_BYTES: u64 = 700 * 1024 * 1024;

#[derive(serde::Serialize)]
pub struct SttStatus {
    pub ready: bool,
    pub binary: bool,
    pub model: bool,
    pub dir: String,
}

fn stt_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir()
        .map_err(|e| format!("Datamap onbekend: {e}"))?
        .join("stt");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Map kon niet worden gemaakt: {e}"))?;
    Ok(dir)
}

/// De Windows-zip pakt uit onder `Release\`; accepteer ook een losse exe.
fn cli_path(dir: &Path) -> PathBuf {
    let direct = dir.join("whisper-cli.exe");
    if direct.exists() { return direct; }
    dir.join("Release").join("whisper-cli.exe")
}

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect()
}

pub fn status_of(app: &tauri::AppHandle) -> Result<SttStatus, String> {
    let dir = stt_dir(app)?;
    let binary = cli_path(&dir).exists();
    let model = dir.join(MODEL_NAME).exists();
    Ok(SttStatus { ready: binary && model, binary, model, dir: dir.to_string_lossy().to_string() })
}

#[tauri::command]
pub fn stt_status(app: tauri::AppHandle) -> Result<SttStatus, String> {
    status_of(&app)
}

async fn download(app: &tauri::AppHandle, url: &str, target: &Path, expected: &str, label: &str) -> Result<(), String> {
    let mut response = crate::updater::client()?
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Download van {label} mislukt: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("Download van {label} mislukt (status {}).", response.status().as_u16()));
    }
    let total = response.content_length().unwrap_or(0);
    if total > MAX_BYTES {
        return Err(format!("{label} is onverwacht groot; gestopt."));
    }
    let mut bytes: Vec<u8> = Vec::new();
    let mut done: u64 = 0;
    while let Some(chunk) = response.chunk().await.map_err(|e| format!("Download van {label} mislukt: {e}"))? {
        done += chunk.len() as u64;
        if done > MAX_BYTES {
            return Err(format!("{label} is onverwacht groot; gestopt."));
        }
        bytes.extend_from_slice(&chunk);
        let _ = app.emit("stt-progress", serde_json::json!({ "label": label, "downloaded": done, "total": total }));
    }
    if sha256_hex(&bytes) != expected {
        return Err(format!("{label} is niet wat we verwachtten (controlegetal klopt niet); niets bewaard."));
    }
    std::fs::write(target, &bytes).map_err(|e| format!("{label} kon niet worden bewaard: {e}"))?;
    Ok(())
}

fn extract_zip(zip: &Path, dir: &Path) -> Result<(), String> {
    // Windows levert tar.exe mee, dat ook zip-bestanden leest.
    let status = std::process::Command::new("tar")
        .arg("-xf").arg(zip).arg("-C").arg(dir)
        .status()
        .map_err(|e| format!("Uitpakken kon niet starten: {e}"))?;
    if !status.success() {
        return Err("Uitpakken van whisper.cpp mislukte.".into());
    }
    Ok(())
}

/// Downloadt (eenmalig) de whisper-cli en het model en meldt de voortgang via `stt-progress`.
#[tauri::command]
pub async fn stt_prepare(app: tauri::AppHandle) -> Result<SttStatus, String> {
    let dir = stt_dir(&app)?;
    if !cli_path(&dir).exists() {
        let zip = dir.join("whisper.zip");
        download(&app, WHISPER_ZIP_URL, &zip, WHISPER_ZIP_SHA, "whisper.cpp").await?;
        extract_zip(&zip, &dir)?;
        let _ = std::fs::remove_file(&zip);
    }
    let model = dir.join(MODEL_NAME);
    if !model.exists() {
        download(&app, MODEL_URL, &model, MODEL_SHA, "spraakmodel").await?;
    }
    status_of(&app)
}

/// Transcribeert een 16 kHz mono WAV (base64) lokaal en geeft de ruwe whisper-uitvoer terug.
#[tauri::command]
pub fn stt_transcribe(app: tauri::AppHandle, wav_base64: String) -> Result<String, String> {
    #[cfg(windows)]
    {
        use base64::Engine;
        use std::os::windows::process::CommandExt;
        let dir = stt_dir(&app)?;
        let cli = cli_path(&dir);
        let model = dir.join(MODEL_NAME);
        if !cli.exists() || !model.exists() {
            return Err("Lokale spraakherkenning is nog niet geïnstalleerd.".into());
        }
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(wav_base64.as_bytes())
            .map_err(|_| "Ongeldige audio ontvangen.".to_string())?;
        if bytes.len() < 44 || bytes.len() > 50 * 1024 * 1024 {
            return Err("Audio heeft een onverwachte grootte.".into());
        }
        let wav = dir.join("opname.wav");
        std::fs::write(&wav, &bytes).map_err(|e| format!("Opname kon niet worden bewaard: {e}"))?;
        let output = std::process::Command::new(&cli)
            .arg("-m").arg(&model)
            .arg("-f").arg(&wav)
            .arg("-l").arg("nl")
            .arg("-nt")
            .current_dir(&dir)
            .creation_flags(0x0800_0000)
            .output();
        let _ = std::fs::remove_file(&wav);
        let output = output.map_err(|e| format!("whisper kon niet starten: {e}"))?;
        if !output.status.success() {
            let detail: String = String::from_utf8_lossy(&output.stderr).chars().take(300).collect();
            return Err(format!("whisper stopte met een fout: {detail}"));
        }
        return Ok(String::from_utf8_lossy(&output.stdout).to_string());
    }
    #[cfg(not(windows))]
    {
        let _ = (app, wav_base64);
        Err("Lokale spraakherkenning is nu alleen op Windows ingericht.".into())
    }
}
