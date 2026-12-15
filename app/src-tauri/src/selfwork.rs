//! The Council works on itself (owner 2026-12-15: "wees zeker dat alle software daar is dat
//! The Council aan zichzelf kan werken, dat het de repo kan gebruiken").
//!
//! Flow: check tools (git, gh, claude) -> clone the owner's repo into the app data folder ->
//! Claude Code makes a read-only plan -> after owner approval, the app creates an isolated branch.
//! Claude edits only; the app validates the branch/worktree, auto-detects AGENTS.md `claim:` areas,
//! checks for open PR claim collisions, commits with hooks disabled, pushes and opens a guard-compliant PR.
//! No agent merges production changes.
//! Permissions are a fixed allow/deny list written to the clone's .claude/settings.local.json.

use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};
use tauri::Manager;

const REPO_URL: &str = "https://github.com/BigD2920/the-council.git";
const REPO_SLUG: &str = "BigD2920/the-council";
const PLAN_TIMEOUT: Duration = Duration::from_secs(15 * 60);
const RUN_TIMEOUT: Duration = Duration::from_secs(45 * 60);
const MAX_OUTPUT_BYTES: usize = 512 * 1024;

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
    pub gh_user: String,
    pub open_claims: Vec<String>,
    pub blockers: Vec<String>,
}

#[derive(Deserialize)]
struct OpenPrSummary {
    number: u64,
    #[serde(default)]
    body: String,
}

fn clone_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let base = app.path().app_data_dir().map_err(|e| format!("Gegevensmap niet gevonden: {e}"))?;
    Ok(base.join("zelfwerk").join("the-council"))
}

