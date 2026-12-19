// Niet-onderbrekende berichtenwachtrij voor Chat & Companion.
// De gebruiker kan blijven typen en berichten (incl. screenshots) in de wachtrij zetten
// terwijl The Council bezig is; zodra het huidige antwoord klaar is wordt het volgende
// bericht automatisch verstuurd zonder de lopende ronde te onderbreken.

export const MAX_QUEUE_ITEMS = 20;

export function createChatQueue() {
  return {
    items: [],
    collapsed: false,
    draft: "",
  };
}

function projectKey(projectId) {
  return projectId == null ? "" : String(projectId);
}

export function queueForProject(queue, projectId) {
  if (!queue || !Array.isArray(queue.items)) return [];
  const key = projectKey(projectId);
  return queue.items.filter(item => projectKey(item.projectId) === key);
}

export function enqueueMessage(queue, { projectId, text = "", attachment = null } = {}) {
  const cleanText = String(text ?? "").trim();
  const cleanAttachment = attachment?.dataUrl
    ? { dataUrl: attachment.dataUrl, name: String(attachment.name || "screenshot.jpg") }
    : null;
  if (!cleanText && !cleanAttachment) return { ok: false, error: "Leeg bericht kan niet in de wachtrij." };
  if (!Array.isArray(queue.items)) queue.items = [];
  if (queue.items.length >= MAX_QUEUE_ITEMS) {
    return { ok: false, error: `De wachtrij is vol (maximaal ${MAX_QUEUE_ITEMS} berichten).` };
  }
  const item = {
    id: typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "q-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
    projectId: projectKey(projectId),
    text: cleanText,
    attachment: cleanAttachment,
    createdAt: new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" }),
  };
  queue.items.push(item);
  return { ok: true, item };
}

export function dequeueNext(queue, projectId = null) {
  if (!queue || !Array.isArray(queue.items) || !queue.items.length) return null;
  // null/undefined = globale FIFO. Elke opgegeven project-ID (ook de lege string)
  // scopet strikt op dat project; nooit terugvallen op een ander project (Issue #22).
  if (projectId !== null && projectId !== undefined) {
    const key = projectKey(projectId);
    const idx = queue.items.findIndex(item => projectKey(item.projectId) === key);
    return idx === -1 ? null : queue.items.splice(idx, 1)[0];
  }
  return queue.items.shift() || null;
}

export function removeQueued(queue, id) {
  if (!queue || !Array.isArray(queue.items)) return false;
  const before = queue.items.length;
  queue.items = queue.items.filter(item => item.id !== id);
  return queue.items.length !== before;
}

export function moveQueuedToFront(queue, id) {
  if (!queue || !Array.isArray(queue.items)) return false;
  const idx = queue.items.findIndex(item => item.id === id);
  if (idx <= 0) return false;
  const [item] = queue.items.splice(idx, 1);
  queue.items.unshift(item);
  return true;
}

export function popForEdit(queue, id) {
  if (!queue || !Array.isArray(queue.items)) return null;
  const idx = queue.items.findIndex(item => item.id === id);
  if (idx === -1) return null;
  return queue.items.splice(idx, 1)[0];
}

export function chatQueueView(queue, projectId, esc) {
  const items = queueForProject(queue, projectId);
  if (!items.length) return "";
  const rows = queue.collapsed
    ? ""
    : `<ul class="queue-list">${items
        .map((item, idx) => {
          const preview = item.text || "(Screenshot zonder tekst)";
          return `<li class="queue-item">
            <div class="queue-content">
              ${item.attachment ? `<span class="queue-thumb" title="${esc(item.attachment.name)}">🖼️</span>` : ""}
              <span class="queue-text">${esc(preview)}</span>
            </div>
            <div class="queue-actions">
              ${idx > 0 ? `<button type="button" data-queue-front="${esc(item.id)}" title="Stuur als volgende (vooraan zetten)">→</button>` : ""}
              <button type="button" data-queue-edit="${esc(item.id)}" title="Bewerken in invoerveld">✎</button>
              <button type="button" class="reject" data-queue-del="${esc(item.id)}" title="Verwijder uit wachtrij">🗑</button>
            </div>
          </li>`;
        })
        .join("")}</ul>`;
  return `<div class="chat-queue" role="region" aria-label="Berichten in wachtrij">
    <div class="queue-head">
      <div class="queue-title"><b>Berichten in wachtrij</b><span class="queue-count">${items.length}</span><small>Wordt verzonden zodra The Council klaar is</small></div>
      <button type="button" class="queue-toggle" id="queue-toggle" title="${queue.collapsed ? "Wachtrij uitklappen" : "Wachtrij inklappen"}">${queue.collapsed ? "▾" : "▴"}</button>
    </div>
    ${rows}
  </div>`;
}
