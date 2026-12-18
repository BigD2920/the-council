import test from "node:test";
import assert from "node:assert/strict";
import {
  CURATED_RADAR_TOPICS,
  createLearningRuntime,
  ensureLearningRadar,
  filterRadarTopics,
  toggleRadarFlag,
  createProposalFromTopic,
  learningView,
} from "../src/learning-radar.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("CURATED_RADAR_TOPICS includes advanced Whisper AI, Queued Messages, MCP, and RAG topics", () => {
  const ids = new Set(CURATED_RADAR_TOPICS.map(t => t.id));
  assert.ok(ids.has("whisper-ai"));
  assert.ok(ids.has("queued-messages-ux"));
  assert.ok(ids.has("mcp-protocol"));
  assert.ok(ids.has("hybrid-rag-rerank"));
  for (const t of CURATED_RADAR_TOPICS) {
    assert.ok(t.title && t.summary && Array.isArray(t.deepDive) && t.deepDive.length >= 3);
  }
});

test("filterRadarTopics filters by category and search query", () => {
  const speech = filterRadarTopics(CURATED_RADAR_TOPICS, { category: "spraak" });
  assert.ok(speech.length >= 2);
  assert.ok(speech.every(t => t.category === "spraak"));

  const whisper = filterRadarTopics(CURATED_RADAR_TOPICS, { query: "whisper" });
  assert.equal(whisper.length, 1);
  assert.equal(whisper[0].id, "whisper-ai");

  const none = filterRadarTopics(CURATED_RADAR_TOPICS, { category: "vision", query: "whisper" });
  assert.equal(none.length, 0);
});

test("toggleRadarFlag and createProposalFromTopic manage bookmarks, read state, and deduplicated proposals", () => {
  const data = { proposals: [] };
  ensureLearningRadar(data);

  assert.equal(toggleRadarFlag(data, "bookmarks", "whisper-ai"), true);
  assert.deepEqual(data.learningRadar.bookmarks, ["whisper-ai"]);
  assert.equal(toggleRadarFlag(data, "bookmarks", "whisper-ai"), false);
  assert.deepEqual(data.learningRadar.bookmarks, []);

  assert.equal(toggleRadarFlag(data, "readIds", "mcp-protocol"), true);
  assert.deepEqual(data.learningRadar.readIds, ["mcp-protocol"]);

  const topic = CURATED_RADAR_TOPICS.find(t => t.id === "whisper-ai");
  const p1 = createProposalFromTopic(data, topic);
  assert.equal(p1.ok, true);
  assert.equal(data.proposals.length, 1);
  assert.equal(data.proposals[0].source, "AI Radar (Leercentrum)");

  const p2 = createProposalFromTopic(data, topic);
  assert.equal(p2.ok, false);
  assert.equal(data.proposals.length, 1);

  // Een uitgesteld voorstel voor hetzelfde onderwerp telt ook als open.
  data.proposals[0].status = "Uitgesteld";
  const p3 = createProposalFromTopic(data, topic);
  assert.equal(p3.ok, false);
  assert.equal(data.proposals.length, 1);
});

test("learningView renders radar, saved briefings, and basics tabs safely with HTML escaping", () => {
  const data = {
    learningRadar: {
      bookmarks: ["whisper-ai"],
      readIds: ["whisper-ai"],
      briefings: [
        {
          id: "b1",
          title: "Deep-dive: <script>bad()</script>",
          at: "2026-12-14",
          synthesizer: "Gemini",
          checker: "Claude",
          critique: "Alles klopt.",
          content: "## Whisper\nLokaal en snel.",
          specialistCount: 3,
        },
      ],
    },
  };
  const rt = createLearningRuntime();
  const radarHtml = learningView({ data, rt, esc });
  assert.match(radarHtml, /Leercentrum & AI Radar/);
  assert.match(radarHtml, /Whisper AI/);
  assert.doesNotMatch(radarHtml, /<script>bad/);

  rt.tab = "saved";
  const savedHtml = learningView({ data, rt, esc });
  assert.match(savedHtml, /Deep-dive: &lt;script&gt;/);
  assert.match(savedHtml, /Foutencontrole/);

  rt.tab = "basics";
  const basicsHtml = learningView({ data, rt, esc });
  assert.match(basicsHtml, /01 · FUNDAMENTEN/);
  assert.match(basicsHtml, /07 · AAN DE SLAG/);
});

test("learningView toont bewaarde Radar-onderwerpen in de volgorde van opslaan en slaat onbekende id's over", () => {
  const data = {
    learningRadar: {
      bookmarks: ["mcp-protocol", "onbekend-onderwerp", "whisper-ai"],
      readIds: [],
      briefings: [],
    },
  };
  const rt = createLearningRuntime();
  rt.tab = "saved";
  const html = learningView({ data, rt, esc });
  assert.match(html, /Bewaarde Radar-onderwerpen \(2\)/);
  const mcpPos = html.indexOf('data-radar-ask="mcp-protocol"');
  const whisperPos = html.indexOf('data-radar-ask="whisper-ai"');
  assert.ok(mcpPos > -1 && whisperPos > -1, "beide bewaarde onderwerpen moeten getoond worden");
  assert.ok(mcpPos < whisperPos, "eerst bewaarde onderwerp moet bovenaan staan");
  assert.equal(html.includes("onbekend-onderwerp"), false);
});