fn configure_no_window(cmd: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

/// Resolves `git`, `gh`, or `claude` from PATH first, then standard Windows install folders
/// (e.g. `%APPDATA%\npm`, `%USERPROFILE%\.local\bin`, `Program Files\Git`, `Program Files\GitHub CLI`).
fn resolve_tool(tool: &str) -> Option<PathBuf> {
    #[cfg(windows)]
    {
        let mut cmd = Command::new("where");
        configure_no_window(&mut cmd);
        if let Ok(out) = cmd.arg(tool).output() {
            if out.status.success() {
                let text = String::from_utf8_lossy(&out.stdout);
                // Prefer .exe over .cmd/.ps1 if multiple matches exist.
                let lines: Vec<&str> = text.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
                if let Some(exe) = lines.iter().find(|l| l.to_ascii_lowercase().ends_with(".exe")) {
                    return Some(PathBuf::from(exe));
                }
                if let Some(cmd_file) = lines.iter().find(|l| l.to_ascii_lowercase().ends_with(".cmd")) {
                    return Some(PathBuf::from(cmd_file));
                }
                if let Some(first) = lines.first() {
                    return Some(PathBuf::from(first));
                }
            }
        }
        let user_profile = std::env::var_os("USERPROFILE").map(PathBuf::from);
        let app_data = std::env::var_os("APPDATA").map(PathBuf::from);
        let local_app_data = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
        let mut candidates: Vec<PathBuf> = Vec::new();
        match tool {
            "git" => {
                candidates.push(PathBuf::from(r"C:\Program Files\Git\cmd\git.exe"));
                candidates.push(PathBuf::from(r"C:\Program Files (x86)\Git\cmd\git.exe"));
                if let Some(la) = &local_app_data {
                    candidates.push(la.join(r"Programs\Git\cmd\git.exe"));
                }
            }
            "gh" => {
                candidates.push(PathBuf::from(r"C:\Program Files\GitHub CLI\gh.exe"));
                candidates.push(PathBuf::from(r"C:\Program Files (x86)\GitHub CLI\gh.exe"));
                if let Some(la) = &local_app_data {
                    candidates.push(la.join(r"Programs\GitHub CLI\gh.exe"));
                }
                if let Some(up) = &user_profile {
                    candidates.push(up.join(r"scoop\shims\gh.exe"));
                }
            }
            "claude" => {
                if let Some(up) = &user_profile {
                    candidates.push(up.join(r".local\bin\claude.exe"));
                }
                if let Some(ad) = &app_data {
                    candidates.push(ad.join(r"npm\claude.cmd"));
                    candidates.push(ad.join(r"npm\claude.exe"));
                }
                if let Some(la) = &local_app_data {
                    candidates.push(la.join(r"Programs\claude\claude.exe"));
                    candidates.push(la.join(r"Microsoft\WinGet\Links\claude.exe"));
                }
            }
            _ => {}
        }
        candidates.into_iter().find(|p| p.is_file())
    }
    #[cfg(not(windows))]
    {
        if let Ok(out) = Command::new("which").arg(tool).output() {
            if out.status.success() {
                let first = String::from_utf8_lossy(&out.stdout).lines().next().unwrap_or("").trim().to_string();
                if !first.is_empty() {
                    return Some(PathBuf::from(first));
                }
            }
        }
        if let Some(home) = std::env::var_os("HOME").map(PathBuf::from) {
            for rel in [".local/bin", ".npm-global/bin", ".cargo/bin"] {
                let p = home.join(rel).join(tool);
                if p.is_file() {
                    return Some(p);
                }
            }
        }
        None
    }
}

fn command_for_tool(tool: &str) -> Result<Command, String> {
    let path = resolve_tool(tool).ok_or_else(|| match tool {
        "git" => "Git is niet gevonden. Installeer Git voor Windows (winget install Git.Git).".to_string(),
        "gh" => "GitHub CLI (gh) is niet gevonden. Installeer via winget install GitHub.cli.".to_string(),
        "claude" => "Claude Code is niet gevonden. Installeer via npm install -g @anthropic-ai/claude-code.".to_string(),
        _ => format!("{tool} is niet gevonden."),
    })?;
    #[cfg(windows)]
    let mut cmd = {
        let lower = path.to_string_lossy().to_ascii_lowercase();
        if lower.ends_with(".cmd") || lower.ends_with(".bat") {
            let mut c = Command::new("cmd");
            c.arg("/C").arg(&path);
            c
        } else {
            Command::new(&path)
        }
    };
    #[cfg(not(windows))]
    let mut cmd = Command::new(&path);
    configure_no_window(&mut cmd);
    Ok(cmd)
}

fn run_gh(args: &[&str]) -> Result<String, String> {
    let mut cmd = command_for_tool("gh")?;
    let output = cmd.args(args).output()
        .map_err(|_| "GitHub CLI kon niet worden gestart.".to_string())?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        Err(format!("GitHub CLI mislukte: {}", String::from_utf8_lossy(&output.stderr).chars().take(500).collect::<String>()))
    }
}

fn gh_authenticated() -> bool {
    let Ok(mut cmd) = command_for_tool("gh") else { return false };
    cmd.args(["auth", "status", "--hostname", "github.com"])
        .stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
}

fn gh_login_user() -> String {
    run_gh(&["api", "user", "--jq", ".login"]).unwrap_or_default()
}

fn repo_write_access() -> bool {
    run_gh(&["api", &format!("repos/{REPO_SLUG}"), "--jq", ".permissions.push"])
        .map(|s| s.trim() == "true")
        .unwrap_or(false)
}

/// Extracts unique lowercase `claim: <area>` names from a PR description (mirrors scripts/guard-check.sh).
pub fn extract_claims_from_body(body: &str) -> Vec<String> {
    let mut claims = BTreeSet::new();
    for line in body.lines() {
        let trimmed = line.trim();
        if trimmed.len() >= 6 && trimmed[..6].eq_ignore_ascii_case("claim:") {
            let area = trimmed[6..].trim().split_whitespace().next().unwrap_or("").to_ascii_lowercase();
            if !area.is_empty() && area.chars().all(|c| c.is_ascii_lowercase() || c == '-') {
                claims.insert(area);
            }
        }
    }
    claims.into_iter().collect()
}

