import test from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_INDEX_VERSION,
  HISTORY_TYPES,
  parseHistoryTime,
  tokenizeHistoryQuery,
  buildHistoryIndex,
  searchHistory,
} from "../src/history-search.js";

// Lokale tijd, december 2026 (maandindex 11), gelijk aan dayKey().
const at = (day, hour = 12, minute = 0, second = 0) => new Date(2026, 11, day, hour, minute, second, 0).getTime();
const iso = value => new Date(value).toISOString();

function sampleData() {
  return {
    chat: [
      { role: "user", projectId: "p1", text: "Zoek eens naar de café-afspraak in mijn notities", at: "24/12/2026, 09:15:00" },
      { role: "assistant", projectId: "p1", text: "Ik vond drie verwijzingen naar de afspraak.", at: "24/12/2026, 09:16:00" },
      { role: "system", projectId: "p2", text: "Schermafbeeldingen worden verwerkt door het team.", at: "23/12/2026, 18:00:00" },
      { role: "user", projectId: "p1", text: "   ", at: "24/12/2026, 08:00:00" },
    ],
    chatSessions: [
      {
        id: "s1",
        projectId: "p1",
        title: "Afspraak plannen",
        at: iso(at(22, 14)),
        messages: [
          { role: "user", text: "Plan de afspraak op maandag" },
          { role: "assistant", text: "De afspraak staat op maandag om 10 uur." },
        ],
      },
      {
        id: "s2",
        projectId: "p2",
        title: "",
        at: iso(at(21, 8)),
        messages: [{ role: "system", text: "Geen titel hier, maar wel een unieke term: zonnebloem." }],
      },
    ],
    selfTasks: [
      {
        id: "t1",
        text: "Bouw een zoekfunctie voor de geschiedenis van de app",
        track: "architectuur",
        state: "klaar",
        startedAt: at(20, 10),
        finishedAt: at(20, 11),
        plan: "Stap 1: index bouwen op chatberichten. Stap 2: full-text zoeken.",
        changedFiles: ["app/src/history-search.js", "app/tests/history-search.test.js"],
        output: "Klaar. Zie https://github.com/BigD2920/the-council/pull/42 voor de wijziging.",
        error: "",
        checkpointBranch: "",
        checkpointCommit: "",
      },
      {
        id: "t2",
        text: "Herstel de back-up van de database",
        track: "onderhoud",
        state: "fout",
        startedAt: at(19, 15),
        finishedAt: at(19, 16),
        plan: "",
        changedFiles: [],
        output: "",
        error: "Back-up mislukt: schijf vol",
      },
      {
        id: "t3",
        text: "Wachtende taak zonder artefacten over bananen",
        track: "",
        state: "nieuw",
        startedAt: 0,
        finishedAt: 0,
      },
    ],
  };
}

