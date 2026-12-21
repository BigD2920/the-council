// ghost-text.js — pure logica voor "ghost text" (voorspelling die met Tab verschijnt)
// Buffy-deel: geen DOM, geen IO. Koppeling aan de chat-input (main.js) = eigenaar.

export const GHOST_STATES = ["idle", "suggesting", "accepted", "dismissed"];

export function normalizeInput(value) {
  return typeof value === "string" ? value : "";
}

export function shouldShowGhost(input, suggestion, isSending) {
  const text = normalizeInput(input);
  const sug = normalizeInput(suggestion);
  if (isSending) return false;
  if (text.trim() === "") return false;
  if (sug.trim() === "") return false;
  if (sug === text) return false;
  return sug.startsWith(text) || sug.length > text.length;
}

export function ghostSuffix(input, suggestion) {
  const text = normalizeInput(input);
  const sug = normalizeInput(suggestion);
  if (!shouldShowGhost(text, sug, false)) return "";
  if (sug.startsWith(text)) return sug.slice(text.length);
  return sug;
}

export function fullSuggestion(input, suggestion) {
  const text = normalizeInput(input);
  const suffix = ghostSuffix(text, suggestion);
  return text + suffix;
}

export function acceptGhost(input, suggestion) {
  const text = normalizeInput(input);
  const sug = normalizeInput(suggestion);
  if (!shouldShowGhost(text, sug, false)) return text;
  return fullSuggestion(text, sug);
}

export function dismissGhost(input) {
  return normalizeInput(input);
}

export function transitionGhost(state, event) {
  const s = GHOST_STATES.includes(state) ? state : "idle";
  if (event === "suggest" && s === "idle") return "suggesting";
  if (event === "accept" && s === "suggesting") return "accepted";
  if (event === "dismiss" && s === "suggesting") return "dismissed";
  if (event === "reset") return "idle";
  return s;
}

export function ghostHint(state) {
  if (state === "suggesting") return "Tab = accepteren, Esc = negeren";
  return "";
}