/// Lists `(pr_number, area)` for all currently open PRs on GitHub.
fn list_open_pr_claims() -> Result<Vec<(u64, String)>, String> {
    let json = run_gh(&["pr", "list", "--repo", REPO_SLUG, "--state", "open", "--limit", "50", "--json", "number,body"])?;
    let prs: Vec<OpenPrSummary> = serde_json::from_str(&json)
        .map_err(|e| format!("Open PR's konden niet gelezen worden: {e}"))?;
    let mut out = Vec::new();
    for pr in prs {
        for area in extract_claims_from_body(&pr.body) {
            out.push((pr.number, area));
        }
    }
    Ok(out)
}

/// Maps changed repository paths to AGENTS.md / scripts/guard-check.sh `claim:` area names.
pub fn detect_claim_areas<'a, I>(paths: I) -> Vec<String>
where
    I: IntoIterator<Item = &'a str>,
{
    let mut areas = BTreeSet::new();
    for raw in paths {
        let p = raw.trim().replace('\\', "/");
        if p.is_empty() {
            continue;
        }
        if p == "app/src-tauri/src/updater.rs"
            || p == ".github/workflows/release.yml"
            || p == "app/src/updates-ui.js"
            || (p.starts_with("app/scripts/") && (p.contains("sign") || p.contains("key")))
        {
            areas.insert("updater");
        }
        if p == "app/src-tauri/src/sync.rs" || p == "app/src/sync.js" {
            areas.insert("sync");
        }
        if p == "app/src-tauri/src/selfwork.rs" || p == "app/src/selfwork-ui.js" {
            areas.insert("selfwork");
        }
        if p == "app/src-tauri/src/providers.rs" || p == "app/src/connections.js" {
            areas.insert("providers");
        }
        if matches!(
            p.as_str(),
            "app/src/council-round.js"
                | "app/src/council-chat.js"
                | "app/src/specialist-teams.js"
                | "app/src/observatory.js"
                | "app/src/recommendations.js"
        ) {
            areas.insert("council");
        }
        if p == "app/src-tauri/src/library.rs" || p == "app/src/library.js" {
            areas.insert("library");
        }
        if matches!(
            p.as_str(),
            "app/src/collaboration.js"
                | "app/src/main.js"
                | "app/src/style.css"
                | "app/src-tauri/src/task_registry.rs"
                | "app/src-tauri/src/lib.rs"
                | "app/tests/task-registry-ui.test.js"
                | "docs/COORDINATION_PROTOCOL.md"
        ) {
            areas.insert("collaboration");
        }
        if matches!(
            p.as_str(),
            "AGENTS.md"
                | "AI_COLLABORATION_PROTOCOL.md"
                | "AGENT_HANDOFF.md"
                | "CHANGELOG.md"
                | ".github/workflows/guard.yml"
                | ".github/workflows/windows-build.yml"
                | "scripts/guard-check.sh"
        ) {
            areas.insert("rules");
        }
    }
    areas.into_iter().map(str::to_string).collect()
}

pub fn sanitize_branch_slug(title: &str) -> String {
    let mut slug = String::new();
    let mut last_dash = true;
    for c in title.chars() {
        let lower = c.to_ascii_lowercase();
        if lower.is_ascii_alphanumeric() {
            slug.push(lower);
            last_dash = false;
        } else if !last_dash && !slug.is_empty() {
            slug.push('-');
            last_dash = true;
        }
        if slug.len() >= 28 {
            break;
        }
    }
    let trimmed = slug.trim_matches('-');
    if trimmed.is_empty() { "task".to_string() } else { trimmed.to_string() }
}

