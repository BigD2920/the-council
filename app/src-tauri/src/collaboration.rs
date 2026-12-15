use serde::{Deserialize, Serialize};
use std::time::Duration;

const REPO: &str = "BigD2920/the-council";
const WORKFLOW: &str = "agent-coordination.yml";
const KEYRING_SERVICE: &str = "the-council";
const KEYRING_USER: &str = "github-collaboration-token";

#[derive(Serialize)]
pub struct CollaborationStatus {
    pub has_token: bool,
}

#[derive(Serialize)]
pub struct CollaborationBoard {
    pub claims: Vec<serde_json::Value>,
    pub pull_requests: Vec<serde_json::Value>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DispatchRequest {
    operation: String,
    claim_id: String,
    claim_issue: Option<String>,
    agent: Option<String>,
    task_summary: Option<String>,
    areas: Option<String>,
    files: Option<String>,
    issue_number: Option<String>,
    branch: Option<String>,
    status: Option<String>,
    release_status: Option<String>,
    phase: Option<String>,
    blocker: Option<String>,
    next_action: Option<String>,
    pull_request: Option<String>,
}

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER)
        .map_err(|error| format!("Windows Referentiebeheer is niet beschikbaar: {error}"))
}

fn read_token() -> Result<String, String> {
    match entry()?.get_password() {
        Ok(token) => Ok(token),
        Err(keyring::Error::NoEntry) => Err(
            "Geen coördinatiesleutel bewaard. Voeg een aparte GitHub-sleutel toe op Samenwerking."
                .into(),
        ),
        Err(error) => Err(format!("Coördinatiesleutel lezen mislukt: {error}")),
    }
}

pub fn validate_token(token: &str) -> Result<String, String> {
    let token = token.trim();
    let valid = token.starts_with("github_pat_")
        && (30..=300).contains(&token.len())
        && token.chars().all(|c| c.is_ascii_alphanumeric() || c == '_');
    if valid {
        Ok(token.to_string())
    } else {
        Err(
            "Ongeldige GitHub-sleutel. Gebruik een fine-grained token dat met github_pat_ begint."
                .into(),
        )
    }
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(20))
        .user_agent("the-council-coordination")
        .build()
        .map_err(|error| format!("Coördinatieverbinding kon niet starten: {error}"))
}

fn github_error(status: u16) -> String {
    match status {
        401 => "De coördinatiesleutel is ongeldig of verlopen. Maak een nieuwe aan.".into(),
        403 => "GitHub weigert deze actie. Controleer de repo-scope en de rechten Contents: Read, Actions: Read and write, Issues: Read-only en Pull requests: Read-only.".into(),
        404 => "De coördinatieworkflow of repo is niet gevonden. Controleer of de workflow op main staat.".into(),
        422 => "GitHub kon deze coördinatieaanvraag niet verwerken. Controleer de velden en probeer later opnieuw.".into(),
        other => format!("GitHub gaf HTTP-status {other} terug voor coördinatie."),
    }
}

async fn api_request(
    method: reqwest::Method,
    path: &str,
    token: &str,
    body: Option<serde_json::Value>,
) -> Result<reqwest::Response, String> {
    let url = format!("https://api.github.com/repos/{REPO}/{path}");
    let mut request = client()?
        .request(method, url)
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    if let Some(value) = body {
        request = request.json(&value);
    }
    request
        .send()
        .await
        .map_err(|error| format!("Geen verbinding met GitHub voor de coördinatie: {error}"))
}

async fn get_list(path: &str, token: &str) -> Result<Vec<serde_json::Value>, String> {
    let mut values = Vec::new();
    for page in 1..=11 {
        let separator = if path.contains('?') { '&' } else { '?' };
        let response = api_request(
            reqwest::Method::GET,
            &format!("{path}{separator}per_page=100&page={page}"),
            token,
            None,
        )
        .await?;
        if !response.status().is_success() {
            return Err(github_error(response.status().as_u16()));
        }
        let batch: Vec<serde_json::Value> = response.json().await.map_err(|error| {
            format!("GitHub stuurde een ongeldig coördinatieoverzicht: {error}")
        })?;
        if batch.len() > 100 {
            return Err("GitHub stuurde meer records dan gevraagd.".into());
        }
        values.extend(batch);
        if values.len() > 1_000 {
            return Err(
                "Meer dan 1.000 coördinatierecords; kan het volledige overzicht niet veilig tonen."
                    .into(),
            );
        }
        if batch.len() < 100 {
            return Ok(values);
        }
    }
    Ok(values)
}

