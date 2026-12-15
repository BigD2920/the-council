//! The Council works on itself (owner 2026-12-15: "wees zeker dat alle software daar is dat
//! The Council aan zichzelf kan werken, dat het de repo kan gebruiken").
//!
//! Flow: check tools (git, gh, claude) -> clone the owner's repo into the app data folder ->
//! Claude Code makes a read-only plan -> after owner approval, the app creates an isolated branch.
//! Claude edits and commits only; the app validates the branch/worktree, pushes and opens a PR.
//! No agent merges production changes.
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
      "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git fetch:*)",
      "Bash(git checkout:*)", "Bash(git switch:*)",
      "Bash(gh pr view:*)", "Bash(gh pr list:*)"
    ],
    "deny": [
      "Bash(gh pr merge:*)", "Bash(gh pr create:*)", "Bash(git push:*)", "Bash(git add:*)", "Bash(git commit:*)", "Bash(git reset --hard:*)",
      "Bash(git branch -D:*)", "Bash(rm:*)", "Bash(del:*)", "Read(.env*)", "Read(.git/**)", "Edit(.git/**)", "Read(app/.secrets/**)", "Read(**/.ssh/**)", "Read(**/.aws/**)", "Read(**/.git-credentials)"
    ]
  }
}
"#;

#[derive(Serialize)]
pub struct SelfStatus {
    pub git: bool,
    pub gh: bool,
    pub gh_authenticated: bool,
    pub repo_write_access: bool,
    pub claude: bool,
    pub cloned: bool,
    pub folder: String,
}

fn clone_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app.path().app_data_dir().map_err(|e| format!("Gegevensmap niet gevonden: {e}"))?;
    Ok(base.join("zelfwerk").join("the-council"))
}

fn gh_authenticated() -> bool {
    Command::new("gh").args(["auth", "status", "--hostname", "github.com"])
        .stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
}

fn repo_write_access() -> bool {
    let output = Command::new("gh").args(["api", "repos/BigD2920/the-council", "--jq", ".permissions.push"])
        .stdout(Stdio::piped()).stderr(Stdio::null()).output();
    output.map(|o| o.status.success() && String::from_utf8_lossy(&o.stdout).trim() == "true").unwrap_or(false)
}

