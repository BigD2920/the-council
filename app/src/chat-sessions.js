// Chat-sessies: het huidige gesprek archiveren als je een nieuwe chat start of een oude opent.
// Puur (geen DOM), zodat het los getest kan worden.

export const MAX_SESSIONS = 60;

const title = (messages = []) => {
  const first = messages.find(m => m && m.role === "user" && String(m.text || "").trim());
  const text = String(first?.text || messages[0]?.text || "Chat").replace(/\s+/g, " ").trim();
  return text.length > 60 ? text.slice(0, 57) + "…" : text || "Chat";
};

/** Bewaart het huidige gesprek van dit project als sessie (alleen als er iets in staat). */
export function archiveCurrent(data, projectId, now = new Date()) {
  data.chatSessions ??= [];
  const messages = (data.chat || []).filter(m => m.projectId === projectId);
  if (!messages.length) return null;
  const session = {
    id: "s" + now.getTime() + "-" + Math.floor(Math.random() * 1000),
    projectId,
    title: title(messages),
    at: now.toISOString(),
    messages: messages.map(m => ({ ...m })),
  };
  data.chatSessions.unshift(session);
  data.chatSessions = data.chatSessions.slice(0, MAX_SESSIONS);
  data.chat = (data.chat || []).filter(m => m.projectId !== projectId);
  return session;
}

/** Start een nieuwe chat: archiveer het huidige gesprek en laat een lege chat achter. */
export function startNewChat(data, projectId, now = new Date()) {
  const archived = archiveCurrent(data, projectId, now);
  return { archived };
}

/** Opent een bewaarde sessie: het huidige gesprek wordt eerst gearchiveerd. */
export function openSession(data, sessionId, projectId, now = new Date()) {
  data.chatSessions ??= [];
  const index = data.chatSessions.findIndex(s => s && s.id === sessionId);
  if (index < 0) return null;
  const session = data.chatSessions[index];
  archiveCurrent(data, projectId, now);
  data.chatSessions = data.chatSessions.filter(s => s && s.id !== sessionId);
  data.chat.push(...session.messages.map(m => ({ ...m, projectId })));
  return session;
}

export function removeSession(data, sessionId) {
  data.chatSessions = (data.chatSessions || []).filter(s => s && s.id !== sessionId);
}

/** Sessies van dit project, nieuwste eerst, met een korte titel. */
export function sessionsFor(data, projectId = "") {
  return (data.chatSessions || [])
    .filter(s => s && (!projectId || s.projectId === projectId))
    .map(s => ({ id: s.id, title: s.title || title(s.messages), at: s.at || "", count: Array.isArray(s.messages) ? s.messages.length : 0 }));
}
