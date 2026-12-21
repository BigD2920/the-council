import test from "node:test";
import assert from "node:assert/strict";
import { archiveCurrent, startNewChat, openSession, removeSession, sessionsFor } from "../src/chat-sessions.js";

const now = new Date("2026-12-21T12:00:00Z");
const base = () => ({
  chat: [
    { role: "user", projectId: "p1", text: "Wat is een index in C#?" },
    { role: "assistant", projectId: "p1", text: "Een positie in een lijst." },
    { role: "user", projectId: "p2", text: "Ander project" },
  ],
  chatSessions: [],
});

test("een nieuw gesprek archiveert het huidige en laat de chat leeg achter", () => {
  const data = base();
  const { archived } = startNewChat(data, "p1", now);
  assert.ok(archived);
  assert.equal(archived.title, "Wat is een index in C#?");
  assert.equal(data.chat.filter(m => m.projectId === "p1").length, 0);
  assert.equal(data.chat.filter(m => m.projectId === "p2").length, 1, "andere projecten blijven staan");
  assert.equal(data.chatSessions.length, 1);
});

test("een leeg gesprek wordt niet gearchiveerd", () => {
  const data = { chat: [{ role: "user", projectId: "p2", text: "x" }], chatSessions: [] };
  assert.equal(archiveCurrent(data, "p1", now), null);
  assert.equal(data.chatSessions.length, 0);
});

test("een sessie openen haalt hem uit het archief en zet de berichten terug", () => {
  const data = base();
  const { archived } = startNewChat(data, "p1", now);
  data.chat.push({ role: "user", projectId: "p1", text: "Nieuw gesprek" });
  const session = openSession(data, archived.id, "p1", now);
  assert.ok(session);
  assert.equal(data.chatSessions.length, 1, "het nieuwe gesprek is nu gearchiveerd");
  assert.equal(data.chatSessions[0].title, "Nieuw gesprek");
  assert.equal(data.chat.filter(m => m.projectId === "p1").length, 2, "de oude berichten staan terug");
});

test("sessies zijn te verwijderen en per project te tonen", () => {
  const data = base();
  startNewChat(data, "p1", now);
  assert.equal(sessionsFor(data, "p1").length, 1);
  assert.equal(sessionsFor(data, "p1")[0].count, 2);
  removeSession(data, data.chatSessions[0].id);
  assert.equal(sessionsFor(data, "p1").length, 0);
});

test("de sessielijst is begrensd", () => {
  const data = { chat: [], chatSessions: [] };
  for (let i = 0; i < 70; i++) {
    data.chat.push({ role: "user", projectId: "p1", text: "gesprek " + i });
    archiveCurrent(data, "p1", new Date(now.getTime() + i));
  }
  assert.equal(data.chatSessions.length, 60);
});