#[tauri::command]
pub fn collaboration_status() -> Result<CollaborationStatus, String> {
    let has_token = match entry()?.get_password() {
        Ok(_) => true,
        Err(keyring::Error::NoEntry) => false,
        Err(error) => return Err(format!("Coördinatiesleutelstatus lezen mislukt: {error}")),
    };
    Ok(CollaborationStatus { has_token })
}

#[tauri::command]
pub fn collaboration_save_token(token: String) -> Result<(), String> {
    let token = validate_token(&token)?;
    entry()?
        .set_password(&token)
        .map_err(|error| format!("Coördinatiesleutel bewaren mislukt: {error}"))
}

#[tauri::command]
pub fn collaboration_delete_token() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Coördinatiesleutel verwijderen mislukt: {error}")),
    }
}

#[tauri::command]
pub async fn collaboration_list() -> Result<CollaborationBoard, String> {
    let token = read_token()?;
    let claims = get_list("issues?state=open&labels=agent-claim", &token)
        .await?
        .into_iter()
        .filter(|item| item.get("pull_request").is_none())
        .map(|item| {
            serde_json::json!({
                "number": item["number"],
                "title": item["title"],
                "html_url": item["html_url"],
                "state": item["state"],
                "body": item["body"],
                "updated_at": item["updated_at"],
                "user": item["user"]["login"],
            })
        })
        .collect();
    let pull_requests = get_list("pulls?state=open", &token)
        .await?
        .into_iter()
        .map(|item| {
            serde_json::json!({
                "number": item["number"],
                "title": item["title"],
                "html_url": item["html_url"],
                "state": item["state"],
                "body": item["body"],
                "updated_at": item["updated_at"],
                "head": item["head"]["ref"],
                "user": item["user"]["login"],
            })
        })
        .collect();
    Ok(CollaborationBoard {
        claims,
        pull_requests,
    })
}

fn checked_text(
    value: Option<String>,
    label: &str,
    max: usize,
    required: bool,
) -> Result<String, String> {
    let value = value.unwrap_or_default().trim().to_string();
    if (required && value.is_empty()) || value.len() > max || value.chars().any(|c| c.is_control())
    {
        return Err(format!(
            "{label} is leeg, te lang of bevat ongeldige tekens."
        ));
    }
    Ok(value)
}

