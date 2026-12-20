//! Sitrep in de app: haalt de gegenereerde `docs/sitrep/sitrep.json` op van GitHub.
//! Via Rust, omdat de CSP van de webview alleen `ipc:` toelaat. Vaste URL, geen sleutel nodig
//! (publieke repo), korte time-out en een maximumgrootte. Zie issue #220.

use std::time::Duration;

pub const SITREP_URL: &str = "https://raw.githubusercontent.com/BigD2920/the-council/main/docs/sitrep/sitrep.json";
const MAX_BYTES: usize = 3 * 1024 * 1024;

/// Controleert dat de tekst geldige sitrep-JSON is en niet te groot.
pub fn validate_sitrep(body: &str) -> Result<(), String> {
    if body.len() > MAX_BYTES { return Err("Sitrep is te groot.".into()); }
    let value: serde_json::Value = serde_json::from_str(body).map_err(|_| "Sitrep is geen geldige JSON.".to_string())?;
    if !value.is_object() || value.get("generatedAt").is_none() {
        return Err("Dit lijkt geen sitrep (generatedAt ontbreekt).".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn sitrep_fetch() -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .user_agent("the-council-desktop")
        .build()
        .map_err(|e| format!("HTTP-client: {e}"))?;
    let response = client.get(SITREP_URL).send().await.map_err(|e| format!("Sitrep ophalen mislukt: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("Sitrep ophalen mislukt: HTTP {}", response.status().as_u16()));
    }
    let body = response.text().await.map_err(|e| format!("Sitrep lezen mislukt: {e}"))?;
    validate_sitrep(&body)?;
    Ok(body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_a_sitrep() {
        assert!(validate_sitrep(r#"{"version":1,"generatedAt":"2026-12-20","fair":{"rows":[]}}"#).is_ok());
    }

    #[test]
    fn rejects_non_sitrep_json_and_garbage() {
        assert!(validate_sitrep("[]").is_err());
        assert!(validate_sitrep(r#"{"version":1}"#).is_err());
        assert!(validate_sitrep("<html>404</html>").is_err());
    }

    #[test]
    fn rejects_oversized_body() {
        let big = format!(r#"{{"generatedAt":"x","pad":"{}"}}"#, "a".repeat(MAX_BYTES));
        assert!(validate_sitrep(&big).is_err());
    }

    #[test]
    fn url_is_the_public_main_branch_file() {
        assert!(SITREP_URL.starts_with("https://raw.githubusercontent.com/BigD2920/the-council/main/"));
    }
}
