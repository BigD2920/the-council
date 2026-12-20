//! Bibliotheek (stap 3): gewone bestanden in `Documenten\The Council\Bibliotheek`,
//! met een algemeen deel en een deel per project. Verwijderen = verplaatsen naar `_Prullenbak`.
//! Claude Code kan in een bibliotheekmap werken: eerst een plan (alleen lezen), en pas na
//! goedkeuring van de gebruiker uitvoeren (bewerkingen automatisch geaccepteerd, geen shell).

use serde::Serialize;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::Manager;

pub const MAX_IMPORT_BYTES: usize = 25 * 1024 * 1024;
pub const MAX_TEXT_BYTES: u64 = 200 * 1024;
const MAX_LIST_ENTRIES: usize = 2000;
const MAX_DEPTH: usize = 6;
const TRASH: &str = "_Prullenbak";
const PLAN_TIMEOUT: Duration = Duration::from_secs(300);
const RUN_TIMEOUT: Duration = Duration::from_secs(900);
const TEXT_EXTENSIONS: &[&str] = &["txt", "md", "markdown", "csv", "json", "html", "htm", "css", "js", "ts", "py", "rs", "cs", "java", "xml", "yml", "yaml", "toml", "ini", "log", "sql", "sh", "ps1", "bat"];

#[derive(Serialize, Debug, PartialEq)]
pub struct FileEntry {
    pub path: String,
    pub size: u64,
    pub modified: u64,
    pub text: bool,
}

#[derive(Serialize, Debug, Default, PartialEq)]
pub struct Changes {
    pub added: Vec<String>,
    pub changed: Vec<String>,
    pub removed: Vec<String>,
}

#[derive(Serialize)]
pub struct TaskResult {
    pub output: String,
    pub changes: Changes,
}

/// "algemeen" of "project:<id>" → relatieve map binnen de bibliotheek.
pub fn scope_dir(scope: &str) -> Result<PathBuf, String> {
    if scope == "algemeen" {
        return Ok(PathBuf::from("Algemeen"));
    }
    if let Some(id) = scope.strip_prefix("project:") {
        if !id.is_empty() && id.len() <= 80 && id.chars().all(|c| c.is_ascii_alphanumeric() || "-_".contains(c)) {
            return Ok(Path::new("Projecten").join(id));
        }
    }
    Err("Ongeldige bibliotheekmap.".to_string())
}

/// Maakt een veilige Windows-bestandsnaam (geen mappen, geen gereserveerde namen).
pub fn sanitize_file_name(name: &str) -> Result<String, String> {
    let base = name.rsplit(['/', '\\']).next().unwrap_or("");
    let mut clean: String = base
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { '_' } else { c })
        .collect();
    clean = clean.trim().trim_end_matches(['.', ' ']).to_string();
    if clean.chars().count() > 120 {
        let (stem, ext) = split_ext(&clean);
        let keep = 120usize.saturating_sub(ext.chars().count() + 1).max(1);
        clean = format!("{}{}", stem.chars().take(keep).collect::<String>(), if ext.is_empty() { String::new() } else { format!(".{ext}") });
    }
    if clean.is_empty() || clean == "." || clean == ".." {
        return Err("Ongeldige bestandsnaam.".to_string());
    }
    let stem_upper = split_ext(&clean).0.to_ascii_uppercase();
    const RESERVED: &[&str] = &["CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"];
    if RESERVED.contains(&stem_upper.as_str()) {
        clean = format!("_{clean}");
    }
    Ok(clean)
}

fn split_ext(name: &str) -> (String, String) {
    match name.rfind('.') {
        Some(i) if i > 0 => (name[..i].to_string(), name[i + 1..].to_string()),
        _ => (name.to_string(), String::new()),
    }
}

/// Kiest "naam (2).ext" enz. als de naam al bestaat.
pub fn unique_path(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let (stem, ext) = split_ext(name);
    for n in 2..10_000 {
        let candidate = dir.join(if ext.is_empty() { format!("{stem} ({n})") } else { format!("{stem} ({n}).{ext}") });
        if !candidate.exists() {
            return candidate;
        }
    }
    dir.join(format!("{stem}-{}.{ext}", now_secs()))
}

