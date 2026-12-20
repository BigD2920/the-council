// Integratiehub: importeert gegevens uit exportbestanden van andere diensten.
// Alles gebeurt lokaal - geen netwerk, geen sleutels. De parsers zijn puur en begrensd,
// zodat een groot of kapot bestand nooit de app laat hangen.

export const MAX_CONVERSATIONS = 200;
export const MAX_MESSAGES = 4000;
export const MAX_BOOKMARKS = 3000;
export const MAX_MAILS = 1500;
export const MAX_TEXT = 20_000;

export const IMPORT_KINDS = [
  ["auto", "Automatisch herkennen"],
  ["chat", "AI-chats (Claude of ChatGPT-export)"],
  ["bookmarks", "Browserbladwijzers (HTML)"],
  ["mail", "E-mail (mbox of eml)"],
];

const clip = (value, max = MAX_TEXT) => {
  const text = String(value ?? "");
  return text.length > max ? text.slice(0, max) + "…" : text;
};

const decodeEntities = value => String(value ?? "")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");

const stripTags = value => decodeEntities(String(value ?? "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

const isoDate = value => {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "number") return new Date(value * (value > 1e12 ? 1 : 1000)).toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
};

/** Kiest het type import op basis van bestandsnaam en inhoud. */
export function detectImportKind(fileName = "", text = "") {
  const name = String(fileName).toLowerCase();
  const sample = String(text).slice(0, 2000).trim();
  if (/\.(mbox)$/.test(name) || /^from .+\r?\n/i.test(sample)) return "mail";
  if (/\.(eml)$/.test(name) || /^(from|subject|date):.*\r?\n/im.test(sample) && /mime-version/i.test(sample)) return "mail";
  if (/\.(html?)$/.test(name) || /<a\s[^>]*href=/i.test(sample) && /<dt|<dl/i.test(sample)) return "bookmarks";
  if (/\.(json)$/.test(name) || /^[\[{]/.test(sample)) return "chat";
  return "chat";
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.conversations)) return value.conversations;
  if (value && Array.isArray(value.data)) return value.data;
  return [];
}

/** Claude-export: [{ name, created_at, chat_messages: [{ sender: human|assistant, text }] }] */
export function parseClaudeExport(text) {
  const conversations = [];
  for (const raw of asArray(JSON.parse(text))) {
    if (conversations.length >= MAX_CONVERSATIONS) break;
    const title = clip(raw?.name || raw?.title || "Claude-gesprek", 160);
    const messages = (Array.isArray(raw?.chat_messages) ? raw.chat_messages : [])
      .map(m => ({
        role: m?.sender === "human" || m?.sender === "user" ? "user" : "assistant",
        text: clip(Array.isArray(m?.content) ? m.content.map(c => c?.text || "").join("\n") : m?.text),
        at: isoDate(m?.created_at),
      }))
      .filter(m => m.text.trim());
    if (messages.length) conversations.push({ title, messages });
  }
  return conversations;
}

/** ChatGPT-export: [{ title, mapping: { id: { message: { author: { role }, content: { parts } } } } }] */
export function parseChatGptExport(text) {
  const conversations = [];
  for (const raw of asArray(JSON.parse(text))) {
    if (conversations.length >= MAX_CONVERSATIONS) break;
    const nodes = raw?.mapping && typeof raw.mapping === "object" ? Object.values(raw.mapping) : [];
    const messages = nodes
      .map(node => {
        const m = node?.message;
        if (!m) return null;
        const role = m.author?.role;
        if (role !== "user" && role !== "assistant") return null;
        const parts = Array.isArray(m.content?.parts) ? m.content.parts : [];
        const text = clip(parts.filter(p => typeof p === "string").join("\n"));
        return text.trim() ? { role, text, at: isoDate(m.create_time) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (a.at || "").localeCompare(b.at || ""));
    if (messages.length) conversations.push({ title: clip(raw?.title || "ChatGPT-gesprek", 160), messages });
  }
  return conversations;
}

/** Bladwijzers uit een browser-export: <DT><A HREF="url">titel</A> */
export function parseBookmarksHtml(text) {
  const bookmarks = [];
  const re = /<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = re.exec(String(text))) && bookmarks.length < MAX_BOOKMARKS) {
    const url = decodeEntities(match[1]).trim();
    if (!/^https?:\/\//i.test(url)) continue;
    bookmarks.push({ url: clip(url, 1000), title: stripTags(match[2]) || url, at: "" });
  }
  return bookmarks;
}

function parseMailHeaders(block) {
  const head = block.split(/\r?\n\r?\n/)[0] || "";
  const header = name => {
    const m = head.match(new RegExp("^" + name + ":\\s*(.*)$", "im"));
    return m ? m[1].trim() : "";
  };
  return { from: header("From"), subject: header("Subject"), date: header("Date") };
}

/** E-mail uit een mbox- of eml-bestand; alleen kop en leesbare tekst, begrensd. */
export function parseMail(text) {
  const raw = String(text);
  const blocks = raw.split(/^From .*\r?\n/m).filter(b => b.trim());
  const mails = [];
  for (const block of blocks) {
    if (mails.length >= MAX_MAILS) break;
    const { from, subject, date } = parseMailHeaders(block);
    const body = block.split(/\r?\n\r?\n/).slice(1).join("\n\n")
      .replace(/=\r?\n/g, "")
      .replace(/\r?\n/g, "\n");
    mails.push({ from: clip(from, 200), subject: clip(subject || "(geen onderwerp)", 200), at: isoDate(date), text: clip(body.trim()) });
  }
  return mails;
}

/** Leest een bestand en geeft een genormaliseerd resultaat met aantallen. */
export function parseImport(text, kind) {
  const source = String(text ?? "");
  const result = { kind, conversations: [], bookmarks: [], mails: [], error: "" };
  try {
    if (kind === "bookmarks") result.bookmarks = parseBookmarksHtml(source);
    else if (kind === "mail") result.mails = parseMail(source);
    else {
      // Chat: Claude of ChatGPT - hetzelfde JSON-type, andere structuur.
      const conversations = source.includes("\"mapping\"") ? parseChatGptExport(source) : parseClaudeExport(source);
      if (!conversations.length && source.includes("\"mapping\"")) result.conversations = parseClaudeExport(source);
      else result.conversations = conversations;
    }
  } catch (e) {
    result.error = "Dit bestand kon niet gelezen worden: " + String(e?.message ?? e);
  }
  const messages = result.conversations.reduce((n, c) => n + c.messages.length, 0);
  return { ...result, counts: { conversations: result.conversations.length, messages, bookmarks: result.bookmarks.length, mails: result.mails.length } };
}

export function summarizeImport(result) {
  if (!result) return "";
  const c = result.counts || {};
  const parts = [];
  if (c.conversations) parts.push(`${c.conversations} gesprekken met ${c.messages || 0} berichten`);
  if (c.bookmarks) parts.push(`${c.bookmarks} bladwijzers`);
  if (c.mails) parts.push(`${c.mails} e-mails`);
  const files = c.files > 1 ? ` uit ${c.files} bestanden` : "";
  const base = parts.length ? parts.join(" · ") + " gevonden" + files + "." : "";
  // Eén kapot bestand in een map mag de bruikbare samenvatting niet verbergen.
  if (result.error) return base ? `${base} ${result.error}` : result.error;
  return base || "Niets bruikbaars gevonden.";
}

/** Bestandstype op basis van de extensie, voor het importeren van een hele map. "" = overslaan. */
export function kindForFile(name = "") {
  const lower = String(name).toLowerCase();
  if (/\.json$/.test(lower)) return "chat";
  if (/\.html?$/.test(lower)) return "bookmarks";
  if (/\.(mbox|eml)$/.test(lower)) return "mail";
  if (/\.(txt|md)$/.test(lower)) return "chat";
  return "";
}

/** Voegt de resultaten van meerdere bestanden (bijv. een map) samen tot één import. */
export function mergeImportResults(results = []) {
  const merged = { kind: "", conversations: [], bookmarks: [], mails: [], error: "", files: 0 };
  for (const result of Array.isArray(results) ? results : []) {
    if (!result) continue;
    merged.files++;
    if (result.error) { merged.error ||= result.error; continue; }
    if (result.conversations?.length) { merged.conversations.push(...result.conversations); merged.kind ||= "chat"; }
    if (result.bookmarks?.length) { merged.bookmarks.push(...result.bookmarks); merged.kind ||= "bookmarks"; }
    if (result.mails?.length) { merged.mails.push(...result.mails); merged.kind ||= "mail"; }
  }
  merged.conversations = merged.conversations.slice(0, MAX_CONVERSATIONS);
  merged.bookmarks = merged.bookmarks.slice(0, MAX_BOOKMARKS);
  merged.mails = merged.mails.slice(0, MAX_MAILS);
  const messages = merged.conversations.reduce((n, c) => n + c.messages.length, 0);
  merged.counts = { conversations: merged.conversations.length, messages, bookmarks: merged.bookmarks.length, mails: merged.mails.length, files: merged.files };
  return merged;
}

export function importName(result, now = new Date()) {
  const stamp = now.toISOString().slice(0, 10);
  return result?.kind === "bookmarks" ? `bladwijzers-${stamp}.md` : result?.kind === "mail" ? `e-mail-${stamp}.md` : `AI-chats ${stamp}`;
}

export const MAX_IMPORT_PROJECTS = 40;

/**
 * Zet geïmporteerde gesprekken in de chat: elk gesprek wordt een eigen project.
 * Bestaande berichten worden overgeslagen, zodat opnieuw importeren geen duplicaten geeft.
 */
export function applyChatImport(data, result, now = new Date()) {
  if (!result || !result.conversations?.length) return null;
  data.projects ??= [];
  data.chat ??= [];
  const stamp = now.toISOString().slice(0, 10);
  const at = now.toLocaleString("nl-BE");
  const seen = new Set(data.chat.map(m => `${m.projectId}|${m.role}|${String(m.text || "").slice(0, 120)}`));
  let added = 0, skipped = 0, created = 0;
  let firstProject = null;
  for (const conversation of result.conversations.slice(0, MAX_IMPORT_PROJECTS)) {
    const name = `${conversation.title || "AI-gesprek"} (${stamp})`.slice(0, 80);
    let project = data.projects.find(p => p.name === name);
    if (!project) {
      project = { id: "import-" + now.getTime() + "-" + created, name, description: "Geïmporteerd AI-gesprek uit een exportbestand.", instructions: "", status: "Actief", progress: 0, phase: "Import", steps: [], createdAt: now.toISOString() };
      data.projects.unshift(project);
      created++;
    }
    firstProject ||= project;
    const marker = { role: "system", projectId: project.id, at, text: `Geïmporteerd gesprek: ${conversation.title}` };
    const markerKey = `${marker.projectId}|${marker.role}|${marker.text.slice(0, 120)}`;
    if (!seen.has(markerKey)) { seen.add(markerKey); data.chat.push(marker); }
    for (const message of conversation.messages) {
      if (added >= MAX_MESSAGES) break;
      const key = `${project.id}|${message.role}|${message.text.slice(0, 120)}`;
      if (seen.has(key)) { skipped++; continue; }
      seen.add(key);
      data.chat.push({ role: message.role, projectId: project.id, at: message.at ? new Date(message.at).toLocaleString("nl-BE") : at, text: message.text });
      added++;
    }
  }
  if (firstProject) data.activeProjectId = firstProject.id;
  return { projectId: firstProject?.id || "", projectName: firstProject?.name || "", messages: added, skipped, created };
}

/** Maakt één leesbaar Markdown-document van bladwijzers of e-mails voor de Bibliotheek. */
export function markdownForImport(result, now = new Date()) {
  const stamp = now.toLocaleString("nl-BE");
  if (!result) return null;
  if (result.kind === "bookmarks") {
    const lines = [`# Browserbladwijzers`, ``, `Geïmporteerd op ${stamp} · ${result.bookmarks.length} bladwijzers`, ``];
    for (const b of result.bookmarks) lines.push(`- [${b.title}](${b.url})`);
    return { name: importName(result, now), text: lines.join("\n") };
  }
  if (result.kind === "mail") {
    const lines = [`# E-mails`, ``, `Geïmporteerd op ${stamp} · ${result.mails.length} berichten`, ``];
    for (const m of result.mails) {
      lines.push(`## ${m.subject}`, ``, `Van: ${m.from}${m.at ? ` · ${m.at}` : ""}`, ``, m.text, ``);
    }
    return { name: importName(result, now), text: lines.join("\n") };
  }
  return null;
}