fn validate_dispatch(request: DispatchRequest) -> Result<serde_json::Value, String> {
    let claim_id = checked_text(Some(request.claim_id), "Claim-id", 80, true)?;
    if !claim_id
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err("Claim-id mag alleen letters, cijfers en koppeltekens bevatten.".into());
    }

    let mut inputs = serde_json::Map::new();
    inputs.insert(
        "operation".into(),
        serde_json::Value::String(request.operation.clone()),
    );
    inputs.insert("claim_id".into(), serde_json::Value::String(claim_id));
    let mut add =
        |key: &str, value: Option<String>, max: usize, required: bool| -> Result<(), String> {
            if let Some(value) = value {
                let checked = checked_text(Some(value), key, max, required)?;
                inputs.insert(key.into(), serde_json::Value::String(checked));
            } else if required {
                return Err(format!("{key} is verplicht."));
            }
            Ok(())
        };

    match request.operation.as_str() {
        "claim" => {
            add("agent", request.agent, 100, true)?;
            add("task_summary", request.task_summary, 800, true)?;
            let areas = checked_text(request.areas, "Gebieden", 200, true)?;
            let allowed = [
                "updater",
                "sync",
                "selfwork",
                "providers",
                "council",
                "library",
                "rules",
                "collaboration",
            ];
            if areas.split(',').any(|area| !allowed.contains(&area.trim())) {
                return Err("Claim bevat een onbekend werkgebied.".into());
            }
            inputs.insert("areas".into(), serde_json::Value::String(areas));
            let files = request.files.unwrap_or_default().trim().to_string();
            if files.len() > 6000
                || files
                    .chars()
                    .any(|c| c.is_control() && c != '\n' && c != '\r')
            {
                return Err("Bestandspaden zijn te lang of bevatten ongeldige tekens.".into());
            }
            let paths: Vec<&str> = files
                .lines()
                .map(str::trim)
                .filter(|path| !path.is_empty())
                .collect();
            if paths.len() > 30
                || paths.iter().any(|path| {
                    path.starts_with('/')
                        || path.contains('\\')
                        || path.contains('*')
                        || path.contains('?')
                        || path
                            .split('/')
                            .any(|part| part.is_empty() || part == "." || part == "..")
                })
            {
                return Err("Gebruik maximaal 30 exacte, relatieve repo-bestandspaden.".into());
            }
            inputs.insert("files".into(), serde_json::Value::String(files));
            let issue_number = checked_text(request.issue_number, "Issue", 12, false)?;
            if !issue_number.is_empty() && issue_number.parse::<u64>().is_err() {
                return Err("Ongeldig GitHub-issuennummer.".into());
            }
            inputs.insert(
                "issue_number".into(),
                serde_json::Value::String(issue_number),
            );
            add("branch", request.branch, 160, false)?;
        }
        "update" => {
            add("claim_issue", request.claim_issue, 12, true)?;
            let status = checked_text(request.status, "Status", 32, true)?;
            if ![
                "claimed",
                "in_progress",
                "blocked",
                "awaiting_owner",
                "in_review",
                "done",
                "cancelled",
            ]
            .contains(&status.as_str())
            {
                return Err("Ongeldige claimstatus.".into());
            }
            inputs.insert("status".into(), serde_json::Value::String(status));
            add("phase", request.phase, 120, false)?;
            add("blocker", request.blocker, 500, false)?;
            add("next_action", request.next_action, 300, false)?;
            add("branch", request.branch, 160, false)?;
            let pull_request = checked_text(request.pull_request, "Pull request", 300, false)?;
            if !pull_request.is_empty()
                && !pull_request.starts_with("https://github.com/BigD2920/the-council/pull/")
            {
                return Err("Alleen pull requests uit de Council-repo zijn toegestaan.".into());
            }
            inputs.insert(
                "pull_request".into(),
                serde_json::Value::String(pull_request),
            );
        }
        "release" => {
            add("claim_issue", request.claim_issue, 12, true)?;
            let status = checked_text(request.release_status, "Vrijgavestatus", 32, true)?;
            if !["done", "cancelled"].contains(&status.as_str()) {
                return Err("Vrijgeven vereist status done of cancelled.".into());
            }
            inputs.insert("release_status".into(), serde_json::Value::String(status));
        }
        _ => return Err("Onbekende coördinatieactie.".into()),
    }
    Ok(serde_json::Value::Object(inputs))
}

#[tauri::command]
pub async fn collaboration_dispatch(request: DispatchRequest) -> Result<(), String> {
    let inputs = validate_dispatch(request)?;
    let token = read_token()?;
    let response = api_request(
        reqwest::Method::POST,
        &format!("actions/workflows/{WORKFLOW}/dispatches"),
        &token,
        Some(serde_json::json!({ "ref": "main", "inputs": inputs })),
    )
    .await?;
    if response.status().as_u16() != 204 {
        return Err(github_error(response.status().as_u16()));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(operation: &str) -> DispatchRequest {
        DispatchRequest {
            operation: operation.into(),
            claim_id: "claim-123".into(),
            claim_issue: Some("12".into()),
            agent: Some("Copilot".into()),
            task_summary: Some("Build a task board".into()),
            areas: Some("collaboration".into()),
            files: Some("app/src/collaboration.js".into()),
            issue_number: Some("20".into()),
            branch: Some("ai/copilot/live-work-coordination".into()),
            status: Some("in_progress".into()),
            release_status: Some("done".into()),
            phase: Some("Implementation".into()),
            blocker: None,
            next_action: None,
            pull_request: None,
        }
    }

    #[test]
    fn token_shape_is_validated() {
        assert!(validate_token("github_pat_abcdefghijklmnopqrstuvwxyz012345").is_ok());
        assert!(validate_token("ghp_abcdefghijklmnopqrstuvwxyz012345").is_err());
        assert!(validate_token("github_pat_bad token 123456789012345").is_err());
        assert!(validate_token("sk-example").is_err());
    }

    #[test]
    fn dispatch_allows_only_fixed_operations_and_bounded_fields() {
        assert!(validate_dispatch(request("claim")).is_ok());
        assert!(validate_dispatch(request("update")).is_ok());
        assert!(validate_dispatch(request("release")).is_ok());
        assert!(validate_dispatch(request("run-shell")).is_err());
        let mut bad = request("claim");
        bad.task_summary = Some("x".repeat(801));
        assert!(validate_dispatch(bad).is_err());
        let mut bad = request("claim");
        bad.claim_id = "claim/../../main".into();
        assert!(validate_dispatch(bad).is_err());
    }
}
