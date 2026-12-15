// GitHub App account sign-in. No PAT, client secret, or token is exposed to the UI.
export function createGithubAuthRuntime() {
  return { status: null, pending: null, message: "", error: "", timer: null, busy: false };
}

export async function refreshGithubAuthStatus(rt, invoke) {
  try {
    rt.status = await invoke("github_auth_status");
    rt.error = "";
  } catch (error) {
    rt.status = false;
    rt.error = String(error?.message ?? error);
  }
}

export function githubAuthCard(rt, esc) {
  const state = rt.status === null ? "Aanmeldstatus controleren…" : rt.status ? "GitHub-account gekoppeld" : "Niet aangemeld";
  const pending = rt.pending;
  return `<article class="panel github-auth-card">
    <div class="paneltitle"><h3>🔐 GitHub-account</h3><span class="pill ${rt.status ? "conn-ok" : ""}">${esc(state)}</span></div>
    <p>Eenmalig aanmelden via GitHub. De Council bewaart alleen de kortlopende OAuth-sessie in de beveiligde sleutelopslag van dit apparaat. Je hoeft geen persoonlijke toegangstoken (PAT) te maken of te plakken.</p>
    ${pending ? `<div class="github-device-flow">
      <b>Bevestig deze aanmelding bij GitHub</b>
      <div class="github-user-code" id="github-user-code">${esc(pending.user_code)}</div>
      <div class="backup-actions">
        <button id="github-copy-code">Code kopiëren</button>
        <a class="primary" href="${esc(pending.verification_uri)}" target="_blank" rel="noopener noreferrer">Open GitHub om te bevestigen ↗</a>
        <button id="github-cancel" class="reject">Annuleren</button>
      </div>
      <small>De code verloopt over ongeveer ${Math.max(1, Math.ceil(pending.expires_in / 60))} minuten. De Council controleert automatisch of je hebt bevestigd.</small>
    </div>` : rt.status ? `<div class="conn-row"><button id="github-logout">GitHub loskoppelen</button></div>` : `<div class="conn-row"><button class="primary" id="github-login" ${rt.busy || rt.status === null ? "disabled" : ""}>${rt.busy ? "Aanmelden starten…" : "Aanmelden met GitHub"}</button></div>`}
    ${rt.message ? `<small class="obs-ok">${esc(rt.message)}</small>` : ""}
    ${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
    <small>GitHub geeft een korte verificatiecode. Dat is geen API-sleutel of apparaatkoppelcode; het is de beveiligde GitHub Device Flow die zonder client secret werkt. De toegang wordt beperkt tot de privédatarepo <code>the-council-data</code>.</small>
  </article>`;
}

export function bindGithubAuth({ rt, invoke, addLog, rerender, onAuthChange }) {
  const $ = selector => document.querySelector(selector);
  const clearPoll = () => {
    if (rt.timer !== null) clearTimeout(rt.timer);
    rt.timer = null;
  };

  const poll = async () => {
    if (!rt.pending) return;
    try {
      const result = await invoke("github_login_poll");
      if (result.status === "authorized") {
        clearPoll();
        rt.pending = null;
        rt.status = true;
        rt.message = "GitHub-account veilig gekoppeld. De synchronisatie wordt automatisch gestart.";
        rt.error = "";
        addLog("GitHub-account gekoppeld via beveiligde OAuth Device Flow");
        if (onAuthChange) await onAuthChange();
        rerender();
        return;
      }
      rt.message = result.message || "Wachten op GitHub-bevestiging…";
      rerender();
      const delay = Math.max(5, Number(result.interval) || 5) * 1000;
      rt.timer = setTimeout(poll, delay);
    } catch (error) {
      clearPoll();
      rt.pending = null;
      rt.error = String(error?.message ?? error);
      rt.message = "";
      rerender();
    }
  };

  const login = $("#github-login");
  if (login) login.onclick = async () => {
    if (rt.busy || rt.pending) return;
    rt.busy = true; rt.error = ""; rt.message = ""; rerender();
    try {
      const flow = await invoke("github_login_start");
      rt.pending = flow;
      rt.message = "Open GitHub en bevestig de getoonde code.";
      rerender();
      rt.timer = setTimeout(poll, Math.max(5, Number(flow.interval) || 5) * 1000);
    } catch (error) {
      rt.error = String(error?.message ?? error);
    } finally {
      rt.busy = false;
      rerender();
    }
  };

  const copy = $("#github-copy-code");
  if (copy) copy.onclick = async () => {
    const code = rt.pending?.user_code;
    if (!code) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Kopiëren wordt hier niet ondersteund; selecteer de code en kopieer ze handmatig.");
      await navigator.clipboard.writeText(code);
      rt.message = "Verificatiecode gekopieerd.";
      rt.error = "";
    } catch (error) {
      rt.error = String(error?.message ?? error);
    }
    rerender();
  };

  const cancel = $("#github-cancel");
  if (cancel) cancel.onclick = async () => {
    clearPoll();
    try { await invoke("github_login_cancel"); } catch {}
    rt.pending = null; rt.message = "Aanmelding geannuleerd."; rt.error = "";
    rerender();
  };

  const logout = $("#github-logout");
  if (logout) logout.onclick = async () => {
    clearPoll();
    try {
      await invoke("github_logout");
      rt.status = false; rt.pending = null; rt.message = "GitHub-account losgekoppeld."; rt.error = "";
      addLog("GitHub-account losgekoppeld");
      if (onAuthChange) await onAuthChange();
    } catch (error) {
      rt.error = String(error?.message ?? error);
    }
    rerender();
  };
}
