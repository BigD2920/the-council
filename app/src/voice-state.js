// Voice state machine (roadmap stap 4).
// Puur (geen IO): beheert de status van een voice-sessie.
// idle -> requesting_permission -> connecting -> listening -> thinking -> speaking
// -> interrupted -> reconnecting -> failed.

export const VOICE_STATES = Object.freeze({
  IDLE: "idle",
  REQUESTING_PERMISSION: "requesting_permission",
  CONNECTING: "connecting",
  LISTENING: "listening",
  THINKING: "thinking",
  SPEAKING: "speaking",
  INTERRUPTED: "interrupted",
  RECONNECTING: "reconnecting",
  FAILED: "failed",
});

const ALLOWED = {
  [VOICE_STATES.IDLE]: [VOICE_STATES.REQUESTING_PERMISSION, VOICE_STATES.CONNECTING, VOICE_STATES.FAILED],
  [VOICE_STATES.REQUESTING_PERMISSION]: [VOICE_STATES.CONNECTING, VOICE_STATES.IDLE, VOICE_STATES.FAILED],
  [VOICE_STATES.CONNECTING]: [VOICE_STATES.LISTENING, VOICE_STATES.RECONNECTING, VOICE_STATES.FAILED],
  [VOICE_STATES.LISTENING]: [VOICE_STATES.THINKING, VOICE_STATES.INTERRUPTED, VOICE_STATES.RECONNECTING, VOICE_STATES.FAILED, VOICE_STATES.IDLE],
  [VOICE_STATES.THINKING]: [VOICE_STATES.SPEAKING, VOICE_STATES.INTERRUPTED, VOICE_STATES.FAILED, VOICE_STATES.LISTENING],
  [VOICE_STATES.SPEAKING]: [VOICE_STATES.LISTENING, VOICE_STATES.INTERRUPTED, VOICE_STATES.RECONNECTING, VOICE_STATES.FAILED, VOICE_STATES.IDLE],
  [VOICE_STATES.INTERRUPTED]: [VOICE_STATES.LISTENING, VOICE_STATES.THINKING, VOICE_STATES.FAILED],
  [VOICE_STATES.RECONNECTING]: [VOICE_STATES.CONNECTING, VOICE_STATES.LISTENING, VOICE_STATES.FAILED],
  [VOICE_STATES.FAILED]: [VOICE_STATES.IDLE],
};

export function canTransition(from, to) {
  const list = ALLOWED[from];
  if (!list) return false;
  return list.includes(to);
}

export function transition(state, to, { reason = null, now = Date.now() } = {}) {
  if (!canTransition(state, to)) {
    return { ok: false, state, error: `Overgang van ${state} naar ${to} niet toegestaan.` };
  }
  return { ok: true, state: to, previous: state, reason: reason ? String(reason).slice(0, 200) : null, at: now };
}

export function voiceStateLabel(state) {
  switch (state) {
    case VOICE_STATES.IDLE: return "Inactief";
    case VOICE_STATES.REQUESTING_PERMISSION: return "Toestemming vragen";
    case VOICE_STATES.CONNECTING: return "Verbinden";
    case VOICE_STATES.LISTENING: return "Luisteren";
    case VOICE_STATES.THINKING: return "Denken";
    case VOICE_STATES.SPEAKING: return "Spreken";
    case VOICE_STATES.INTERRUPTED: return "Onderbroken";
    case VOICE_STATES.RECONNECTING: return "Opnieuw verbinden";
    case VOICE_STATES.FAILED: return "Mislukt";
    default: return "Onbekend";
  }
}

export function isTerminal(state) {
  return state === VOICE_STATES.IDLE || state === VOICE_STATES.FAILED;
}

export function isLive(state) {
  return [VOICE_STATES.LISTENING, VOICE_STATES.THINKING, VOICE_STATES.SPEAKING, VOICE_STATES.INTERRUPTED].includes(state);
}