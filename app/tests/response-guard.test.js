import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeAndValidateResponse, stripThinkingBlocks, chairPriority } from "../src/response-guard.js";
import { runCouncilRound } from "../src/council-round.js";
import { runSpecialistCollaboration } from "../src/specialist-teams.js";
import { isUsefulModel } from "../src/connections.js";

test("rejects the real-world allam-2-7b gibberish, U+FFFD, control chars, leaked tokens, and repetition loops", () => {
  // Exact observed corruption from Issue #29
  const allam = sanitizeAndValidateResponse("zoeken‒cijbijdrager beschikbaar 381 test", { question: "Help mij met The Council" });
  assert.equal(allam.ok, false);
  assert.equal(allam.code, "corrupted_text");

  // Unicode replacement character
  const fffd = sanitizeAndValidateResponse("Hallo wereld \uFFFD kapot", { question: "Hallo" });
  assert.equal(fffd.ok, false);
  assert.equal(fffd.code, "replacement_char");

  // Control bytes
  const ctrl = sanitizeAndValidateResponse("Hallo\x07wereld", { question: "Hallo" });
  assert.equal(ctrl.ok, false);
  assert.equal(ctrl.code, "control_chars");

  // Leaked special chat template tokens
  const leaked = sanitizeAndValidateResponse("<|im_start|>assistant\nHallo<|eot_id|>", { question: "Hallo" });
  assert.equal(leaked.ok, false);
  assert.equal(leaked.code, "leaked_tokens");

  // Raw API JSON envelope
  const rawJson = sanitizeAndValidateResponse('{"choices":[{"message":{"content":"hi"}}]}', { question: "Hallo" });
  assert.equal(rawJson.ok, false);
  assert.equal(rawJson.code, "raw_api_json");

  // Mixed script glued inside Dutch words
  const mixed = sanitizeAndValidateResponse("Dit is een testالبحثmidden in een woord.", { question: "Leg dit uit" });
  assert.equal(mixed.ok, false);
  assert.equal(mixed.code, "mixed_script_corruption");

  // Stray non-Latin script fragments scattered inside Dutch prose
  const stray = sanitizeAndValidateResponse(
    "Dit is een langere Nederlandse zin over software ontwikkeling en architectuur met plotseling 中文字符 en nog meer tekst voor de gebruiker.",
    { question: "Leg software-architectuur uit" }
  );
  assert.equal(stray.ok, false);
  assert.equal(stray.code, "stray_script_tokens");

  // Onzichtbare tekens midden in een woord (Latijns, Cyrillisch, Arabisch, CJK)
  for (const sample of ["Hallo\u200Bwereld, dit is verstopt.", "Те\u200Bкст", "ك\u200Bلمة", "語\u200B句"]) {
    const hidden = sanitizeAndValidateResponse(sample, { question: "Hallo" });
    assert.equal(hidden.ok, false, `verwacht hidden_chars voor ${JSON.stringify(sample)}`);
    assert.equal(hidden.code, "hidden_chars");
  }

  // Repetition loop
  const loop = sanitizeAndValidateResponse("Dit is een herhaling. ".repeat(8), { question: "Samenvatting?" });
  assert.equal(loop.ok, false);
  assert.equal(loop.code, "repetition_loop");

  // Unclosed <think> without final answer
  const unclosedThink = sanitizeAndValidateResponse("<think>ik ben nog aan het nadenken over dit probleem...", { question: "Wat nu?" });
  assert.equal(unclosedThink.ok, false);
  assert.equal(unclosedThink.code, "truncated_think");
});

test("accepts valid Dutch/English Markdown, strips <think> blocks cleanly, and allows requested non-Latin scripts", () => {
  const withThink = sanitizeAndValidateResponse("<think>even nadenken</think>\n## Antwoord\nAlles werkt — inclusief tabellen en `snake_case`.", {
    question: "Hoe werkt dit?",
  });
  assert.equal(withThink.ok, true);
  assert.equal(withThink.text, "## Antwoord\nAlles werkt — inclusief tabellen en `snake_case`.");
  assert.equal(withThink.diagnostics.strippedThink, true);

  // Explicit non-Latin question (Japanese/Arabic/Cyrillic) should be allowed cleanly
  const jp = sanitizeAndValidateResponse("こんにちは、元気ですか？", { question: "Vertaal こんにちは naar Nederlands" });
  assert.equal(jp.ok, true);

  const ar = sanitizeAndValidateResponse("مرحبا بك في المجلس", { question: "Schrijf مرحبا" });
  assert.equal(ar.ok, true);

  // Non-Latin inside fenced code block should not false-positive
  const code = sanitizeAndValidateResponse("Voorbeeld in code:\n```js\nconst greeting = 'こんにちは世界';\n```\nKlaar!", {
    question: "Geef een JS voorbeeld",
  });
  assert.equal(code.ok, true);

  assert.equal(stripThinkingBlocks("<think>a</think>OK").text, "OK");

  // Emoji met zero-width joiner (bijv. een familie-emoji) is geen corruptie.
  const emoji = sanitizeAndValidateResponse("Leuk h\u00E9, een familie: \u{1F468}\u200D\u{1F469}\u200D\u{1F467}.", { question: "Welke emoji?" });
  assert.equal(emoji.ok, true, JSON.stringify(emoji));
});

