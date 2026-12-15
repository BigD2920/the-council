//! Cross-platform credential access. Desktop uses the existing OS keyring backend;
//! Android/iOS use native Keystore/Keychain storage (never a plaintext app-data file).

const SERVICE: &str = "the-council";
#[cfg(mobile)]
const LEGACY_FILE: &str = "council-mobile-secrets.json";

#[cfg(any(mobile, test))]
use serde::Deserialize;
#[cfg(any(mobile, test))]
use std::collections::BTreeMap;

#[cfg(not(mobile))]
pub fn get_password(account: &str) -> Result<Option<String>, String> {
    let entry = keyring::Entry::new(SERVICE, account)
        .map_err(|error| format!("OS-sleutelopslag is niet beschikbaar: {error}"))?;
    match entry.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(format!("OS-sleutelopslag kon de sleutel niet lezen: {error}")),
    }
}

#[cfg(not(mobile))]
pub fn set_password(account: &str, value: &str) -> Result<(), String> {
    keyring::Entry::new(SERVICE, account)
        .and_then(|entry| entry.set_password(value))
        .map_err(|error| format!("OS-sleutelopslag kon de sleutel niet bewaren: {error}"))
}

#[cfg(not(mobile))]
pub fn delete_password(account: &str) -> Result<(), String> {
    match keyring::Entry::new(SERVICE, account)
        .map_err(|error| format!("OS-sleutelopslag is niet beschikbaar: {error}"))?
        .delete_credential()
    {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("OS-sleutelopslag kon de sleutel niet verwijderen: {error}")),
    }
}

#[cfg(mobile)]
fn mobile_store() -> &'static tauri_plugin_keyring_store::KeyringStore {
    use std::sync::OnceLock;
    static STORE: OnceLock<tauri_plugin_keyring_store::KeyringStore> = OnceLock::new();
    STORE.get_or_init(|| tauri_plugin_keyring_store::KeyringStore::new(SERVICE))
}

#[cfg(mobile)]
pub fn get_password(account: &str) -> Result<Option<String>, String> {
    mobile_store().get_password(account)
        .map_err(|error| format!("Native sleutelopslag kon de sleutel niet lezen: {error}"))
}

#[cfg(mobile)]
pub fn set_password(account: &str, value: &str) -> Result<(), String> {
    mobile_store().set_password(account, value)
        .map_err(|error| format!("Native sleutelopslag kon de sleutel niet bewaren: {error}"))
}

#[cfg(mobile)]
pub fn delete_password(account: &str) -> Result<(), String> {
    mobile_store().delete(account)
        .map_err(|error| format!("Native sleutelopslag kon de sleutel niet verwijderen: {error}"))
}

#[cfg(any(mobile, test))]
#[derive(Deserialize, Default)]
struct LegacySecretFile {
    #[serde(default)]
    entries: BTreeMap<String, Vec<u8>>,
}

#[cfg(any(mobile, test))]
fn legacy_account(key: &str) -> Result<&str, String> {
    let mut parts = key.split('\n');
    let service = parts.next().unwrap_or_default();
    let account = parts.next().unwrap_or_default();
    let target = parts.next();
    if service != SERVICE || target != Some("") || parts.next().is_some() {
        return Err("Oude mobiele sleutelopslag bevat een onbekende entry; migratie is afgebroken en het bronbestand blijft behouden.".into());
    }
    let valid = account == "github-token"
        || account.strip_prefix("api-key:").is_some_and(|id| {
            !id.is_empty() && id.len() <= 64
                && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        });
    if !valid {
        return Err("Oude mobiele sleutelopslag bevat een onbekende accountnaam; migratie is afgebroken en het bronbestand blijft behouden.".into());
    }
    Ok(account)
}

#[cfg(any(mobile, test))]
fn parse_legacy_file(bytes: &[u8]) -> Result<Vec<(String, String)>, String> {
    let legacy: LegacySecretFile = serde_json::from_slice(bytes)
        .map_err(|error| format!("Oude mobiele sleutelopslag is ongeldig; bronbestand blijft behouden: {error}"))?;
    let mut decoded = Vec::with_capacity(legacy.entries.len());
    for (key, value) in legacy.entries {
        let account = legacy_account(&key)?.to_string();
        let secret = String::from_utf8(value)
            .map_err(|_| "Oude mobiele sleutel bevat geen geldige UTF-8; bronbestand blijft behouden.".to_string())?;
        decoded.push((account, secret));
    }
    Ok(decoded)
}

#[cfg(mobile)]
pub fn migrate_legacy_mobile_secrets(app_data_dir: &std::path::Path) -> Result<(), String> {
    use std::fs;
    let path = app_data_dir.join(LEGACY_FILE);
    if !path.exists() {
        return Ok(());
    }
    let bytes = fs::read(&path)
        .map_err(|error| format!("Oude mobiele sleutels konden niet worden gelezen: {error}"))?;
    // Validate and decode every entry before writing any destination entries.
    let decoded = parse_legacy_file(&bytes)?;
    // Writes are idempotent. If one fails, keep the old file so the next launch can retry.
    for (account, secret) in decoded {
        mobile_store().set_password(&account, &secret)
            .map_err(|error| format!("Migratie van mobiele sleutels is niet voltooid; oud bestand blijft behouden: {error}"))?;
    }
    fs::remove_file(&path)
        .map_err(|error| format!("Sleutels zijn gemigreerd, maar het oude plaintext-bestand kon niet worden verwijderd: {error}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_parser_accepts_only_expected_account_shapes() {
        let valid = serde_json::json!({
            "entries": {
                "the-council\\napi-key:groq\\n": [103, 114, 111, 113, 45, 115, 101, 99, 114, 101, 116],
                "the-council\\ngithub-token\\n": [103, 104, 45, 115, 101, 99, 114, 101, 116]
            }
        });
        let parsed = parse_legacy_file(&serde_json::to_vec(&valid).unwrap()).unwrap();
        assert_eq!(parsed.len(), 2);
        assert!(parsed.contains(&("api-key:groq".into(), "groq-secret".into())));
        assert!(parsed.contains(&("github-token".into(), "gh-secret".into())));
    }

    #[test]
    fn legacy_parser_rejects_unknown_service_account_target_and_invalid_utf8() {
        for key in [
            "other-service\\napi-key:groq\\n",
            "the-council\\napi-key:Groq\\n",
            "the-council\\napi-key:groq\\ntarget",
        ] {
            let data = serde_json::json!({"entries": {key: [115, 101, 99, 114, 101, 116]}});
            assert!(parse_legacy_file(&serde_json::to_vec(&data).unwrap()).is_err());
        }
        let invalid = serde_json::json!({"entries": {"the-council\\ngithub-token\\n": [255, 254]}});
        assert!(parse_legacy_file(&serde_json::to_vec(&invalid).unwrap()).is_err());
    }
}
