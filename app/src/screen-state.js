// Scherm-delen state machine (roadmap stap 5).
// Puur (geen IO): beheert de status van een schermopname-sessie.
// idle -> choosing -> capturing -> paused -> stopped -> error.

export const SCREEN_STATES = Object.freeze({
  IDLE: "idle",
  CHOOSING: "choosing",
  CAPTURING: "capturing",
  PAUSED: "paused",
  STOPPED: "stopped",
  ERROR: "error",
});

const ALLOWED = {
  [SCREEN_STATES.IDLE]: [SCREEN_STATES.CHOOSING, SCREEN_STATES.ERROR],
  [SCREEN_STATES.CHOOSING]: [SCREEN_STATES.CAPTURING, SCREEN_STATES.IDLE, SCREEN_STATES.ERROR],
  [SCREEN_STATES.CAPTURING]: [SCREEN_STATES.PAUSED, SCREEN_STATES.STOPPED, SCREEN_STATES.ERROR, SCREEN_STATES.IDLE],
  [SCREEN_STATES.PAUSED]: [SCREEN_STATES.CAPTURING, SCREEN_STATES.STOPPED, SCREEN_STATES.ERROR, SCREEN_STATES.IDLE],
  [SCREEN_STATES.STOPPED]: [SCREEN_STATES.IDLE],
  [SCREEN_STATES.ERROR]: [SCREEN_STATES.IDLE],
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

export function screenStateLabel(state) {
  switch (state) {
    case SCREEN_STATES.IDLE: return "Inactief";
    case SCREEN_STATES.CHOOSING: return "Kiezen";
    case SCREEN_STATES.CAPTURING: return "Opnemen";
    case SCREEN_STATES.PAUSED: return "Gepauzeerd";
    case SCREEN_STATES.STOPPED: return "Gestopt";
    case SCREEN_STATES.ERROR: return "Fout";
    default: return "Onbekend";
  }
}

export function isCapturing(state) {
  return state === SCREEN_STATES.CAPTURING;
}

export function isActive(state) {
  return state === SCREEN_STATES.CAPTURING || state === SCREEN_STATES.PAUSED;
}