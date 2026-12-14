//! The Council works on itself (owner 2026-12-15: "wees zeker dat alle software daar is dat
//! The Council aan zichzelf kan werken, dat het de repo kan gebruiken").
//!
//! Flow: check tools (git, gh, claude) -> clone the owner's repo into the app data folder ->
//! Claude Code makes a plan (read-only) -> after the owner approves in the app, Claude Code edits,
//! commits on a new branch, pushes and opens a pull request. It never merges: the owner merges,
//! and the merge into main produces the update that every PC installs automatically.
//! Permissions are a fixed allow/deny list written to the clone's .claude/settings.local.json.

use serde::Serialize;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::Duration;
use tauri::Manager;

const REPO_URL: &str = "https://github.com/BigD2920/the-council.git";
const PLAN_TIMEOUT: Duration = Duration::from_secs(15 * 60);
const RUN_TIMEOUT: Duration = Duration::from_secs(45 * 60);

const SETTINGS: &str = r#"{
  "permissions": {
    "allow": [
      "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git fetch:*)", "Bash(git pull:*)",
      "Bash(git checkout:*)", "Bash(git switch:*)", "Bash(git add:*)", "Bash(git commit:*)", "Bash(git push:*)",
      "Bash(gh pr create:*)", "Bash(gh pr view:*)", "Bash(gh pr list:*)",
      "Bash(npm ci:*)", "Bash(npm test:*)", "Bash(node --test:*)"
    ],
    "deny": [
      "Bash(gh pr merge:*)", "Bash(git push --force:*)", "Bash(git push -f:*)", "Bash(git reset --hard:*)",
      "Bash(git branch -D:*)", "Bash(rm:*)", "Bash(del:*)", "Read(.env*)"
    ]
  }
}
"#;

#[derive(Serialize)]
pub struct SelfStatus {
    pub git: bool,
    pub gh: bool,
    pub claude: bool,
    pub cloned: bool,
    pub folder: String,
}

fn clone_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app.path().app_data_dir().map_err(|e| format!("Gegevensmap niet gevonden: {e}"))?;
    Ok(base.join("zelfwerk").join("the-council"))
}

fn found(tool: &str) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        Command::new("where").arg(tool).creation_flags(0x0800_0000)
            .stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
    }
    #[cfg(not(windows))]
    {
        Command::new("which").arg(tool).stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
    }
}

#[tauri::command]
pub async fn self_status(app: tauri::AppHandle) -> Result<SelfStatus, String> {
    let dir = clone_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || SelfStatus {
        git: found("git"), gh: found("gh"), claude: found("claude"),
        cloned: dir.join(".git").is_dir(), folder: dir.display().to_string(),
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))
}

fn git(dir: &std::path::Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; cmd.creation_flags(0x0800_0000); }
    let out = cmd.args(args).current_dir(dir).output().map_err(|_| "Git is niet gevonden. Installeer Git voor Windows (git-scm.com).".to_string())?;
    if out.status.success() { Ok(String::from_utf8_lossy(&out.stdout).to_string()) }
    else { Err(format!("git {} mislukt: {}", args.first().unwrap_or(&""), String::from_utf8_lossy(&out.stderr).chars().take(400).collect::<String>())) }
}

/// Clones the repo the first time, afterwards fetches. Uses the owner's own Git login.
#[tauri::command]
pub async fn self_prepare(app: tauri::AppHandle) -> Result<String, String> {
    let dir = clone_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        if dir.join(".git").is_dir() {
            git(&dir, &["fetch", "--all", "--prune"])?;
        } else {
            let parent = dir.parent().ok_or("Ongeldige map.")?;
            std::fs::create_dir_all(parent).map_err(|e| format!("Map maken mislukt: {e}"))?;
            git(parent, &["clone", REPO_URL, "the-council"])?;
        }
        let claude_dir = dir.join(".claude");
        std::fs::create_dir_all(&claude_dir).map_err(|e| format!("Map maken mislukt: {e}"))?;
        std::fs::write(claude_dir.join("settings.local.json"), SETTINGS).map_err(|e| format!("Instellingen schrijven mislukt: {e}"))?;
        // Keep the local permissions file out of commits.
        let exclude = dir.join(".git").join("info").join("exclude");
        let current = std::fs::read_to_string(&exclude).unwrap_or_default();
        if !current.contains(".claude/settings.local.json") {
            let _ = std::fs::write(&exclude, format!("{current}\n.claude/settings.local.json\n"));
        }
        Ok(dir.display().to_string())
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

/// mode "plan": read-only plan. mode "uitvoeren": edit, commit on a new branch, push, open a PR (never merge).
#[tauri::command]
pub async fn self_work(app: tauri::AppHandle, prompt: String, mode: String) -> Result<String, String> {
    let dir = clone_dir(&app)?;
    if !dir.join(".git").is_dir() { return Err("Haal eerst de repo op (knop Repo ophalen).".into()); }
    let length = prompt.chars().count();
    if length == 0 || length > 48_000 { return Err("De opdracht is leeg of te lang.".into()); }
    let (args, timeout): (Vec<&'static str>, Duration) = match mode.as_str() {
        "plan" => (vec!["-p", "--output-format", "text", "--permission-mode", "plan"], PLAN_TIMEOUT),
        "uitvoeren" => (vec!["-p", "--output-format", "text", "--permission-mode", "acceptEdits"], RUN_TIMEOUT),
        _ => return Err("Onbekende modus.".into()),
    };
    tauri::async_runtime::spawn_blocking(move || crate::providers::run_process("claude", &args, &prompt, &dir, timeout))
        .await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

#[cfg(test)]
mod tests {
    #[test]
    fn settings_are_valid_json_and_never_allow_merge() {
        let v: serde_json::Value = serde_json::from_str(super::SETTINGS).unwrap();
        let allow = v["permissions"]["allow"].as_array().unwrap();
        assert!(allow.iter().all(|a| !a.as_str().unwrap().contains("merge")));
        assert!(v["permissions"]["deny"].as_array().unwrap().iter().any(|a| a.as_str().unwrap().contains("gh pr merge")));
    }
}