test("isUsefulModel filters out allam-2-7b and chairPriority ranks strong Dutch models above tiny/niche ones", () => {
  assert.equal(isUsefulModel("allam-2-7b"), false);
  assert.equal(isUsefulModel("playai-tts"), false);
  assert.equal(isUsefulModel("compound-beta"), false);
  assert.equal(isUsefulModel("llama-3.3-70b-versatile"), true);
  assert.equal(isUsefulModel("gemini-2.5-flash"), true);

  const claude = { kind: "cli", tool: "claude" };
  const gemini = { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" };
  const llama70 = { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" };
  const allam = { kind: "cloud", provider: "groq", model: "allam-2-7b" };
  assert.ok(chairPriority(claude) > chairPriority(gemini));
  assert.ok(chairPriority(gemini) > chairPriority(llama70));
  assert.ok(chairPriority(llama70) > chairPriority(allam));
});

test("runCouncilRound rejects corrupted answers, avoids weak chair, and fails over if first chair emits gibberish", async () => {
  const allam = { kind: "cloud", provider: "groq", model: "allam-2-7b", bloc: "Andere regio's" };
  const llama = { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile", bloc: "Amerika's" };
  const gemini = { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash", bloc: "Amerika's" };

  let synthAttempts = 0;
  const ask = async (member, messages) => {
    const sys = messages[0].content;
    if (sys.includes("voorzitter")) {
      synthAttempts++;
      // Eerste voorzitter levert beschadigde output → moet automatisch overschakelen naar de volgende!
      if (synthAttempts === 1) return "kapotte‒synthese\uFFFD";
      return `Helder en gecontroleerd eindantwoord door ${member.model}.`;
    }
    if (sys.includes("criticus")) return "Kritiek: antwoord A en B zijn goed onderbouwd.";
    if (member.model === "allam-2-7b") return "zoeken‒cijbijdrager beschikbaar 381";
    return `Goed antwoord van ${member.model}.`;
  };

  // Zet allam EERST in members om te bewijzen dat het NOOIT voorzitter wordt en zijn gibberish wordt geweigerd!
  const result = await runCouncilRound({
    question: "Hoe werkt The Council?",
    members: [allam, llama, gemini],
    ask,
  });

  assert.equal(result.answers.find(a => a.member.model === "allam-2-7b").ok, false);
  assert.match(result.answers.find(a => a.member.model === "allam-2-7b").error, /corrupted_text/);
  assert.equal(synthAttempts, 2);
  assert.notEqual(result.chair.model, "allam-2-7b");
  assert.match(result.final, /Helder en gecontroleerd eindantwoord/);
  assert.ok(result.notes.some(n => /beschadigd of onleesbaar antwoord automatisch tegengehouden/.test(n)));
});

test("runSpecialistCollaboration rejects corrupted specialist output and synthesizes cleanly from valid peers", async () => {
  const team = [
    { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" },
    { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" },
    { kind: "cloud", provider: "groq", model: "allam-2-7b" },
  ];
  let call = 0;
  const res = await runSpecialistCollaboration({
    roleId: "voice",
    question: "Geef een korte tip",
    specialists: team,
    ask: async member => {
      call++;
      if (member.model === "allam-2-7b") return "zoeken‒cijbijdrager beschikbaar 381";
      if (call <= 3) return `Prima advies van ${member.model}.`;
      if (call === 4) return "Beide antwoorden kloppen en zijn helder.";
      return "Definitief, helder gecontroleerd antwoord.";
    },
  });

  assert.equal(res.answers.filter(a => a.ok).length, 2);
  assert.equal(res.final, "Definitief, helder gecontroleerd antwoord.");
});

test("runCouncilRound pulls a substitute from another provider mid-round when a member hits rate/usage limit", async () => {
  const groq1 = { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile", bloc: "Amerika's" };
  const gemini1 = { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash", bloc: "Amerika's" };
  const groqBackup = { kind: "cloud", provider: "groq", model: "qwen/qwen3-32b", bloc: "Azië", substitute: true };
  const mistralBackup = { kind: "cloud", provider: "mistral", model: "mistral-large-latest", bloc: "Europa", substitute: true };

  const asked = [];
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [groq1, gemini1],
    benchPool: [groqBackup, mistralBackup],
    ask: async (member, msgs) => {
      asked.push(`${member.provider}|${member.model}`);
      if (member.provider === "groq") throw new Error("De gratis limiet van Groq is bereikt (HTTP 429).");
      const sys = msgs[0]?.content || "";
      if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
      if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
      return `Helder antwoord van ${member.model}.`;
    },
  });

  // Mistral (andere aanbieder) moet boven groqBackup gekozen zijn als directe invaller in dezelfde ronde!
  assert.ok(asked.includes("mistral|mistral-large-latest"), "andere aanbieder neemt direct over");
  assert.ok(!asked.includes("groq|qwen/qwen3-32b"), "uitgevallen provider wordt niet als eerste invaller gekozen");
  assert.equal(res.answers.filter(a => a.ok).length, 2);
  assert.ok(res.notes.some(n => /invaller\(s\)/.test(n)));
  assert.match(res.final, /zonder gegevensverlies/);
});

