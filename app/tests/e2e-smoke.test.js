import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";

const VITE_PORT = 1420;
const VITE_URL = `http://127.0.0.1:${VITE_PORT}`;
let viteProc = null;

async function waitForPort(port, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
          res.resume();
          resolve();
        });
        req.on("error", reject);
        req.setTimeout(1000, () => { req.destroy(); reject(new Error("timeout")); });
      });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Vite dev server op poort ${port} niet bereikbaar na ${timeoutMs} ms`);
}

test("e2e smoke: app start, laadt en toont kern-UI", async (t) => {
  viteProc = spawn("npx", ["vite", "--host", "127.0.0.1", "--port", String(VITE_PORT)], {
    cwd: "app",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, VITE_PORT: String(VITE_PORT) },
  });

  viteProc.stdout.on("data", () => { /* dev server output */ });
  viteProc.stderr.on("data", () => { /* dev server output */ });

  try {
    await waitForPort(VITE_PORT);

    const html = await new Promise((resolve, reject) => {
      http.get(`${VITE_URL}/`, (res) => {
        let data = "";
        res.on("data", (chunk) => { data += chunk; });
        res.on("end", () => resolve(data));
      }).on("error", reject);
    });

    assert.ok(typeof html === "string" && html.length > 0, "app levert HTML op");
    assert.ok(html.includes("<html") || html.includes("<!doctype"), "HTML-document");

    // Kern-UI elementen die in de app moeten verschijnen.
    for (const selector of ["chat", "raads", "council", "input", "bericht"]) {
      const lower = html.toLowerCase();
      assert.ok(lower.includes(selector.toLowerCase()), `UI bevat "${selector}"`);
    }
  } finally {
    if (viteProc) {
      viteProc.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 1000));
      if (!viteProc.killed) viteProc.kill("SIGKILL");
    }
  }
});
