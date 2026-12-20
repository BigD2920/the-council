import test from "node:test";
import assert from "node:assert/strict";
import { detectImportKind, parseClaudeExport, parseChatGptExport, parseBookmarksHtml, parseMail, parseImport, summarizeImport, applyChatImport, markdownForImport, importName } from "../src/integrations.js";

const claudeJson = JSON.stringify([{ name: "Testgesprek", chat_messages: [
  { sender: "human", text: "Hallo", created_at: "2026-12-01T10:00:00Z" },
  { sender: "assistant", text: "Hoi!", created_at: "2026-12-01T10:00:05Z" },
] }]);
const chatgptJson = JSON.stringify([{ title: "GPT-gesprek", mapping: {
  b: { message: { author: { role: "assistant" }, content: { parts: ["Antwoord"] }, create_time: 2 } },
  a: { message: { author: { role: "user" }, content: { parts: ["Vraag"] }, create_time: 1 } },
  c: { message: { author: { role: "system" }, content: { parts: ["negeer"] }, create_time: 0 } },
} }]);
const bookmarksHtml = `<!doctype html><dl><dt><a href="https://example.com" add_date="1">Voorbeeld &amp; meer</a><dt><a href="javascript:alert(1)">fout</a><dt><a href="https://rust-lang.org">Rust</a></dl>`;
const mbox = `From a@example.com Mon Dec 1 10:00:00 2026
From: A <a@example.com>
Subject: Eerste mail
Date: Mon, 01 Dec 2026 10:00:00 +0000

Hallo wereld
From b@example.com Mon Dec 1 11:00:00 2026
From: B <b@example.com>
Subject: Tweede mail
Date: Mon, 01 Dec 2026 11:00:00 +0000

Tweede bericht`;

test("detectImportKind herkent mbox, bladwijzers, e-mail en chat", () => {
  assert.equal(detectImportKind("inbox.mbox", ""), "mail");
  assert.equal(detectImportKind("bookmarks.html", ""), "bookmarks");
  assert.equal(detectImportKind("conversations.json", "[]"), "chat");
  assert.equal(detectImportKind("x.eml", "From: a\nMIME-Version: 1.0\n"), "mail");
  assert.equal(detectImportKind("data.txt", claudeJson), "chat");
});

test("Claude-export wordt gelezen met rollen en datums", () => {
  const c = parseClaudeExport(claudeJson);
  assert.equal(c.length, 1);
  assert.equal(c[0].title, "Testgesprek");
  assert.deepEqual(c[0].messages.map(m => m.role), ["user", "assistant"]);
  assert.equal(c[0].messages[1].text, "Hoi!");
  assert.match(c[0].messages[0].at, /^2026-12-01/);
});

test("ChatGPT-export wordt gelezen en chronologisch gesorteerd", () => {
  const c = parseChatGptExport(chatgptJson);
  assert.equal(c.length, 1);
  assert.equal(c[0].title, "GPT-gesprek");
  assert.deepEqual(c[0].messages.map(m => [m.role, m.text]), [["user", "Vraag"], ["assistant", "Antwoord"]]);
});

test("bladwijzers worden gelezen en onveilige links overgeslagen", () => {
  const list = parseBookmarksHtml(bookmarksHtml);
  assert.deepEqual(list.map(b => b.url), ["https://example.com", "https://rust-lang.org"]);
  assert.equal(list[0].title, "Voorbeeld & meer");
});

test("e-mail uit mbox wordt gelezen met onderwerp en afzender", () => {
  const mails = parseMail(mbox);
  assert.equal(mails.length, 2);
  assert.equal(mails[0].subject, "Eerste mail");
  assert.match(mails[0].from, /a@example\.com/);
  assert.match(mails[0].text, /Hallo wereld/);
  assert.equal(mails[1].subject, "Tweede mail");
});