pub fn build_pr_body(task_title: &str, claims: &[String], changed_files: &[String]) -> String {
    let mut lines = Vec::new();
    lines.push("ACTIE VOOR JOU: controleer de diff en GitHub Actions-checks (Samenwerkingsbewaker + Windows desktop build) en merge deze PR naar main als alles klopt.".to_string());
    lines.push(String::new());
    for area in claims {
        lines.push(format!("claim: {area}"));
    }
    if !claims.is_empty() {
        lines.push(String::new());
    }
    lines.push("## Automatisch voorbereid door The Council".to_string());
    if !task_title.trim().is_empty() {
        lines.push(format!("- **Taak:** {}", task_title.trim().chars().take(240).collect::<String>()));
    }
    if !changed_files.is_empty() {
        lines.push("- **Gewijzigde bestanden:**".to_string());
        for f in changed_files.iter().take(25) {
            lines.push(format!("  - `{f}`"));
        }
        if changed_files.len() > 25 {
            lines.push(format!("  - … (+{} meer)", changed_files.len() - 25));
        }
    }
    lines.push(String::new());
    lines.push("Controleer de volledige diff, commits en alle GitHub Actions-checks voordat je deze PR samenvoegt. The Council merget nooit zelf.".to_string());
    lines.join("\n")
}

fn git_safe(dir: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = command_for_tool("git")?;
    let empty_global = dir.join(".git").join("council-empty-global-config");
    if !empty_global.exists() {
        std::fs::write(&empty_global, "").map_err(|e| format!("Veilige Git-config maken mislukt: {e}"))?;
    }
    cmd.env("GIT_CONFIG_NOSYSTEM", "1").env("GIT_CONFIG_GLOBAL", &empty_global);
    let out = cmd.args(args).current_dir(dir).output().map_err(|_| "Git is niet gevonden.".to_string())?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).to_string())
    } else {
        Err(format!("Veilige git {} mislukt: {}", args.first().unwrap_or(&""), String::from_utf8_lossy(&out.stderr).chars().take(500).collect::<String>()))
    }
}

fn set_git_config_readonly(dir: &Path, readonly: bool) -> Result<(), String> {
    let config_path = dir.join(".git").join("config");
    if !config_path.exists() {
        return Ok(());
    }
    if std::fs::symlink_metadata(&config_path).map(|m| m.file_type().is_symlink()).unwrap_or(false) {
        return Err("Veiligheidscontrole: .git/config is een symlink; zelfwerk is gestopt.".into());
    }
    let mut perms = std::fs::metadata(&config_path)
        .map_err(|e| format!("Git-configuratie lezen mislukt: {e}"))?.permissions();
    perms.set_readonly(readonly);
    std::fs::set_permissions(&config_path, perms)
        .map_err(|e| format!("Git-configuratie rechten wijzigen mislukt: {e}"))
}

#[tauri::command]
pub async fn self_status(app: tauri::AppHandle) -> Result<SelfStatus, String> {
    let dir = clone_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let git_ok = resolve_tool("git").is_some();
        let gh_ok = resolve_tool("gh").is_some();
        let gh_auth = gh_ok && gh_authenticated();
        let write_ok = gh_auth && repo_write_access();
        let claude_ok = resolve_tool("claude").is_some();
        let cloned = dir.join(".git").is_dir();
        let gh_user = if gh_auth { gh_login_user() } else { String::new() };
        let open_claims = if gh_auth {
            list_open_pr_claims()
                .unwrap_or_default()
                .into_iter()
                .map(|(n, area)| format!("{area} (PR #{n})"))
                .collect()
        } else {
            Vec::new()
        };
        let mut blockers = Vec::new();
        if !git_ok { blockers.push("Git ontbreekt → winget install Git.Git".to_string()); }
        if !gh_ok { blockers.push("GitHub CLI ontbreekt → winget install GitHub.cli".to_string()); }
        else if !gh_auth { blockers.push("GitHub CLI niet aangemeld → open terminal en typ: gh auth login".to_string()); }
        else if !write_ok { blockers.push(format!("GitHub-account ({}) heeft geen schrijfrechten op {REPO_SLUG}.", if gh_user.is_empty() { "onbekend" } else { &gh_user })); }
        if !claude_ok { blockers.push("Claude Code ontbreekt → npm install -g @anthropic-ai/claude-code (daarna: claude)".to_string()); }
        SelfStatus {
            git: git_ok,
            gh: gh_ok,
            gh_authenticated: gh_auth,
            repo_write_access: write_ok,
            claude: claude_ok,
            cloned,
            folder: dir.display().to_string(),
            gh_user,
            open_claims,
            blockers,
        }
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))
}