test("buildHistoryIndex bouwt documenten uit chat, sessies, taken en artefacten", () => {
  const data = sampleData();
  const before = JSON.stringify(data);
  const index = buildHistoryIndex(data);

  assert.equal(index.version, HISTORY_INDEX_VERSION);
  assert.equal(JSON.stringify(data), before, "de invoer blijft onaangeraakt");
  assert.equal(index.docs.length, 14);
  const count = type => index.docs.filter(doc => doc.type === type).length;
  assert.deepEqual({ chat: count("chat"), taak: count("taak"), artefact: count("artefact") }, { chat: 6, taak: 3, artefact: 5 });
  assert.deepEqual(HISTORY_TYPES, ["chat", "taak", "artefact"]);

  const firstChat = index.docs[0];
  assert.deepEqual(
    { id: firstChat.id, type: firstChat.type, title: firstChat.title, projectId: firstChat.projectId, taskId: firstChat.taskId, ts: firstChat.ts, at: firstChat.at },
    { id: "chat:0", type: "chat", title: "Gebruiker", projectId: "p1", taskId: "", ts: at(24, 9, 15), at: iso(at(24, 9, 15)) },
  );
  assert.equal(index.docs[1].title, "Raad");
  assert.equal(index.docs[2].title, "Systeem");
  assert.equal(index.docs.some(doc => doc.id === "chat:3"), false, "leeg chatbericht valt af");

  const sessionDoc = index.docs.find(doc => doc.id === "sessie:0:1");
  assert.equal(sessionDoc.type, "chat");
  assert.equal(sessionDoc.title, "Afspraak plannen");
  assert.equal(sessionDoc.projectId, "p1");
  assert.equal(sessionDoc.ts, at(22, 14), "zonder eigen tijdstip valt een bericht terug op de sessietijd");
  const untitled = index.docs.find(doc => doc.id === "sessie:1:0");
  assert.equal(untitled.title, "Systeem");
  assert.equal(untitled.projectId, "p2");
  assert.equal(untitled.ts, at(21, 8));

  const taskDoc = index.docs.find(doc => doc.id === "taak:0");
  assert.equal(taskDoc.type, "taak");
  assert.equal(taskDoc.title, "Taak: Bouw een zoekfunctie voor de geschiedenis van de app");
  assert.equal(taskDoc.taskId, "t1");
  assert.equal(taskDoc.ts, at(20, 10));
  assert.match(taskDoc.text, /architectuur/);
  assert.doesNotMatch(taskDoc.text, /Stap 1: index/, "plan hoort bij de artefacten, niet bij de taaktekst");

  const artifact = (id) => index.docs.find(doc => doc.id === id);
  assert.match(artifact("artefact:0:0").title, /Plan$/);
  assert.match(artifact("artefact:0:0").text, /Stap 1: index bouwen/);
  assert.match(artifact("artefact:0:1").text, /app\/src\/history-search\.js/);
  assert.match(artifact("artefact:0:2").text, /pull\/42/);
  assert.match(artifact("artefact:0:3").text, /full-text zoeken|Klaar\. Zie/);
  assert.equal(artifact("artefact:0:0").taskId, "t1");
  assert.equal(artifact("artefact:0:0").type, "artefact");
  assert.match(artifact("artefact:1:0").title, /Fout$/);
  assert.match(artifact("artefact:1:0").text, /schijf vol/);
  assert.equal(index.docs.filter(doc => doc.taskId === "t3").length, 1, "taak zonder artefacten levert alleen de taak zelf op");
});

test("parseHistoryTime leest nummers, Date, ISO en Nederlandse chatdatum", () => {
  assert.equal(parseHistoryTime(at(24, 2)), at(24, 2));
  assert.equal(parseHistoryTime(new Date(at(24, 2))), at(24, 2));
  assert.equal(parseHistoryTime(new Date(at(24, 2)).toISOString()), at(24, 2));
  assert.equal(parseHistoryTime("24/12/2026, 02:00:00"), at(24, 2, 0, 0));
  assert.equal(parseHistoryTime("24/12/2026 2:05"), at(24, 2, 5));
  assert.equal(parseHistoryTime("24/12/2026, 9:05:59"), at(24, 9, 5, 59));
  assert.equal(parseHistoryTime(0), 0);

  for (const bad of [null, undefined, "", "   ", "geen datum", "31/02/2026, 10:00:00", "24/12/2026, 25:00", -1, NaN, Infinity, {}, []]) {
    assert.equal(parseHistoryTime(bad), null, `ongeldig: ${String(bad)}`);
  }
});