test("parseImport vat samen en vangt een kapot bestand op", () => {
  const ok = parseImport(claudeJson, "chat");
  assert.equal(ok.counts.conversations, 1);
  assert.match(summarizeImport(ok), /1 gesprekken met 2 berichten/);
  const bad = parseImport("{geen json", "chat");
  assert.match(bad.error, /kon niet gelezen worden/);
  assert.match(summarizeImport(bad), /kon niet gelezen worden/);
  const marks = parseImport(bookmarksHtml, "bookmarks");
  assert.equal(marks.counts.bookmarks, 2);
});

test("geïmporteerde gesprekken komen in een eigen project in de chat", () => {
  const data = { projects: [], chat: [], activeProjectId: "" };
  const result = parseImport(claudeJson, "chat");
  const applied = applyChatImport(data, result, new Date("2026-12-20T12:00:00Z"));
  assert.ok(applied.projectId);
  assert.equal(data.projects.length, 1);
  assert.equal(data.activeProjectId, applied.projectId);
  assert.equal(data.chat.filter(m => m.role !== "system").length, 2);
  assert.ok(data.chat.every(m => m.projectId === applied.projectId));
  // Tweede keer importeren hergebruikt hetzelfde project en geeft geen duplicaten.
  const again = applyChatImport(data, result, new Date("2026-12-20T12:00:00Z"));
  assert.equal(data.projects.length, 1);
  assert.equal(again.messages, 0);
  assert.equal(again.skipped, 2);
  assert.equal(data.chat.filter(m => m.role !== "system").length, 2);
});

test("elk geïmporteerd gesprek wordt een eigen project", () => {
  const data = { projects: [], chat: [], activeProjectId: "" };
  const result = { conversations: [
    { title: "Eerste", messages: [{ role: "user", text: "a" }] },
    { title: "Tweede", messages: [{ role: "user", text: "b" }] },
  ] };
  const applied = applyChatImport(data, result, new Date("2026-12-20T12:00:00Z"));
  assert.equal(applied.created, 2);
  assert.equal(data.projects.length, 2);
  assert.equal(applied.messages, 2);
  assert.ok(data.projects[0].name.startsWith("Tweede") || data.projects[0].name.startsWith("Eerste"));
});

test("bladwijzers en e-mails worden één Markdown-document voor de Bibliotheek", () => {
  const marks = parseImport(bookmarksHtml, "bookmarks");
  const doc = markdownForImport(marks, new Date("2026-12-20T12:00:00Z"));
  assert.equal(doc.name, "bladwijzers-2026-12-20.md");
  assert.match(doc.text, /- \[Rust\]\(https:\/\/rust-lang\.org\)/);
  const mailDoc = markdownForImport(parseImport(mbox, "mail"), new Date("2026-12-20T12:00:00Z"));
  assert.match(mailDoc.name, /^e-mail-2026-12-20\.md$/);
  assert.match(mailDoc.text, /## Eerste mail/);
  assert.equal(importName({ kind: "chat" }, new Date("2026-12-20T12:00:00Z")), "AI-chats 2026-12-20");
});

import { kindForFile, mergeImportResults } from "../src/integrations.js";
test("kindForFile herkent exportbestanden en slaat de rest over", () => {
  assert.equal(kindForFile("conversations.json"), "chat");
  assert.equal(kindForFile("bookmarks.HTML"), "bookmarks");
  assert.equal(kindForFile("inbox.mbox"), "mail");
  assert.equal(kindForFile("mail.eml"), "mail");
  assert.equal(kindForFile("notities.md"), "chat");
  assert.equal(kindForFile("foto.png"), "");
});

test("mergeImportResults voegt een hele map samen en telt de bestanden", () => {
  const merged = mergeImportResults([
    parseImport(claudeJson, "chat"),
    parseImport(bookmarksHtml, "bookmarks"),
    { kind: "chat", counts: {}, error: "kapot bestand" },
    null,
  ]);
  assert.equal(merged.files, 3);
  assert.equal(merged.conversations.length, 1);
  assert.equal(merged.bookmarks.length, 2);
  assert.equal(merged.counts.files, 3);
  assert.equal(merged.error, "kapot bestand");
  assert.match(summarizeImport(merged), /1 gesprekken/);
  assert.match(summarizeImport(merged), /2 bladwijzers/);
  assert.match(summarizeImport(merged), /uit 3 bestanden/);
});