fn git(dir: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = command_for_tool("git")?;
    let out = cmd.args(args).current_dir(dir).output()
        .map_err(|_| "Git is niet gevonden. Installeer Git voor Windows (git-scm.com).".to_string())?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).to_string())
    } else {
        Err(format!("git {} mislukt: {}", args.first().unwrap_or(&""), String::from_utf8_lossy(&out.stderr).chars().take(400).collect::<String>()))
    }
}

/// Runs Claude Code using the resolved executable (including Windows `.cmd` wrappers) with a hard timeout.
fn run_claude_process(args: &[&str], prompt: &str, cwd: &Path, timeout: Duration) -> Result<String, String> {
    let mut cmd = command_for_tool("claude")?;
    let mut child = cmd
        .args(args)
        .current_dir(cwd)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Claude Code kon niet starten ({e}). Controleer of `claude` werkt in een terminal."))?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(prompt.as_bytes());
    }
    let stdout = child.stdout.take().ok_or("Uitvoer van Claude Code niet beschikbaar.")?;
    let stderr = child.stderr.take().ok_or("Foutuitvoer van Claude Code niet beschikbaar.")?;
    let out_thread = std::thread::spawn(move || {
        use std::io::Read;
        let mut buf = Vec::new();
        let _ = stdout.take(MAX_OUTPUT_BYTES as u64).read_to_end(&mut buf);
        String::from_utf8_lossy(&buf).into_owned()
    });
    let err_thread = std::thread::spawn(move || {
        use std::io::Read;
        let mut buf = Vec::new();
        let _ = stderr.take(64 * 1024).read_to_end(&mut buf);
        String::from_utf8_lossy(&buf).into_owned()
    });

    let started = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if started.elapsed() >= timeout => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("Claude Code duurde langer dan {} minuten en is gestopt.", timeout.as_secs() / 60));
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(200)),
            Err(e) => return Err(format!("Wachten op Claude Code mislukte: {e}")),
        }
    };
    let out_text = out_thread.join().unwrap_or_default();
    let err_text = err_thread.join().unwrap_or_default();
    if status.success() {
        let trimmed = out_text.trim();
        if trimmed.is_empty() {
            Ok("Claude Code is klaar (geen tekstuitvoer).".to_string())
        } else {
            Ok(trimmed.to_string())
        }
    } else {
        let detail = if !err_text.trim().is_empty() { err_text.trim() } else { out_text.trim() };
        let short: String = detail.chars().take(600).collect();
        Err(format!("Claude Code stopte met fout: {short}"))
    }
}