test("searchHistory zoekt case- en accentongevoelig en vereist alle termen", () => {
  const data = sampleData();

  const cafe = searchHistory(data, "CAFE");
  assert.equal(cafe.total, 1);
  assert.equal(cafe.results[0].id, "chat:0");
  assert.equal(cafe.results[0].type, "chat");
  assert.match(cafe.results[0].snippet, /café-afspraak/i);

  const withBoth = searchHistory(data, "afspraak maandag");
  assert.deepEqual(withBoth.terms, ["afspraak", "maandag"]);
  assert.equal(withBoth.total, 2);
  assert.deepEqual(withBoth.results.map(result => result.id).sort(), ["sessie:0:0", "sessie:0:1"]);

  const all = searchHistory(data, "afspraak");
  assert.equal(all.total, 4);
  assert.equal(all.results[0].id, "sessie:0:0");
  assert.equal(all.results[1].id, "sessie:0:1");
  assert.equal(all.results[2].id, "chat:1");
  assert.equal(all.results[3].id, "chat:0");

  const history = searchHistory(data, "architectuur zoekfunctie");
  assert.equal(history.total, 1, "alle termen moeten in hetzelfde document staan");
  assert.equal(history.results[0].id, "taak:0");
  const titled = searchHistory(data, "geschiedenis zoekfunctie");
  assert.equal(titled.total, 5, "taak plus vier artefacten met de taaktitel vooraan");
  assert.equal(titled.results[0].id, "taak:0");

  const flower = searchHistory(data, "zonnebloem");
  assert.equal(flower.total, 1);
  assert.equal(flower.results[0].id, "sessie:1:0");

  assert.equal(searchHistory(data, "cafe zonnebloem").total, 0, "termen uit verschillende documenten matchen samen niet");
  assert.deepEqual(searchHistory(data, "  !!!  ").results, []);
  assert.deepEqual(tokenizeHistoryQuery("Café-afspraak, CAFE!"), ["cafe", "afspraak"]);
});

test("scores wegen titeltreffers zwaarder en belonen een exacte frase", () => {
  const data = {
    chat: [
      { role: "user", text: "De appel valt ver van de boom" },
      { role: "user", text: "De appel boom staat in de tuin" },
    ],
  };
  const result = searchHistory(data, "appel boom");
  assert.equal(result.total, 2);
  assert.equal(result.results[0].id, "chat:1");
  assert.equal(result.results[0].score, 7, "1 + 1 + 5 frasebonus");
  assert.equal(result.results[1].id, "chat:0");
  assert.equal(result.results[1].score, 2);

  const weighted = {
    chat: [{ role: "user", text: "term vandaag", at: at(24) }],
    chatSessions: [{ id: "s", projectId: "", title: "Term", at: iso(at(1)), messages: [{ role: "user", text: "iets" }] }],
  };
  const ranked = searchHistory(weighted, "term");
  assert.equal(ranked.results[0].id, "sessie:0:0", "titel-treffer gaat voor op een recentere tekst-treffer");
  assert.equal(ranked.results[0].score, 3);
  assert.equal(ranked.results[1].id, "chat:0");
  assert.equal(ranked.results[1].score, 1);
});

test("snippets tonen context rond de treffer, zonder nieuwe regels en met … bij afkappen", () => {
  const prefix = "a ".repeat(120);
  const suffix = "b ".repeat(120);
  const longText = `regel een\nregel twee ${prefix}doelwit ${suffix}`;
  const data = {
    chat: [{ role: "user", text: longText, at: at(24) }],
    chatSessions: [
      { id: "lang", projectId: "", title: "AlleenTitel", at: iso(at(23)), messages: [{ role: "user", text: "z ".repeat(200) }] },
      { id: "kort", projectId: "", title: "", at: iso(at(22)), messages: [{ role: "user", text: "  korte   tekst  " }] },
    ],
  };

  const hit = searchHistory(data, "doelwit");
  assert.equal(hit.total, 1);
  const snippet = hit.results[0].snippet;
  assert.ok(snippet.startsWith("…"), "links afgekapt met …");
  assert.ok(snippet.endsWith("…"), "rechts afgekapt met …");
  assert.ok(snippet.includes("doelwit"));
  assert.ok(snippet.length <= 162);
  assert.equal(snippet.includes("\n"), false);
  assert.equal(snippet.includes("  "), false);

  const titleOnly = searchHistory(data, "alleentitel");
  assert.equal(titleOnly.total, 1);
  assert.equal(titleOnly.results[0].id, "sessie:0:0");
  assert.ok(titleOnly.results[0].snippet.startsWith("z z z"));
  assert.ok(titleOnly.results[0].snippet.endsWith("…"));
  assert.ok(titleOnly.results[0].snippet.length <= 161);

  const short = searchHistory(data, "korte");
  assert.equal(short.total, 1);
  assert.equal(short.results[0].snippet, "korte tekst");
});

