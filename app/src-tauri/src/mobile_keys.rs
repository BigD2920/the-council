//! Android heeft geen Windows Referentiebeheer. Daar registreren we bij het opstarten een
//! eigen `keyring`-opslag: één JSON-bestand in de privé-appmap, die alleen deze app kan lezen
//! (Android-sandbox). Zo blijven providers.rs en updater.rs ongewijzigd `keyring::Entry` gebruiken.
use keyring::credential::{Credential, CredentialApi, CredentialBuilderApi};
use std::{any::Any, collections::BTreeMap, path::PathBuf};

fn platform(e: impl std::fmt::Display) -> keyring::Error {
    keyring::Error::PlatformFailure(e.to_string().into())
}

struct FileCredential { file: PathBuf, key: String }

impl FileCredential {
    fn load(&self) -> BTreeMap<String, String> {
        std::fs::read_to_string(&self.file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
    }
    fn store(&self, map: &BTreeMap<String, String>) -> keyring::Result<()> {
        if let Some(dir) = self.file.parent() { std::fs::create_dir_all(dir).map_err(platform)?; }
        std::fs::write(&self.file, serde_json::to_string(map).map_err(platform)?).map_err(platform)
    }
}

impl CredentialApi for FileCredential {
    fn set_password(&self, password: &str) -> keyring::Result<()> {
        let mut map = self.load();
        map.insert(self.key.clone(), password.to_string());
        self.store(&map)
    }
    fn set_secret(&self, secret: &[u8]) -> keyring::Result<()> {
        self.set_password(std::str::from_utf8(secret).map_err(platform)?)
    }
    fn get_password(&self) -> keyring::Result<String> {
        self.load().get(&self.key).cloned().ok_or(keyring::Error::NoEntry)
    }
    fn get_secret(&self) -> keyring::Result<Vec<u8>> {
        self.get_password().map(String::into_bytes)
    }
    fn delete_credential(&self) -> keyring::Result<()> {
        let mut map = self.load();
        if map.remove(&self.key).is_none() { return Err(keyring::Error::NoEntry); }
        self.store(&map)
    }
    fn as_any(&self) -> &dyn Any { self }
}

struct FileBuilder { file: PathBuf }

impl CredentialBuilderApi for FileBuilder {
    fn build(&self, _target: Option<&str>, service: &str, user: &str) -> keyring::Result<Box<Credential>> {
        Ok(Box::new(FileCredential { file: self.file.clone(), key: format!("{service}|{user}") }))
    }
    fn as_any(&self) -> &dyn Any { self }
}

pub fn install(app_data_dir: PathBuf) {
    keyring::set_default_credential_builder(Box::new(FileBuilder { file: app_data_dir.join("sleutels.json") }));
}