/// Clones the repo the first time, afterwards fetches. Uses the owner's own Git login.
#[tauri::command]
pub async fn self_prepare(app: tauri::AppHandle) -> Result<String, String> {
    let dir = clone_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        if dir.join(".git").is_dir() {
            // Unlock .git/config before fetch/config updates so Windows never fails with Permission Denied.
            set_git_config_readonly(&dir, false)?;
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
        set_git_config_readonly(&dir, false)?;
        let user_name = git(&dir, &["config", "user.name"]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).unwrap_or_else(|| "The Council".to_string());
        let user_email = git(&dir, &["config", "user.email"]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).unwrap_or_else(|| "the-council@users.noreply.github.com".to_string());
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
        set_git_config_readonly(&dir, true)?;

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

fn is_sensitive_repo_path(path: &str) -> bool {
    let path = path.replace('\\', "/").to_ascii_lowercase();
    path.starts_with(".env") || path.contains("/.env") || path.contains(".secrets/")
        || path.starts_with(".ssh/") || path.contains("/.ssh/") || path.starts_with(".aws/") || path.contains("/.aws/")
        || path.contains(".git-credentials")
        || path.ends_with(".pem") || path.ends_with(".p12") || path.ends_with(".pfx")
        || path.ends_with(".key") || path.ends_with("/id_rsa") || path.ends_with("/id_ed25519")
        || path.ends_with("credentials.json") || path.ends_with("token.json")
}

fn prepare_task_branch(dir: &Path, task_title: &str) -> Result<String, String> {
    set_git_config_readonly(dir, false)?;
    let result = (|| -> Result<String, String> {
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
            let existing = run_gh(&["pr", "list", "--repo", REPO_SLUG, "--head", branch.trim(), "--json", "url", "--jq", ".[0].url"]);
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
        let slug = sanitize_branch_slug(task_title);
        let branch = format!("council/{slug}-{stamp}");
        git(dir, &["switch", "--no-track", "--create", &branch, "origin/main"])?;
        Ok(branch)
    })();
    // Always re-lock .git/config before returning control to Claude Code.
    let _ = set_git_config_readonly(dir, true);
    result
}

fn publish_task_pr(dir: &Path, expected_branch: &str, task_title: &str) -> Result<String, String> {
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
    let short_title: String = task_title.trim().lines().next().unwrap_or("gecontroleerde zelfverbetering").chars().take(72).collect();
    let commit_msg = format!("The Council: {}", if short_title.is_empty() { "gecontroleerde zelfverbetering" } else { &short_title });
    git_safe(dir, &["commit", "-m", &commit_msg])?;
    let status_after_commit = git(dir, &["status", "--porcelain"])?;
    if !status_after_commit.trim().is_empty() {
        return Err("De app kon de werkboom niet volledig vastleggen. Er wordt niets gepusht.".into());
    }
    let count = git(dir, &["rev-list", "--count", "origin/main..HEAD"])?;
    if count.trim().parse::<u32>().unwrap_or(0) == 0 {
        return Err("Er is geen nieuwe commit ten opzichte van main. Er wordt geen lege PR geopend.".into());
    }
    let changed_paths_raw = git(dir, &["log", "--format=", "--name-only", "origin/main..HEAD"])?;
    let changed_files: Vec<String> = changed_paths_raw
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .collect::<BTreeSet<_>>()
        .into_iter()
        .map(str::to_string)
        .collect();
    if changed_files.iter().any(|p| is_sensitive_repo_path(p)) {
        return Err("Zelfwerk gestopt: de commitgeschiedenis bevat een bestandspad voor secrets, credentials of private keys. Er wordt niets gepusht.".into());
    }
    let claims = detect_claim_areas(changed_files.iter().map(String::as_str));
    if !claims.is_empty() {
        let open_claims = list_open_pr_claims()?;
        let clashes: Vec<String> = claims
            .iter()
            .filter_map(|area| {
                let holders: Vec<String> = open_claims
                    .iter()
                    .filter(|(_, a)| a == area)
                    .map(|(n, _)| format!("#{n}"))
                    .collect();
                if holders.is_empty() { None } else { Some(format!("'{area}' ({})", holders.join(", "))) }
            })
            .collect();
        if !clashes.is_empty() {
            return Err(format!(
                "Samenwerkingsbewaker-conflict voorkomen: gebied {} is al geclaimd door een open PR. Merge of sluit die PR eerst en klik daarna op Opnieuw.",
                clashes.join(", ")
            ));
        }
    }
    git(dir, &["push", "origin", expected_branch])?;
    let existing = run_gh(&["pr", "list", "--repo", REPO_SLUG, "--head", expected_branch, "--json", "url", "--jq", ".[0].url"]);
    let url = match existing {
        Ok(url) if !url.is_empty() => url,
        _ => {
            let pr_title = format!("The Council: {}", if short_title.is_empty() { "gecontroleerde zelfverbetering" } else { &short_title });
            let body = build_pr_body(&short_title, &claims, &changed_files);
            run_gh(&["pr", "create", "--repo", REPO_SLUG, "--base", "main", "--head", expected_branch, "--title", &pr_title, "--body", &body])?
        }
    };
    set_git_config_readonly(dir, false)?;
    let switch_res = git(dir, &["switch", "--detach", "origin/main"]);
    let _ = set_git_config_readonly(dir, true);
    switch_res?;
    Ok(url)
}

/// Plan is read-only. Execution edits only an isolated council/* branch.
/// The app, not the agent, validates, generates AGENTS.md `claim:` headers, checks open PR collisions,
/// and performs the commit, push and PR creation.
#[tauri::command]
pub async fn self_work(app: tauri::AppHandle, prompt: String, mode: String, task_title: Option<String>) -> Result<String, String> {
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
    let title = task_title.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || {
        // Inject active open-PR claims into prompt so Claude avoids editing areas currently owned by another AI.
        let open_claims_note = if let Ok(open) = list_open_pr_claims() {
            if !open.is_empty() {
                let list: Vec<String> = open.into_iter().map(|(n, a)| format!("`{a}` (PR #{n})")).collect();
                format!("\n\nLet op (Samenwerkingsbewaker): deze gebieden zijn momenteel geclaimd door open PR's — raak ze NIET aan tenzij expliciet gevraagd: {}. Vermijd ook CHANGELOG.md als `rules` al bezet is.\n", list.join(", "))
            } else {
                String::new()
            }
        } else {
            String::new()
        };
        let full_prompt = if open_claims_note.is_empty() { prompt } else { format!("{prompt}{open_claims_note}") };
        let branch = if mode == "uitvoeren" { Some(prepare_task_branch(&dir, &title)?) } else { None };
        let output = run_claude_process(&args, &full_prompt, &dir, timeout)?;
        if let Some(branch) = branch {
            let pr = publish_task_pr(&dir, &branch, &title)?;
            Ok(format!("{output}\n\nPull request: {pr}"))
        } else {
            Ok(output)
        }
    }).await.map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn detect_claim_areas_matches_guard_check_rules() {
        assert_eq!(detect_claim_areas(["app/src/voice.js", "app/tests/screen-voice.test.js"]), Vec::<String>::new());
        assert_eq!(detect_claim_areas(["app/src/observatory.js"]), vec!["council"]);
        assert_eq!(detect_claim_areas(["app/src-tauri/src/selfwork.rs", "CHANGELOG.md"]), vec!["rules", "selfwork"]);
        assert_eq!(
            detect_claim_areas(["app/src/sync.js", "app/src/main.js", "app/src-tauri/src/updater.rs", "app/src/connections.js", "app/src/library.js"]),
            vec!["collaboration", "library", "providers", "sync", "updater"]
        );
    }

    #[test]
    fn build_pr_body_includes_owner_action_and_claims() {
        let body = build_pr_body("Voicechat ruisfilter verbeteren", &["council".into()], &["app/src/voice.js".into()]);
        assert!(body.starts_with("ACTIE VOOR JOU:"));
        assert!(body.contains("claim: council"));
        assert!(body.contains("app/src/voice.js"));
        assert!(body.contains("merget nooit zelf"));
    }

    #[test]
    fn extract_claims_and_branch_slug_are_safe() {
        let claims = extract_claims_from_body("ACTIE VOOR JOU: merge\n\nclaim: SelfWork\n  CLAIM: council\nnot-a-claim: foo");
        assert_eq!(claims, vec!["council", "selfwork"]);
        assert_eq!(sanitize_branch_slug("🎙️ Voicechat: ruis & stilte-detectie!"), "voicechat-ruis-stilte-detect");
        assert_eq!(sanitize_branch_slug("!!!"), "task");
    }
}