fn git_safe(dir: &std::path::Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; cmd.creation_flags(0x0800_0000); }
    let empty_global = dir.join(".git").join("council-empty-global-config");
    if !empty_global.exists() {
        std::fs::write(&empty_global, "").map_err(|e| format!("Veilige Git-config maken mislukt: {e}"))?;
    }
    cmd.env("GIT_CONFIG_NOSYSTEM", "1").env("GIT_CONFIG_GLOBAL", &empty_global);
    let out = cmd.args(args).current_dir(dir).output().map_err(|_| "Git is niet gevonden.".to_string())?;
    if out.status.success() { Ok(String::from_utf8_lossy(&out.stdout).to_string()) }
    else { Err(format!("Veilige git {} mislukt: {}", args.first().unwrap_or(&""), String::from_utf8_lossy(&out.stderr).chars().take(500).collect::<String>())) }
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
        git: found("git"), gh: found("gh"), gh_authenticated: gh_authenticated(),
        repo_write_access: repo_write_access(), claude: found("claude"),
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
            let remote = git(&dir, &["remote", "get-url", "origin"])?;
            if !matches!(remote.trim(), "https://github.com/BigD2920/the-council.git" | "git@github.com:BigD2920/the-council.git") {
                return Err(format!("Veiligheidscontrole: origin verwijst naar een andere repository ({}) en is niet aangepast.", remote.trim()));
            }
            git(&dir, &["fetch", "origin", "main", "--prune"])?;
        } else {
            let parent = dir.parent().ok_or("Ongeldige map.")?;
            std::fs::create_dir_all(parent).map_err(|e| format!("Map maken mislukt: {e}"))?;
            git(parent, &["clone", "--filter=blob:none", "--single-branch", "--branch", "main", REPO_URL, "the-council"])?;
        }
        // Git hooks are executable code. Point Git to an empty hooks directory,
        // then make .git/config read-only and deny Claude direct access to .git.
        let git_dir = dir.join(".git");
        let config_path = git_dir.join("config");
        if std::fs::symlink_metadata(&config_path).map(|m| m.file_type().is_symlink()).unwrap_or(false) {
            return Err("Veiligheidscontrole: .git/config is een symlink; zelfwerk is gestopt.".into());
        }
        let mut config_permissions = std::fs::metadata(&config_path)
            .map_err(|e| format!("Git-configuratie lezen mislukt: {e}"))?.permissions();
        config_permissions.set_readonly(false);
        std::fs::set_permissions(&config_path, config_permissions)
            .map_err(|e| format!("Git-configuratie ontgrendelen mislukt: {e}"))?;
        let user_name = git(&dir, &["config", "user.name"]).unwrap_or_else(|_| "The Council".to_string());
        let user_email = git(&dir, &["config", "user.email"]).unwrap_or_else(|_| "the-council@users.noreply.github.com".to_string());
        git(&dir, &["config", "user.name", &user_name])?;
        git(&dir, &["config", "user.email", &user_email])?;
        git(&dir, &["config", "commit.gpgsign", "false"])?;
        git(&dir, &["config", "core.fsmonitor", "false"])?;
        let empty_global = git_dir.join("council-empty-global-config");
        if !empty_global.exists() { std::fs::write(&empty_global, "").map_err(|e| format!("Veilige Git-config maken mislukt: {e}"))?; }
        let mut global_permissions = std::fs::metadata(&empty_global).map_err(|e| format!("Veilige Git-config controleren mislukt: {e}"))?.permissions();
        global_permissions.set_readonly(true);
        std::fs::set_permissions(&empty_global, global_permissions).map_err(|e| format!("Veilige Git-config vergrendelen mislukt: {e}"))?;
        let empty_hooks = git_dir.join("council-disabled-hooks");
        std::fs::create_dir_all(&empty_hooks).map_err(|e| format!("Veilige Git-hooksmap mislukt: {e}"))?;
        let hooks_path = empty_hooks.to_string_lossy().to_string();
        git(&dir, &["config", "core.hooksPath", &hooks_path])?;
        let mut config_permissions = std::fs::metadata(&config_path)
            .map_err(|e| format!("Git-configuratie controleren mislukt: {e}"))?.permissions();
        config_permissions.set_readonly(true);
        std::fs::set_permissions(&config_path, config_permissions)
            .map_err(|e| format!("Git-configuratie vergrendelen mislukt: {e}"))?;

        let claude_dir = dir.join(".claude");
        std::fs::create_dir_all(&claude_dir).map_err(|e| format!("Map maken mislukt: {e}"))?;
        let settings_path = claude_dir.join("settings.local.json");
        if settings_path.exists() {
            let mut permissions = std::fs::metadata(&settings_path).map_err(|e| format!("Instellingen lezen mislukt: {e}"))?.permissions();
            permissions.set_readonly(false);
            std::fs::set_permissions(&settings_path, permissions).map_err(|e| format!("Instellingen ontgrendelen mislukt: {e}"))?;
        }
        std::fs::write(&settings_path, SETTINGS).map_err(|e| format!("Instellingen schrijven mislukt: {e}"))?;
        let mut permissions = std::fs::metadata(&settings_path).map_err(|e| format!("Instellingen controleren mislukt: {e}"))?.permissions();
        permissions.set_readonly(true);
        std::fs::set_permissions(&settings_path, permissions).map_err(|e| format!("Beveiligingsinstellingen vergrendelen mislukt: {e}"))?;
        // Keep the local permissions file out of commits.
        let exclude = dir.join(".git").join("info").join("exclude");
        let current = std::fs::read_to_string(&exclude).unwrap_or_default();
        if !current.contains(".claude/settings.local.json") {
            let _ = std::fs::write(&exclude, format!("{current}\n.claude/settings.local.json\n"));
        }
        Ok(dir.display().to_string())
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

fn run_gh(args: &[&str]) -> Result<String, String> {
    let output = Command::new("gh").args(args).output()
        .map_err(|_| "GitHub CLI kon niet worden gestart.".to_string())?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        Err(format!("GitHub CLI mislukte: {}", String::from_utf8_lossy(&output.stderr).chars().take(500).collect::<String>()))
    }
}

