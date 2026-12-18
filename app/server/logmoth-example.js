// Isolated server-side example for The Council. Synthetic requests only.
// Run: node server/logmoth-example.js
// The exporter stays disabled unless LOGMOTH_INSTANCE_URL and
// LOGMOTH_INGEST_KEY are set in the server environment.

import http from "node:http";
import { pathToFileURL } from "node:url";
import { createLogmothExporter } from "./logmoth-exporter.js";

export const EXAMPLE_SERVICE = "the-council-example";

export function createSyntheticHandler({ exporter, log = console.log }) {
  let counter = 0;
  return (req, res) => {
    counter += 1;
    const request_id = `example-request-${String(counter).padStart(4, "0")}`;
    const failed = req.url === "/fail";
    const level = failed ? "error" : "info";
    const status = failed ? 502 : 200;

    // Existing logging path stays in place.
    log(JSON.stringify({ level, request_id, method: req.method, path: req.url, status }));

    // Only allowlisted fields are exported: service, request_id, level and
    // status or error type. Bodies, headers and raw messages never leave.
    exporter.record(
      failed
        ? { service: EXAMPLE_SERVICE, request_id, level, error_type: "upstream_error" }
        : { service: EXAMPLE_SERVICE, request_id, level, status },
    );

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, request_id }));
  };
}

async function main() {
  const exporter = createLogmothExporter({ service: EXAMPLE_SERVICE });
  const server = http.createServer(createSyntheticHandler({ exporter }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  for (const path of ["/synthetic", "/fail"]) {
    const response = await fetch(`${base}${path}`);
    console.log("synthetic request:", await response.json());
  }
  await new Promise((resolve) => server.close(resolve));
  await exporter.close();
  console.log("exporter enabled:", exporter.enabled, exporter.disabledReason ?? "");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}