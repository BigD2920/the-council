// Exact-action approval broker (05_SECURITY_PRIVACY_QA.md):
// Geen enkele computeractie zonder expliciete gebruikersgoedkeuring, gebonden aan
// de exacte actie + korte vervaltijd. Ruwe shell-opdrachten worden altijd geweigerd.

export const ALLOWED_ACTION_TYPES = ["open_url", "copy_text", "open_library_folder"];
export const DEFAULT_APPROVAL_TTL_MS = 120_000;

const FORBIDDEN_PATTERNS = /shell|exec|powershell|cmd\.exe|bash|rm\s+-rf|del\s+\/|format\s+c:/i;

function canonicalize(action) {
  const type = String(action?.type || "").trim();
  const target = String(action?.target || "").trim();
  const params = action?.params && typeof action.params === "object"
    ? Object.keys(action.params).sort().reduce((acc, k) => { acc[k] = action.params[k]; return acc; }, {})
    : {};
  return JSON.stringify({ type, target, params });
}

export function proposeAction({ type, target, params = {}, reason = "", requestedBy = "model", now = Date.now(), ttlMs = DEFAULT_APPROVAL_TTL_MS }) {
  const cleanType = String(type || "").trim();
  const cleanTarget = String(target || "").trim();
  if (!ALLOWED_ACTION_TYPES.includes(cleanType)) {
    return { ok: false, error: `Actietype '${cleanType || "onbekend"}' staat niet op de veilige allowlist.` };
  }
  if (!cleanTarget || cleanTarget.length > 1000 || FORBIDDEN_PATTERNS.test(cleanType) || FORBIDDEN_PATTERNS.test(cleanTarget)) {
    return { ok: false, error: "Ongeldig of verboden actiedoel." };
  }
  if (cleanType === "open_url") {
    if (!/^https?:\/\//i.test(cleanTarget)) {
      return { ok: false, error: "Alleen http(s)-URL's mogen worden geopend." };
    }
    let parsed;
    try {
      parsed = new URL(cleanTarget);
    } catch {
      return { ok: false, error: "Ongeldige URL." };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: "URL's met ingebouwde inloggegevens zijn niet toegestaan." };
    }
  }
  const digest = canonicalize({ type: cleanType, target: cleanTarget, params });
  return {
    ok: true,
    proposal: {
      id: "act-" + Math.random().toString(36).slice(2, 10),
      type: cleanType,
      target: cleanTarget,
      params,
      reason: String(reason || "").slice(0, 400),
      requestedBy: String(requestedBy || "model").slice(0, 120),
      digest,
      status: "pending",
      createdAt: now,
      expiresAt: now + Math.max(5_000, Math.min(600_000, Number(ttlMs) || DEFAULT_APPROVAL_TTL_MS)),
      approvedAt: null,
      consumed: false,
    },
  };
}

export function decideAction(proposal, approved, now = Date.now()) {
  if (!proposal || proposal.status !== "pending") return { ok: false, error: "Actievoorstel staat niet meer open." };
  if (now > proposal.expiresAt) {
    proposal.status = "expired";
    return { ok: false, error: "Goedkeuringsaanvraag is verlopen." };
  }
  if (!approved) {
    proposal.status = "rejected";
    return { ok: true, status: "rejected" };
  }
  proposal.status = "approved";
  proposal.approvedAt = now;
  return { ok: true, status: "approved" };
}

export function verifyAndConsumeApproval(proposal, actionToRun, now = Date.now()) {
  if (proposal?.consumed) {
    return { ok: false, error: "Goedkeuringstoken is al één keer gebruikt." };
  }
  if (!proposal || proposal.status !== "approved") {
    return { ok: false, error: "Actie is niet expliciet goedgekeurd door de gebruiker." };
  }
  if (now > proposal.expiresAt) {
    proposal.status = "expired";
    return { ok: false, error: "Goedkeuring is verlopen; vraag opnieuw toestemming." };
  }
  const actualDigest = canonicalize(actionToRun);
  if (actualDigest !== proposal.digest) {
    return { ok: false, error: "Actie wijkt af van het goedgekeurde voorstel; nieuwe goedkeuring vereist." };
  }
  proposal.consumed = true;
  proposal.status = "executed";
  return { ok: true };
}