fn is_sensitive_repo_path(path: &str) -> bool {
    let path = path.replace('\\', "/").to_ascii_lowercase();
    path.starts_with(".env") || path.contains("/.env") || path.contains(".secrets/")
        || path.starts_with(".ssh/") || path.contains("/.ssh/") || path.starts_with(".aws/") || path.contains("/.aws/")
        || path.contains(".git-credentials")
        || path.ends_with(".pem") || path.ends_with(".p12") || path.ends_with(".pfx")
        || path.ends_with(".key") || path.ends_with("/id_rsa") || path.ends_with("/id_ed25519")
        || path.ends_with("credentials.json") || path.ends_with("token.json")
}

fn prepare_task_branch(dir: &std::path::Path) -> Result<String, String> {
    let remote = git(dir, &["remote", "get-url", "origin"])?;
    if !matches!(remote.trim(), "https://github.com/BigD2920/the-council.git" | "git@github.com:BigD2920/the-council.git") {
        return Err("Zelfwerk gestopt: origin is niet de officiële The Council-repository.".into());
    }
    let status = git(dir, &["status", "--porcelain"])?;
    let branch = git(dir, &["branch", "--show-current"])?;
    if branch.trim().starts_with("council/") {
        // Resume an approved task after an app restart; never discard its working tree.
        if !status.trim().is_empty() {
            return Ok(branch.trim().to_string());
        }
        let existing = run_gh(&["pr", "list", "--repo", "BigD2920/the-council", "--head", branch.trim(), "--json", "url", "--jq", ".[0].url"]);
        if existing.as_ref().map(|url| !url.is_empty()).unwrap_or(false) {
            git(dir, &["switch", "--detach", "origin/main"])?;
        } else {
            return Ok(branch.trim().to_string());
        }
    }
    if !status.trim().is_empty() {
        return Err("De lokale repo bevat niet-opgeslagen wijzigingen. Zelfwerk stopt om ze niet te overschrijven. Bewaar of herstel ze eerst.".into());
    }
    git(dir, &["fetch", "origin", "main", "--prune"])?;
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs()).unwrap_or(0);
    let branch = format!("council/task-{stamp}");
    git(dir, &["switch", "--no-track", "--create", &branch, "origin/main"])?;
    Ok(branch)
}

