import test from "node:test";
import assert from "node:assert/strict";
import {
  PULL_PROGRESS_EVENT,
  formatBytes,
  formatPullProgress,
  modelIsListed,
  pullModelWithProgress,
  cancelModelPull,
} from "../src/ollama-pull.js";

test("formatBytes en modelIsListed werken eerlijk (cloud-tags tellen niet mee)", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2 KB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5 MB");
  assert.equal(formatBytes(1.5 * 1024 ** 3), "1,5 GB");

  assert.equal(modelIsListed([{ name: "llama3.2:latest" }], "llama3.2"), true);
  assert.equal(modelIsListed([{ name: "qwen3:4b" }], "qwen3:4b"), true);
  assert.equal(modelIsListed([{ name: "qwen3-cloud:latest" }], "qwen3-cloud"), false);
  assert.equal(modelIsListed([{ name: "ander:1b" }], "qwen3:4b"), false);
});

test("bezig en klaar: toont percentage/bytes en zet status pas op installed na ollama_list_models", async () => {
  const updates = [];
  let emit = null;
  let unsubscribed = false;
  const result = await pullModelWithProgress({
    model: "qwen3:4b",
    listen: async (name, handler) => {
      assert.equal(name, PULL_PROGRESS_EVENT);
      emit = handler;
      return () => { unsubscribed = true; };
    },
    invoke: async (cmd, args) => {
      if (cmd === "ollama_pull") {
        emit({ payload: { model: "ander:1b", completed: 1, total: 10, percent: 10 } }); // wordt genegeerd
        emit({ payload: { model: "qwen3:4b", status: "pulling", completed: 1024 ** 3, total: 2 * 1024 ** 3, percent: 50 } });
        assert.equal(args.model, "qwen3:4b");
        return "qwen3:4b";
      }
      if (cmd === "ollama_list_models") return [{ name: "qwen3:4b" }];
      throw new Error("onverwacht: " + cmd);
    },
    onUpdate: s => updates.push(s),
  });

  assert.equal(unsubscribed, true);
  assert.equal(result.phase, "installed");
  assert.equal(formatPullProgress(result), "Geïnstalleerd");
  const busy = updates.find(u => u.percent === 50);
  assert.ok(busy, "tussenstap met 50% wordt getoond");
  assert.equal(formatPullProgress(busy), "Bezig… 50% (1,0 GB / 2,0 GB)");
  assert.ok(updates.some(u => u.phase === "verifying"));
});

test("klaar zonder vermelding in ollama_list_models wordt eerlijk als fout gemeld", async () => {
  const result = await pullModelWithProgress({
    model: "qwen3:4b",
    invoke: async cmd => (cmd === "ollama_pull" ? "qwen3:4b" : []),
  });
  assert.equal(result.phase, "error");
  assert.equal(result.canRetry, true);
  assert.match(formatPullProgress(result), /nog niet in Ollama/);
});

test("geannuleerd: onderscheidt annuleren van een fout en geeft canRetry=true", async () => {
  const calls = [];
  const cancelled = await cancelModelPull({
    model: "qwen3:4b",
    invoke: async (cmd, args) => { calls.push([cmd, args]); return true; },
  });
  assert.equal(cancelled, true);
  assert.deepEqual(calls, [["ollama_pull_cancel", { model: "qwen3:4b" }]]);

  const result = await pullModelWithProgress({
    model: "qwen3:4b",
    invoke: async () => { throw new Error("Download geannuleerd."); },
  });
  assert.equal(result.phase, "cancelled");
  assert.equal(result.canRetry, true);
  assert.equal(formatPullProgress(result), "Geannuleerd");
});

test("mislukt: foutmelding wordt bewaard en opnieuw proberen lukt daarna", async () => {
  let attempt = 0;
  const invoke = async cmd => {
    if (cmd === "ollama_pull") {
      attempt += 1;
      if (attempt === 1) throw new Error("verbinding verbroken");
      return "qwen3:4b";
    }
    if (cmd === "ollama_list_models") return [{ name: "qwen3:4b" }];
    throw new Error("onverwacht: " + cmd);
  };

  const first = await pullModelWithProgress({ model: "qwen3:4b", invoke });
  assert.equal(first.phase, "error");
  assert.equal(first.canRetry, true);
  assert.match(formatPullProgress(first), /Mislukt: verbinding verbroken/);

  const second = await pullModelWithProgress({ model: "qwen3:4b", invoke });
  assert.equal(second.phase, "installed");
  assert.equal(attempt, 2);
});
