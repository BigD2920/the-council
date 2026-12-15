# GitHub account sign-in for The Council

The Council uses a GitHub App user access token for the private workspace repository. Users do **not** create or paste a personal access token (PAT). No GitHub App client secret is embedded in the Windows or Android app.

## One-time owner setup

1. Open GitHub **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Name it, for example, **The Council Workspace**. Set the homepage URL to `https://github.com/BigD2920/the-council`.
3. Under **Repository permissions**, grant only **Contents: Read and write**. Metadata read-only is the automatic baseline permission. Do not grant administration, workflows, issues, pull requests, actions, or account permissions.
4. Enable **Device Flow** in the GitHub App's optional features.
5. Keep user access token expiration enabled. The app requests `offline_access` so GitHub returns an expiring access token and a rotating refresh token.
6. Install the GitHub App on the owner's account and select **Only select repositories → the-council-data**. Do not install it on the public source-code repository.
7. In the Council source repository, open **Settings → Secrets and variables → Actions → Variables** and add:
   - Name: `COUNCIL_GITHUB_APP_CLIENT_ID`
   - Value: the GitHub App **Client ID** (not the App ID and not a client secret).

The Client ID is a public identifier, so it belongs in an Actions **variable**, not a secret. GitHub rejects Actions variable names beginning with `GITHUB_`; therefore use `COUNCIL_GITHUB_APP_CLIENT_ID`. The Android and signed Windows release workflows map it into the Rust compile-time environment as `GITHUB_APP_CLIENT_ID`. If it is absent, sign-in fails closed with a setup message.

## First sign-in on each device

1. Open The Council → Settings → GitHub-account → **Aanmelden met GitHub**.
2. The app opens the GitHub device verification page and shows a short one-time user code. Enter that code on GitHub and approve the app.
3. The app polls at GitHub's required interval, verifies access to `the-council-data`, and stores the access/refresh tokens in the device's OS-backed secure credential store.
4. After authorization, The Council automatically enables workspace synchronization on that device. You can inspect its status under **Updates en synchronisatie** and switch it off there if desired.

The short verification code is part of GitHub's standard Device Flow. It is not a PAT, API key, or a code used to pair devices. GitHub requires this confirmation for headless/desktop sign-in; eliminating even this step would require a hosted OAuth callback/broker and its hosting, privacy, and operational trade-offs. No broker or paid service is enabled here.

## Security and scope

- The access token is requested with `repository_id` for the private `the-council-data` repository and is checked against that repository before it is stored.
- The GitHub App must have Contents read/write on that repository; the user must also have write access.
- Tokens remain in Windows Credential Manager / Android Keystore-backed storage and are never returned to frontend JavaScript, synchronized, or logged.
- Access tokens expire after eight hours; refresh tokens rotate and expire after six months. The app stores the new pair after a successful refresh.
- Disconnecting removes the OAuth session and any legacy PAT credential.
- Public release checks do not require a GitHub token.
- This app does not receive write permission to `the-council`; self-work PR creation continues to use the separate owner-authorized workflow.