test("filters op type werken met losse waarde, lijst, alle en onbekend type", () => {
  const data = sampleData();

  const onlyTask = searchHistory(data, "geschiedenis", { types: "taak" });
  assert.equal(onlyTask.total, 1);
  assert.equal(onlyTask.results[0].type, "taak");

  const onlyArtifact = searchHistory(data, "pull request", { types: ["artefact"] });
  assert.equal(onlyArtifact.total, 1);
  assert.equal(onlyArtifact.results[0].type, "artefact");
  assert.equal(onlyArtifact.results[0].id, "artefact:0:2");

  const onlyChat = searchHistory(data, "zonnebloem", { types: ["chat"] });
  assert.equal(onlyChat.total, 1);
  assert.equal(onlyChat.results[0].type, "chat");

  assert.equal(searchHistory(data, "afspraak", { types: "alle" }).total, searchHistory(data, "afspraak").total);
  assert.equal(searchHistory(data, "afspraak", { types: "onzin" }).total, 0);
  assert.equal(searchHistory(data, "zonnebloem", { types: ["chat", "onzin"] }).total, 1);
  assert.equal(searchHistory(data, "afspraak", { types: [] }).total, 0);
  for (const result of searchHistory(data, "afspraak", { types: ["chat", "taak", "artefact"] }).results) {
    assert.ok(HISTORY_TYPES.includes(result.type));
  }
});

test("datumfilter is inclusief en werkt met dagstrings, getallen, Date en ISO", () => {
  const data = sampleData();
  const from24 = searchHistory(data, "afspraak", { from: "2026-12-24" });
  assert.equal(from24.total, 2);
  assert.deepEqual(from24.results.map(result => result.id).sort(), ["chat:0", "chat:1"]);

  const to22 = searchHistory(data, "afspraak", { to: "2026-12-22" });
  assert.equal(to22.total, 2);
  assert.deepEqual(to22.results.map(result => result.id).sort(), ["sessie:0:0", "sessie:0:1"]);

  assert.equal(searchHistory(data, "afspraak", { from: at(22, 0), to: new Date(at(22, 23, 59)) }).total, 2);
  assert.equal(searchHistory(data, "afspraak", { from: "2026-12-24T00:00:00", to: iso(at(24, 23, 59)) }).total, 2);
  assert.equal(searchHistory(data, "afspraak", { from: "2026-12-23" }).total, 2);
  assert.equal(searchHistory(data, "afspraak", { from: "2026-12-25" }).total, 0);
  assert.equal(searchHistory(data, "afspraak", { from: "2026-12-24", to: "2026-12-22" }).total, 0);

  assert.equal(searchHistory(data, "afspraak", { from: "geen", to: "2026-13-99" }).total, 4, "ongeldige grenzen worden genegeerd");
  assert.equal(searchHistory(data, "afspraak", { from: new Date(NaN) }).total, 4);

  const taskOnDay = searchHistory(data, "architectuur", { from: "2026-12-20", to: "2026-12-20" });
  assert.equal(taskOnDay.total, 1);
  assert.equal(taskOnDay.results[0].id, "taak:0");
  assert.equal(searchHistory(data, "architectuur", { from: "2026-12-21" }).total, 0);

  const noTime = searchHistory(data, "bananen");
  assert.equal(noTime.total, 1);
  assert.equal(noTime.results[0].ts, null);
  assert.equal(searchHistory(data, "bananen", { from: "geen" }).total, 1, "genegeerde grens laat documenten zonder tijd toe");
  assert.equal(searchHistory(data, "bananen", { from: "2026-12-01" }).total, 0, "met datumfilter valt een document zonder tijd af");
  assert.equal(searchHistory(data, "bananen", { to: "2026-12-31" }).total, 0);
});