/// Relatief pad binnen een scope-map, zonder "..", schijfletters of absolute paden.
pub fn safe_relative(rel: &str) -> Result<PathBuf, String> {
    let rel = rel.replace('\\', "/");
    let path = PathBuf::from(&rel);
    if rel.is_empty() || rel.len() > 1000 || path.is_absolute() || rel.contains(':') {
        return Err("Ongeldig pad.".to_string());
    }
    for component in path.components() {
        match component {
            Component::Normal(part) if part.to_string_lossy() != TRASH => {}
            _ => return Err("Ongeldig pad.".to_string()),
        }
    }
    Ok(path)
}

pub fn is_text_file(path: &Path) -> bool {
    path.extension()
        .map(|e| TEXT_EXTENSIONS.contains(&e.to_string_lossy().to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn now_secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn modified_secs(meta: &fs::Metadata) -> u64 {
    meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0)
}

/// Alle bestanden onder `dir` (verborgen mappen zoals .git/.claude en de prullenbak overgeslagen).
pub fn list_files(dir: &Path) -> Vec<FileEntry> {
    let mut out = Vec::new();
    walk(dir, dir, 0, &mut out);
    out.sort_by(|a, b| a.path.to_lowercase().cmp(&b.path.to_lowercase()));
    out
}

fn walk(root: &Path, dir: &Path, depth: usize, out: &mut Vec<FileEntry>) {
    if depth > MAX_DEPTH || out.len() >= MAX_LIST_ENTRIES {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        if out.len() >= MAX_LIST_ENTRIES {
            return;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name == TRASH {
            continue;
        }
        let Ok(file_type) = entry.file_type() else { continue };
        if file_type.is_symlink() {
            continue;
        }
        let path = entry.path();
        if file_type.is_dir() {
            walk(root, &path, depth + 1, out);
        } else if let Ok(meta) = entry.metadata() {
            let rel = path.strip_prefix(root).unwrap_or(&path).to_string_lossy().replace('\\', "/");
            out.push(FileEntry { text: is_text_file(&path), path: rel, size: meta.len(), modified: modified_secs(&meta) });
        }
    }
}

pub fn snapshot(dir: &Path) -> BTreeMap<String, (u64, u64)> {
    list_files(dir).into_iter().map(|f| (f.path, (f.size, f.modified))).collect()
}

pub fn diff(before: &BTreeMap<String, (u64, u64)>, after: &BTreeMap<String, (u64, u64)>) -> Changes {
    let mut changes = Changes::default();
    for (path, meta) in after {
        match before.get(path) {
            None => changes.added.push(path.clone()),
            Some(old) if old != meta => changes.changed.push(path.clone()),
            _ => {}
        }
    }
    changes.removed = before.keys().filter(|p| !after.contains_key(*p)).cloned().collect();
    changes
}

pub fn import_into(dir: &Path, name: &str, bytes: &[u8]) -> Result<String, String> {
    if bytes.len() > MAX_IMPORT_BYTES {
        return Err("Bestand is groter dan 25 MB.".to_string());
    }
    let name = sanitize_file_name(name)?;
    fs::create_dir_all(dir).map_err(|e| format!("Map kon niet worden gemaakt: {e}"))?;
    let target = unique_path(dir, &name);
    fs::write(&target, bytes).map_err(|e| format!("Bestand kon niet worden bewaard: {e}"))?;
    Ok(target.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or(name))
}

/// Pad binnen `dir`, gecontroleerd na het oplossen van links.
pub fn resolve_existing(dir: &Path, rel: &str) -> Result<PathBuf, String> {
    let rel = safe_relative(rel)?;
    let full = dir.join(rel);
    let canonical_dir = dir.canonicalize().map_err(|_| "Bibliotheekmap bestaat niet.".to_string())?;
    let canonical = full.canonicalize().map_err(|_| "Bestand niet gevonden.".to_string())?;
    if !canonical.starts_with(&canonical_dir) {
        return Err("Ongeldig pad.".to_string());
    }
    Ok(canonical)
}

pub fn read_text_in(dir: &Path, rel: &str) -> Result<String, String> {
    let path = resolve_existing(dir, rel)?;
    if !is_text_file(&path) {
        return Err("Alleen tekstbestanden kunnen als context worden gelezen.".to_string());
    }
    let meta = fs::metadata(&path).map_err(|_| "Bestand niet gevonden.".to_string())?;
    if meta.len() > MAX_TEXT_BYTES {
        return Err("Bestand is groter dan 200 kB en wordt niet als context gebruikt.".to_string());
    }
    let bytes = fs::read(&path).map_err(|e| format!("Bestand kon niet worden gelezen: {e}"))?;
    Ok(String::from_utf8_lossy(&bytes).to_string())
}

pub fn trash_in(root: &Path, dir: &Path, rel: &str) -> Result<(), String> {
    let path = resolve_existing(dir, rel)?;
    if !path.is_file() {
        return Err("Alleen bestanden kunnen naar de prullenbak.".to_string());
    }
    let trash = root.join(TRASH);
    fs::create_dir_all(&trash).map_err(|e| format!("Prullenbak kon niet worden gemaakt: {e}"))?;
    let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "bestand".into());
    let target = unique_path(&trash, &format!("{}-{name}", now_secs()));
    fs::rename(&path, &target).map_err(|e| format!("Verplaatsen naar prullenbak mislukt: {e}"))
}

fn library_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let docs = app.path().document_dir().map_err(|e| format!("Documentenmap niet gevonden: {e}"))?;
    let root = docs.join("The Council").join("Bibliotheek");
    fs::create_dir_all(root.join("Algemeen")).map_err(|e| format!("Bibliotheek kon niet worden gemaakt: {e}"))?;
    Ok(root)
}

fn scope_path(app: &tauri::AppHandle, scope: &str) -> Result<(PathBuf, PathBuf), String> {
    let root = library_root(app)?;
    let dir = root.join(scope_dir(scope)?);
    fs::create_dir_all(&dir).map_err(|e| format!("Map kon niet worden gemaakt: {e}"))?;
    Ok((root, dir))
}

#[tauri::command]
pub fn library_root_path(app: tauri::AppHandle) -> Result<String, String> {
    library_root(&app).map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn library_list(app: tauri::AppHandle, scope: String) -> Result<Vec<FileEntry>, String> {
    let (_, dir) = scope_path(&app, &scope)?;
    Ok(list_files(&dir))
}

#[tauri::command]
pub fn library_import(app: tauri::AppHandle, scope: String, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let (_, dir) = scope_path(&app, &scope)?;
    import_into(&dir, &name, &bytes)
}

/// Kern van mapimport: schrijft elke (relatief pad, bytes) naar `dir`, behoudt de structuur.
/// Veilig: paden lopen via `safe_relative` en kunnen dus niet buiten `dir` uitkomen.
pub fn import_many_into(dir: &Path, entries: &[(String, Vec<u8>)]) -> Result<Vec<String>, String> {
    fs::create_dir_all(dir).map_err(|e| format!("Map kon niet worden gemaakt: {e}"))?;
    let mut saved = Vec::with_capacity(entries.len());
    for (rel, bytes) in entries {
        let rel = safe_relative(rel)?;
        if bytes.len() > MAX_IMPORT_BYTES {
            return Err(format!("Bestand {} is groter dan 25 MB.", rel.display()));
        }
        let target_dir = dir.join(rel.parent().unwrap_or_else(|| Path::new("")));
        fs::create_dir_all(&target_dir).map_err(|e| format!("Map kon niet worden gemaakt: {e}"))?;
        let name = rel.file_name().ok_or("Ongeldig bestandspad.")?;
        let target = unique_path(&target_dir, &name.to_string_lossy());
        fs::write(&target, &bytes).map_err(|e| format!("Bestand {} kon niet worden bewaard: {e}", rel.display()))?;
        saved.push(rel.to_string_lossy().replace('\\', "/"));
    }
    Ok(saved)
}

/// Importeert meerdere bestanden tegelijk en behoudt de mapstructuur (relatief pad per bestand).
#[tauri::command]
pub fn library_import_many(app: tauri::AppHandle, scope: String, entries: Vec<(String, Vec<u8>)>) -> Result<Vec<String>, String> {
    let (_, dir) = scope_path(&app, &scope)?;
    import_many_into(&dir, &entries)
}

#[tauri::command]
pub fn library_read_text(app: tauri::AppHandle, scope: String, path: String) -> Result<String, String> {
    let (_, dir) = scope_path(&app, &scope)?;
    read_text_in(&dir, &path)
}

#[tauri::command]
pub fn library_trash(app: tauri::AppHandle, scope: String, path: String) -> Result<(), String> {
    let (root, dir) = scope_path(&app, &scope)?;
    trash_in(&root, &dir, &path)
}

#[tauri::command]
pub fn library_open_folder(app: tauri::AppHandle, scope: String) -> Result<(), String> {
    let (_, dir) = scope_path(&app, &scope)?;
    #[cfg(windows)]
    {
        std::process::Command::new("explorer.exe").arg(&dir).spawn().map(|_| ()).map_err(|e| format!("Verkenner kon niet openen: {e}"))
    }
    #[cfg(not(windows))]
    {
        let _ = dir;
        Err("Map openen werkt alleen op Windows.".to_string())
    }
}

/// mode "plan": Claude leest en maakt een plan, wijzigt niets.
/// mode "uitvoeren": alleen na goedkeuring in de app; bewerkingen in de map worden geaccepteerd,
/// shell-opdrachten en andere tools met toestemming worden in print-modus geweigerd.
#[tauri::command]
pub async fn claude_task(app: tauri::AppHandle, scope: String, prompt: String, mode: String) -> Result<TaskResult, String> {
    let (_, dir) = scope_path(&app, &scope)?;
    let length = prompt.chars().count();
    if length == 0 || length > 48_000 {
        return Err("De opdracht is leeg of te lang.".to_string());
    }
    let (args, timeout): (Vec<&'static str>, Duration) = match mode.as_str() {
        "plan" => (vec!["-p", "--output-format", "text", "--permission-mode", "plan"], PLAN_TIMEOUT),
        "uitvoeren" => (vec!["-p", "--output-format", "text", "--permission-mode", "acceptEdits"], RUN_TIMEOUT),
        _ => return Err("Onbekende modus.".to_string()),
    };
    tauri::async_runtime::spawn_blocking(move || {
        let before = snapshot(&dir);
        let output = crate::providers::run_process("claude", &args, &prompt, &dir, timeout)?;
        let changes = diff(&before, &snapshot(&dir));
        Ok(TaskResult { output, changes })
    })
    .await
    .map_err(|e| format!("Achtergrondtaak mislukt: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("council-lib-test-{name}-{}", now_secs() ^ std::process::id() as u64));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn scopes_are_validated() {
        assert_eq!(scope_dir("algemeen").unwrap(), PathBuf::from("Algemeen"));
        assert_eq!(scope_dir("project:council-core").unwrap(), Path::new("Projecten").join("council-core"));
        assert!(scope_dir("project:../x").is_err());
        assert!(scope_dir("project:").is_err());
        assert!(scope_dir("C:\\Windows").is_err());
    }

    #[test]
    fn file_names_are_sanitized() {
        assert_eq!(sanitize_file_name("C:\\Users\\x\\rapport.pdf").unwrap(), "rapport.pdf");
        assert_eq!(sanitize_file_name("../../etc/passwd").unwrap(), "passwd");
        assert_eq!(sanitize_file_name("a<b>c?.txt").unwrap(), "a_b_c_.txt");
        assert_eq!(sanitize_file_name("CON.txt").unwrap(), "_CON.txt");
        assert_eq!(sanitize_file_name("notitie. ").unwrap(), "notitie");
        assert!(sanitize_file_name("..").is_err());
        assert!(sanitize_file_name("   ").is_err());
        let long = format!("{}.md", "x".repeat(300));
        let clean = sanitize_file_name(&long).unwrap();
        assert!(clean.chars().count() <= 120 && clean.ends_with(".md"));
    }

    #[test]
    fn relative_paths_cannot_escape() {
        assert!(safe_relative("map/bestand.txt").is_ok());
        assert!(safe_relative("../geheim.txt").is_err());
        assert!(safe_relative("/etc/passwd").is_err());
        assert!(safe_relative("C:/Windows/win.ini").is_err());
        assert!(safe_relative("_Prullenbak/x.txt").is_err());
        assert!(safe_relative("").is_err());
    }

    #[test]
    fn import_list_read_and_trash() {
        let root = temp_dir("flow");
        let dir = root.join("Algemeen");
        assert_eq!(import_into(&dir, "notitie.md", b"# Hallo").unwrap(), "notitie.md");
        assert_eq!(import_into(&dir, "notitie.md", b"tweede").unwrap(), "notitie (2).md");
        import_into(&dir, "logo.png", &[0u8, 1, 2]).unwrap();
        let files = list_files(&dir);
        assert_eq!(files.iter().map(|f| f.path.as_str()).collect::<Vec<_>>(), vec!["logo.png", "notitie (2).md", "notitie.md"]);
        assert!(files.iter().find(|f| f.path == "notitie.md").unwrap().text);
        assert!(!files.iter().find(|f| f.path == "logo.png").unwrap().text);
        assert_eq!(read_text_in(&dir, "notitie.md").unwrap(), "# Hallo");
        assert!(read_text_in(&dir, "logo.png").is_err());
        assert!(read_text_in(&dir, "../Algemeen/notitie.md").is_err());
        trash_in(&root, &dir, "notitie.md").unwrap();
        assert!(!dir.join("notitie.md").exists());
        assert_eq!(fs::read_dir(root.join(TRASH)).unwrap().count(), 1);
        assert_eq!(list_files(&dir).len(), 2, "trash is not listed");
        assert!(import_into(&dir, "groot.bin", &vec![0u8; MAX_IMPORT_BYTES + 1]).is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn import_many_preserves_structure_and_blocks_traversal() {
        let root = temp_dir("many");
        let saved = import_many_into(&root, &[
            ("sub/notes.txt".into(), b"hallo".to_vec()),
            ("sub/deep/data.md".into(), b"# data".to_vec()),
            ("top.txt".into(), b"top".to_vec()),
        ]).unwrap();
        assert_eq!(saved.len(), 3);
        assert!(root.join("sub/notes.txt").exists());
        assert!(root.join("sub/deep/data.md").exists());
        assert!(root.join("top.txt").exists());
        assert!(import_many_into(&root, &[("../escape.txt".into(), b"x".to_vec())]).is_err());
        assert!(import_many_into(&root, &[("/etc/passwd".into(), b"x".to_vec())]).is_err());
        assert!(import_many_into(&root, &[("a/../../b.txt".into(), b"x".to_vec())]).is_err());
        assert_eq!(list_files(&root).len(), 3, "geen bestand van geprobeerde onveilige paden");
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn diff_reports_added_changed_removed() {
        let mut before = BTreeMap::new();
        before.insert("a.txt".to_string(), (1, 1));
        before.insert("b.txt".to_string(), (1, 1));
        let mut after = BTreeMap::new();
        after.insert("a.txt".to_string(), (2, 5));
        after.insert("c.txt".to_string(), (1, 1));
        let d = diff(&before, &after);
        assert_eq!(d, Changes { added: vec!["c.txt".into()], changed: vec!["a.txt".into()], removed: vec!["b.txt".into()] });
    }
}
