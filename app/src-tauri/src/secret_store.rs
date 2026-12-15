//! Mobile sandbox credential store registered as the default `keyring` v3 backend on Android/iOS.
//!
//! On Windows, `providers.rs` and `updater.rs` use Windows Credential Manager via `keyring`'s
//! `windows-native` feature. On Android/iOS, `keyring` v3 has no built-in native keystore backend;
//! registering this builder in `lib.rs::run()` (under `#[cfg(mobile)]`) lets all cloud AI API keys
//! and the GitHub data-sync token persist across restarts inside the OS-isolated, FBE-encrypted
//! app sandbox (`app_data_dir()/council-mobile-secrets.json`, mode 0600 on Unix/Android).
//!
//! Secrets are NEVER written to SQLite, backups, logs, or the Git sync repository.

use keyring::credential::{
    Credential, CredentialApi, CredentialBuilder, CredentialBuilderApi, CredentialPersistence,
};
use keyring::{Error, Result};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

#[derive(Default, Serialize, Deserialize)]
struct SecretFile {
    #[serde(default)]
    entries: BTreeMap<String, Vec<u8>>,
}

fn entry_key(target: Option<&str>, service: &str, user: &str) -> String {
    format!("{service}\n{user}\n{}", target.unwrap_or(""))
}

fn io_err(error: impl std::error::Error + Send + Sync + 'static) -> Error {
    Error::PlatformFailure(Box::new(error))
}

fn load_file(path: &Path) -> Result<SecretFile> {
    if !path.exists() {
        return Ok(SecretFile::default());
    }
    let bytes = fs::read(path).map_err(io_err)?;
    serde_json::from_slice(&bytes).map_err(io_err)
}

fn save_file(path: &Path, data: &SecretFile) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(io_err)?;
    }
    let tmp = path.with_extension("json.tmp");
    let bytes = serde_json::to_vec(data).map_err(io_err)?;
    fs::write(&tmp, bytes).map_err(io_err)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp, path).map_err(io_err)?;
    Ok(())
}

struct SandboxCredential {
    path: PathBuf,
    key: String,
    lock: Arc<Mutex<()>>,
}

impl std::fmt::Debug for SandboxCredential {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("SandboxCredential(<redacted>)")
    }
}

impl CredentialApi for SandboxCredential {
    fn set_secret(&self, secret: &[u8]) -> Result<()> {
        let _guard = self.lock.lock().map_err(|_| {
            io_err(std::io::Error::new(std::io::ErrorKind::Other, "secret store lock poisoned"))
        })?;
        let mut db = load_file(&self.path)?;
        db.entries.insert(self.key.clone(), secret.to_vec());
        save_file(&self.path, &db)
    }

    fn get_secret(&self) -> Result<Vec<u8>> {
        let _guard = self.lock.lock().map_err(|_| {
            io_err(std::io::Error::new(std::io::ErrorKind::Other, "secret store lock poisoned"))
        })?;
        let db = load_file(&self.path)?;
        db.entries.get(&self.key).cloned().ok_or(Error::NoEntry)
    }

    fn delete_credential(&self) -> Result<()> {
        let _guard = self.lock.lock().map_err(|_| {
            io_err(std::io::Error::new(std::io::ErrorKind::Other, "secret store lock poisoned"))
        })?;
        let mut db = load_file(&self.path)?;
        match db.entries.remove(&self.key) {
            Some(_) => save_file(&self.path, &db),
            None => Err(Error::NoEntry),
        }
    }

    fn as_any(&self) -> &dyn std::any::Any {
        self
    }

    fn debug_fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        std::fmt::Debug::fmt(self, f)
    }
}

pub struct SandboxSecretStoreBuilder {
    path: PathBuf,
    lock: Arc<Mutex<()>>,
}

impl SandboxSecretStoreBuilder {
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            lock: Arc::new(Mutex::new(())),
        }
    }
}

impl CredentialBuilderApi for SandboxSecretStoreBuilder {
    fn build(&self, target: Option<&str>, service: &str, user: &str) -> Result<Box<Credential>> {
        Ok(Box::new(SandboxCredential {
            path: self.path.clone(),
            key: entry_key(target, service, user),
            lock: Arc::clone(&self.lock),
        }))
    }

    fn as_any(&self) -> &dyn std::any::Any {
        self
    }

    fn persistence(&self) -> CredentialPersistence {
        CredentialPersistence::UntilDelete
    }
}

#[cfg(mobile)]
pub fn install_mobile_secret_store(app: &tauri::App) {
    use tauri::Manager;
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = fs::create_dir_all(&dir);
        let builder: Box<CredentialBuilder> =
            Box::new(SandboxSecretStoreBuilder::new(dir.join("council-mobile-secrets.json")));
        keyring::set_default_credential_builder(builder);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sandbox_store_persists_reads_and_deletes_secrets() {
        let dir = std::env::temp_dir().join(format!(
            "the-council-secret-test-{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0)
        ));
        let path = dir.join("vault.json");
        let builder = SandboxSecretStoreBuilder::new(path.clone());
        let cred = builder.build(None, "the-council", "github-token").expect("build");
        assert!(matches!(cred.get_secret(), Err(Error::NoEntry)));
        cred.set_secret(b"ghp_test_secret_123").expect("set");
        assert_eq!(cred.get_secret().expect("get"), b"ghp_test_secret_123");
        // Verify persistence via a fresh credential handle to the same file.
        let cred2 = builder.build(None, "the-council", "github-token").expect("build2");
        assert_eq!(cred2.get_secret().expect("get2"), b"ghp_test_secret_123");
        assert!(format!("{cred2:?}").contains("redacted"));
        cred2.delete_credential().expect("delete");
        assert!(matches!(cred.get_secret(), Err(Error::NoEntry)));
        let _ = fs::remove_dir_all(&dir);
    }
}