test("projectId-filter beperkt tot één project", () => {
  const data = sampleData();
  assert.equal(searchHistory(data, "afspraak", { projectId: "p1" }).total, 4);
  assert.equal(searchHistory(data, "afspraak", { projectId: "p2" }).total, 0);
  assert.equal(searchHistory(data, "zonnebloem", { projectId: "p2" }).total, 1);
  assert.equal(searchHistory(data, "zonnebloem", { projectId: "p1" }).total, 0);
  assert.equal(searchHistory(data, "bananen", { projectId: "p1" }).total, 0, "taak zonder projectId valt buiten een projectfilter");
  assert.equal(searchHistory(data, "afspraak", { projectId: "" }).total, 4);
});

test("de herbruikbare index is serialiseerbaar en geeft dezelfde resultaten als data", () => {
  const data = sampleData();
  const dataBefore = JSON.stringify(data);
  const index = buildHistoryIndex(data);
  const indexBefore = JSON.stringify(index);

  const direct = searchHistory(data, "afspraak maandag");
  const viaIndex = searchHistory(index, "afspraak maandag");
  const roundTrip = searchHistory(JSON.parse(JSON.stringify(index)), "afspraak maandag");
  assert.deepEqual(viaIndex, direct);
  assert.deepEqual(roundTrip, direct);
  assert.deepEqual(buildHistoryIndex(data), index);
  assert.equal(JSON.stringify(data), dataBefore, "zoeken muteert data niet");
  assert.equal(JSON.stringify(index), indexBefore, "zoeken muteert de index niet");
  for (const doc of index.docs) {
    assert.equal(typeof doc.foldedTitle, "string");
    assert.equal(typeof doc.foldedText, "string");
    assert.equal(typeof doc.foldedFlat, "string");
  }
});

test("sortering: score, dan nieuwste tijd en dan id; zonder tijdstip achteraan", () => {
  const data = {
    chat: [
      { role: "user", text: "term oud", at: at(20, 10) },
      { role: "user", text: "term nieuw", at: at(24, 10) },
      { role: "user", text: "term zonder tijd" },
      { role: "user", text: "term midden", at: at(22, 10) },
    ],
  };
  const first = searchHistory(data, "term");
  assert.equal(first.total, 4);
  assert.deepEqual(first.results.map(result => result.id), ["chat:1", "chat:3", "chat:0", "chat:2"]);
  assert.deepEqual(first.results.map(result => result.score), [1, 1, 1, 1]);
  assert.deepEqual(searchHistory(data, "term").results.map(result => result.id), first.results.map(result => result.id));
});

test("paginering: total blijft het totaal, offset en limiet snijden het venster", () => {
  const chat = Array.from({ length: 60 }, (_, index) => ({ role: "user", text: `term nummer ${index}`, at: at(1) + index }));
  const data = { chat };
  const page1 = searchHistory(data, "term", { limit: 10 });
  assert.equal(page1.total, 60);
  assert.equal(page1.results.length, 10);
  const page2 = searchHistory(data, "term", { limit: 10, offset: 10 });
  assert.equal(page2.total, 60);
  assert.equal(page2.results.length, 10);
  assert.equal(page2.results.some(result => page1.results.some(first => first.id === result.id)), false);
  assert.equal(searchHistory(data, "term", { limit: 0 }).results.length, 0);
  assert.equal(searchHistory(data, "term", { limit: 1000 }).results.length, 60);
  assert.equal(searchHistory(data, "term", { limit: "x" }).results.length, 50);
  assert.equal(searchHistory(data, "term", { offset: 999 }).results.length, 0);
  assert.equal(searchHistory(data, "term", { limit: -5 }).results.length, 0);
  assert.equal(searchHistory(data, "term", { offset: 58 }).results.length, 2);
});

