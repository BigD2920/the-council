//! Mobile keyring adapter backed by the Android Keystore / iOS Data Protection Keychain.
//! The existing `keyring::Entry` call sites remain unchanged; only the mobile backend changes.

#[cfg(mobile)]
use keyring::credential::{
    Credential, CredentialApi, CredentialBuilder, CredentialBuilderApi, CredentialPersistence,
};
#[cfg(mobile)]
use keyring::{Error, Result};
#[cfg(mobile)]
use std::io;
#[cfg(mobile)]
use std::path::Path;
#[cfg(mobile)]
use tauri_plugin_keyring_store::KeyringStore;
#[cfg(all(mobile, target_os = "ios"))]
use tauri_plugin_keyring_store::WriteAccessibility;

#[cfg(any(mobile, test))]
const SERVICE: &str = "the-council";
#[cfg(mobile)]
const LEGACY_FILE: &str = "council-mobile-secrets.json";

#[cfg(mobile)]
fn native_store(service: impl Into<String>) -> KeyringStore {
    let store = KeyringStore::new(service);
    #[cfg(target_os = "ios")]
    {
        store.with_write_accessibility(WriteAccessibility::AfterFirstUnlockThisDeviceOnly)
    }
    #[cfg(not(target_os = "ios"))]
    {
        store
    }
}

#[cfg(mobile)]
fn map_native_error(error: impl std::fmt::Display) -> Error {
    Error::PlatformFailure(Box::new(io::Error::other(error.to_string())))
}

#[cfg(mobile)]
struct NativeCredential {
    store: KeyringStore,
    account: String,
}

#[cfg(mobile)]
impl std::fmt::Debug for NativeCredential {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("NativeCredential(<redacted>)")
    }
}

#[cfg(mobile)]
impl CredentialApi for NativeCredential {
    fn set_secret(&self, secret: &[u8]) -> Result<()> {
        self.store.set_bytes(&self.account, secret).map_err(map_native_error)
    }

    fn get_secret(&self) -> Result<Vec<u8>> {
        self.store.get_bytes(&self.account)
            .map_err(map_native_error)?
            .ok_or(Error::NoEntry)
    }

    fn delete_credential(&self) -> Result<()> {
        self.store.delete(&self.account).map_err(map_native_error)
    }

    fn as_any(&self) -> &dyn std::any::Any {
        self
    }

    fn debug_fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        std::fmt::Debug::fmt(self, f)
    }
}

#[cfg(mobile)]
struct NativeCredentialBuilder;

#[cfg(mobile)]
impl CredentialBuilderApi for NativeCredentialBuilder {
    fn build(&self, target: Option<&str>, service: &str, user: &str) -> Result<Box<Credential>> {
        // Preserve keyring's service/account/target separation. Existing app entries use no target.
        let account = match target {
            Some(target) => format!("{user}\n{target}"),
            None => user.to_string(),
        };
        Ok(Box::new(NativeCredential {
            store: native_store(service),
            account,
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
pub fn install_mobile_secret_store() {
    let builder: Box<CredentialBuilder> = Box::new(NativeCredentialBuilder);
    keyring::set_default_credential_builder(builder);
}

#[cfg(any(mobile, test))]
#[derive(serde::Deserialize, Default)]
struct LegacySecretFile {
    #[serde(default)]
    entries: std::collections::BTreeMap<String, Vec<u8>>,
}

#[cfg(any(mobile, test))]
fn legacy_account(key: &str) -> std::result::Result<&str, String> {
    let mut parts = key.split('\n');
    let service = parts.next().unwrap_or_default();
    let account = parts.next().unwrap_or_default();
    let target = parts.next();
    if service != SERVICE || target != Some("") || parts.next().is_some() {
        return Err("Oude mobiele sleutelopslag bevat een onbekende entry; bronbestand blijft behouden.".into());
    }
    let valid = account == "github-token"
        || account.strip_prefix("api-key:").is_some_and(|id| {
            !id.is_empty() && id.len() <= 64
                && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        });
    if !valid {
        return Err("Oude mobiele sleutelopslag bevat een onbekende accountnaam; bronbestand blijft behouden.".into());
    }
    Ok(account)
}

#[cfg(any(mobile, test))]
fn parse_legacy_file(bytes: &[u8]) -> std::result::Result<Vec<(String, Vec<u8>)>, String> {
    let legacy: LegacySecretFile = serde_json::from_slice(bytes)
        .map_err(|error| format!("Oude mobiele sleutelopslag is ongeldig; bronbestand blijft behouden: {error}"))?;
    let mut decoded = Vec::with_capacity(legacy.entries.len());
    for (key, secret) in legacy.entries {
        decoded.push((legacy_account(&key)?.to_string(), secret));
    }
    Ok(decoded)
}

#[cfg(mobile)]
pub fn migrate_legacy_mobile_secrets(app_data_dir: &Path) -> std::result::Result<(), String> {
    use std::fs;
    let path = app_data_dir.join(LEGACY_FILE);
    if !path.exists() {
        return Ok(());
    }
    let bytes = fs::read(&path)
        .map_err(|error| format!("Oude mobiele sleutels konden niet worden gelezen: {error}"))?;
    // Validate the complete source before writing anything. A partial failure leaves the source intact.
    let decoded = parse_legacy_file(&bytes)?;
    let store = native_store(SERVICE);
    for (account, secret) in decoded {
        let existing = store.get_bytes(&account)
            .map_err(|error| format!("Native sleutelopslag kon niet worden gecontroleerd; oud bestand blijft behouden: {error}"))?;
        // Never overwrite a credential the user may have changed after an earlier partial migration.
        if existing.is_none() {
            store.set_bytes(&account, &secret)
                .map_err(|error| format!("Migratie van mobiele sleutels is niet voltooid; oud bestand blijft behouden: {error}"))?;
        }
    }
    fs::remove_file(&path)
        .map_err(|error| format!("Sleutels zijn gemigreerd, maar het oude plaintext-bestand kon niet worden verwijderd: {error}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_parser_preserves_existing_account_bytes() {
        let data = serde_json::json!({
            "entries": {
                "the-council\napi-key:groq\n": [103, 114, 111, 113, 45, 115, 101, 99, 114, 101, 116],
                "the-council\ngithub-token\n": [103, 104, 45, 115, 101, 99, 114, 101, 116]
            }
        });
        let parsed = parse_legacy_file(&serde_json::to_vec(&data).unwrap()).unwrap();
        assert_eq!(parsed.len(), 2);
        assert!(parsed.contains(&("api-key:groq".into(), b"groq-secret".to_vec())));
        assert!(parsed.contains(&("github-token".into(), b"gh-secret".to_vec())));
    }

    #[test]
    fn legacy_parser_rejects_unknown_service_account_and_target() {
        for key in [
            "other-service\napi-key:groq\n",
            "the-council\napi-key:Groq\n",
            "the-council\napi-key:groq\ntarget",
        ] {
            let data = serde_json::json!({"entries": {key: [115, 101, 99, 114, 101, 116]}});
            assert!(parse_legacy_file(&serde_json::to_vec(&data).unwrap()).is_err());
        }
    }

    #[test]
    fn legacy_parser_rejects_invalid_json_without_panicking() {
        assert!(parse_legacy_file(b"not-json").is_err());
        assert!(parse_legacy_file(br#"{}"#).is_ok());
    }
}
