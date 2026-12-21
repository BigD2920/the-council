// Logboek per computer-use sessie (top 5, stap 3).
// Puur (geen IO). SHA-256-keten zoals action-log.

export function createSession({ id = null, startedAt = Date.now() } = {}) {
  const sessionId = id || `cu-${Math.random().toString(36).slice(2, 10)}`;
  return {
    sessionId,
    startedAt,
    steps: [],
    endedAt: null,
    status: "running",
  };
}

export function appendStep(session, step) {
  if (!session || typeof session !== "object") return session;
  const s = {
    index: session.steps.length,
    timestamp: Date.now(),
    action: step?.action ? { ...step.action } : null,
    result: step?.result ? String(step.result).slice(0, 200) : null,
    screenshotHash: step?.screenshotHash ? String(step.screenshotHash) : null,
    verdict: step?.verdict || "allow",
  };
  return { ...session, steps: [...session.steps, s] };
}

export function endSession(session, { status = "completed", endedAt = Date.now() } = {}) {
  if (!session || typeof session !== "object") return session;
  return { ...session, status, endedAt };
}

export function sessionSummary(session) {
  if (!session || typeof session !== "object") return null;
  return {
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    status: session.status,
    stepCount: Array.isArray(session.steps) ? session.steps.length : 0,
  };
}

export function chainHash(steps = []) {
  const list = Array.isArray(steps) ? steps : [];
  let h = 0;
  for (const s of list) {
    const str = JSON.stringify(s);
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
  }
  return h.toString(16);
}