fn publish_task_pr(dir: &std::path::Path, expected_branch: &str) -> Result<String, String> {
    let remote = git(dir, &["remote", "get-url", "origin"])?;
    if !matches!(remote.trim(), "https://github.com/BigD2920/the-council.git" | "git@github.com:BigD2920/the-council.git") {
        return Err("Zelfwerk gestopt: de repository-origin is tijdens de taak gewijzigd.".into());
    }
    let branch = git(dir, &["branch", "--show-current"])?;
    if branch.trim() != expected_branch || !branch.trim().starts_with("council/") {
        return Err("Zelfwerk heeft de gecontroleerde taakbranch verlaten. Er wordt niets gepusht.".into());
    }
    let status = git(dir, &["status", "--porcelain"])?;
    if status.trim().is_empty() {
        return Err("Claude heeft geen codewijzigingen achtergelaten; er wordt geen lege PR geopend.".into());
    }
    let tracked = git(dir, &["diff", "--name-only"])?;
    let staged = git(dir, &["diff", "--cached", "--name-only"])?;
    let untracked = git(dir, &["ls-files", "--others", "--exclude-standard"])?;
    if tracked.lines().chain(staged.lines()).chain(untracked.lines()).any(is_sensitive_repo_path) {
        return Err("Zelfwerk gestopt: er zijn wijzigingen aan bestanden met secrets, credentials of private keys. Er wordt niets gepusht.".into());
    }
    git_safe(dir, &["add", "-A"])?;
    let staged_paths = git(dir, &["diff", "--cached", "--name-only"])?;
    if staged_paths.lines().any(is_sensitive_repo_path) {
        return Err("Zelfwerk gestopt: een gevoelig bestand is gestaged. Er wordt niets gepusht.".into());
    }
    git_safe(dir, &["commit", "-m", "The Council: automated self-improvement"])?;
    let status_after_commit = git(dir, &["status", "--porcelain"])?;
    if !status_after_commit.trim().is_empty() {
        return Err("De app kon de werkboom niet volledig vastleggen. Er wordt niets gepusht.".into());
    }
    let count = git(dir, &["rev-list", "--count", "origin/main..HEAD"])?;
    if count.trim().parse::<u32>().unwrap_or(0) == 0 {
        return Err("Er is geen nieuwe commit ten opzichte van main. Er wordt geen lege PR geopend.".into());
    }
    let changed_paths = git(dir, &["log", "--format=", "--name-only", "origin/main..HEAD"])?;
    if changed_paths.lines().any(is_sensitive_repo_path) {
        return Err("Zelfwerk gestopt: de commitgeschiedenis bevat een bestandspad voor secrets, credentials of private keys. Er wordt niets gepusht.".into());
    }
    git(dir, &["push", "origin", expected_branch])?;
    let existing = run_gh(&["pr", "list", "--repo", "BigD2920/the-council", "--head", expected_branch, "--json", "url", "--jq", ".[0].url"]);
    let url = match existing {
        Ok(url) if !url.is_empty() => url,
        _ => {
            let body = "Automatisch voorbereid door The Council na expliciete eigenaar-goedkeuring.\n\nControleer de volledige diff, commits en alle GitHub Actions-checks voordat je deze PR samenvoegt. Deze PR wordt nooit automatisch gemerged.".to_string();
            run_gh(&["pr", "create", "--repo", "BigD2920/the-council", "--base", "main", "--head", expected_branch, "--title", "The Council: gecontroleerde zelfverbetering", "--body", &body])?
        }
    };
    git(dir, &["switch", "--detach", "origin/main"])?;
    Ok(url)
}

/// Plan is read-only. Execution edits only an isolated council/* branch.
/// The app, not the agent, validates and performs the push and PR creation.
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
    if mode == "uitvoeren" && (!gh_authenticated() || !repo_write_access()) {
        return Err("GitHub CLI is niet aangemeld met schrijfrechten voor BigD2920/the-council. Voer eerst gh auth login uit en controleer repo-toegang.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let branch = if mode == "uitvoeren" { Some(prepare_task_branch(&dir)?) } else { None };
        let output = crate::providers::run_process("claude", &args, &prompt, &dir, timeout)?;
        if let Some(branch) = branch {
            let pr = publish_task_pr(&dir, &branch)?;
            Ok(format!("{output}\n\nPull request: {pr}"))
        } else {
            Ok(output)
        }
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::is_sensitive_repo_path;
    #[test]
    fn settings_are_valid_json_and_never_allow_merge() {
        let v: serde_json::Value = serde_json::from_str(super::SETTINGS).unwrap();
        let allow = v["permissions"]["allow"].as_array().unwrap();
        assert!(allow.iter().all(|a| !a.as_str().unwrap().contains("merge")));
        let deny = v["permissions"]["deny"].as_array().unwrap();
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Bash(gh pr merge:*)"));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Bash(git push:*)"));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Bash(gh pr create:*)"));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Read(.git/**)"));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Edit(.git/**)"));
        assert!(!allow.iter().any(|a| a.as_str().unwrap().contains("git push")));
        assert!(!allow.iter().any(|a| a.as_str().unwrap().contains("git add")));
        assert!(!allow.iter().any(|a| a.as_str().unwrap().contains("git commit")));
        assert!(!allow.iter().any(|a| a.as_str().unwrap().contains("gh pr create")));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Bash(git add:*)"));
        assert!(deny.iter().any(|a| a.as_str().unwrap() == "Bash(git commit:*)"));
        assert!(!allow.iter().any(|a| a.as_str().unwrap().contains("npm test")));
        assert!(is_sensitive_repo_path("app/.secrets/update-signing-private.pem"));
        assert!(is_sensitive_repo_path(".env.production"));
        assert!(is_sensitive_repo_path("C:/.ssh/id_ed25519"));
        assert!(!is_sensitive_repo_path("app/src/main.js"));
    }
}