test("grote geschiedenis: duizendvijfhonderd berichten in één herbruikbare index", () => {
  const chat = Array.from({ length: 1500 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    text: index % 100 === 0 ? `bericht ${index} uniekwoord code${String(index).padStart(4, "0")}x` : `bericht ${index} gewoon`,
    at: at(1) + index * 60000,
  }));
  const data = { chat };
  const started = Date.now();
  const index = buildHistoryIndex(data);
  assert.equal(index.docs.length, 1500);

  const uniek = searchHistory(index, "uniekwoord");
  assert.equal(uniek.total, 15);
  assert.equal(uniek.results[0].id, "chat:1400", "nieuwste treffer eerst bij gelijke score");
  const exact = searchHistory(index, "uniekwoord code0100x");
  assert.equal(exact.total, 1);
  assert.equal(exact.results[0].id, "chat:100");
  for (let i = 0; i < 10; i += 1) assert.equal(searchHistory(index, "uniekwoord", { limit: 5 }).total, 15);
  assert.ok(Date.now() - started < 5000, "index en tien zoekopdrachten blijven ruim onder de tijdsgrens");
});

test("alle taakartefacten zijn vindbaar: plan, bestanden, pr, fout en checkpoint", () => {
  const data = {
    selfTasks: [
      {
        id: "t9",
        text: "Checkpoint-taak",
        state: "fout",
        startedAt: at(18, 12),
        error: "Netwerktimeout bij push",
        plan: "Plan met daarin trefwoord walvis",
        changedFiles: ["docs/plan.md"],
        checkpointBranch: "ai/test/checkpoint",
        checkpointCommit: "abc1234",
        draftPr: "https://github.com/BigD2920/the-council/pull/9",
      },
    ],
  };

  const plan = searchHistory(data, "walvis", { types: "artefact" });
  assert.equal(plan.total, 1);
  assert.equal(plan.results[0].id, "artefact:0:0");

  const files = searchHistory(data, "docs/plan.md", { types: "artefact" });
  assert.equal(files.total, 1);
  assert.equal(files.results[0].id, "artefact:0:1");

  const pr = searchHistory(data, "pull/9", { types: "artefact" });
  assert.equal(pr.total, 1);
  assert.equal(pr.results[0].id, "artefact:0:2");

  const error = searchHistory(data, "netwerktimeout", { types: "artefact" });
  assert.equal(error.total, 1);
  assert.equal(error.results[0].id, "artefact:0:3");

  const checkpoint = searchHistory(data, "abc1234", { types: "artefact" });
  assert.equal(checkpoint.total, 1);
  assert.equal(checkpoint.results[0].id, "artefact:0:4");

  const task = searchHistory(data, "checkpoint-taak", { types: "taak" });
  assert.equal(task.total, 1);
  assert.equal(task.results[0].id, "taak:0");
  assert.equal(task.results[0].taskId, "t9");
});

test("lege, beschadigde of ontbrekende data geeft een lege index zonder fouten", () => {
  for (const bad of [null, undefined, "tekst", 42, [], { chat: "x", chatSessions: {}, selfTasks: [null, 5, "x"] }]) {
    const index = buildHistoryIndex(bad);
    assert.equal(index.version, HISTORY_INDEX_VERSION);
    assert.deepEqual(index.docs, []);
  }
  assert.equal(buildHistoryIndex({ chat: [{ role: "user", text: "  " }, null, "x"] }).docs.length, 0);
  assert.equal(buildHistoryIndex({ selfTasks: [{}] }).docs.length, 0, "taak zonder tekst levert geen leeg document op");
  assert.equal(buildHistoryIndex({ selfTasks: [{ text: 42, track: null }] }).docs.length, 1);

  assert.deepEqual(searchHistory(null, "iets"), { query: "iets", terms: ["iets"], total: 0, results: [] });
  assert.equal(searchHistory({}, "").total, 0);
  assert.equal(searchHistory(sampleData(), "afspraak", null).total, 4);
  assert.deepEqual(searchHistory(sampleData(), undefined).results, []);
});
