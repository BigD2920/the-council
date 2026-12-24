#!/usr/bin/env node
// SBOM-generator (werkorder 9, stap 5): CycloneDX-JSON uit de bestaande lock-/manifestbestanden.
//
// Puur en zonder externe dependencies of netwerk: npm-pakketten komen uit
// `app/package-lock.json` (lockfileVersion 3) en de directe Rust-afhankelijkheden uit
// `app/src-tauri/Cargo.toml` (de commit bevat nog geen Cargo.lock). Geen geheimen, geen
// tokens: alleen pakketnaam, versie, licentie en herkomst.
//
// Gebruik:
//   node scripts/sbom.mjs                         → schrijft docs/sbom.cdx.json
//   node scripts/sbom.mjs --stdout                → print JSON naar stdout
//   node scripts/sbom.mjs --out pad.json          → schrijft naar een ander pad
//   node scripts/sbom.mjs --stdout --timestamp 2026-12-24T00:00:00.000Z   → reproduceerbaar

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SBOM_FORMAT = "CycloneDX";
export const SBOM_SPEC_VERSION = "1.5";
export const SBOM_TOOL = Object.freeze({ name: "the-council-sbom", version: "1.0.0" });

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** PURL voor een npm-pakket: `pkg:npm/vite@7.3.8`, met `%40` voor de scope. */
function npmPurl(name, version) {
  const scoped = name.startsWith("@") && name.includes("/");
  const slash = name.indexOf("/");
  const scope = scoped ? name.slice(1, slash) : "";
  const bare = scoped ? name.slice(slash + 1) : name;
  return `pkg:npm/${scoped ? `%40${encodeURIComponent(scope)}/` : ""}${encodeURIComponent(bare)}@${encodeURIComponent(version)}`;
}

/** PURL voor een Cargo-pakket: `pkg:cargo/tauri@2`. */
function cargoPurl(name, version) {
  return `pkg:cargo/${encodeURIComponent(name)}@${encodeURIComponent(version)}`;
}

/** PURL voor een component in het opgegeven ecosysteem (npm of cargo). */
export function purlFor(ecosystem, name, version) {
  const eco = String(ecosystem ?? "").trim().toLowerCase();
  const n = String(name ?? "").trim();
  const v = String(version ?? "").trim();
  if (!n || !v) return "";
  if (eco === "npm") return npmPurl(n, v);
  if (eco === "cargo") return cargoPurl(n, v);
  return `pkg:${encodeURIComponent(eco)}/${encodeURIComponent(n)}@${encodeURIComponent(v)}`;
}

function nameFromLockPath(path) {
  const marker = "node_modules/";
  const i = path.lastIndexOf(marker);
  return i >= 0 ? path.slice(i + marker.length) : "";
}

/**
 * Leest `app/package-lock.json` (object of tekst) en geeft de geïnstalleerde npm-pakketten
 * terug: `{ ecosystem: "npm", name, version, dev, optional, license, resolved }`,
 * gesorteerd op naam en versie. De root-entry en link-entries zonder versie worden overgeslagen.
 */
export function parsePackageLock(input) {
  const lock = typeof input === "string" ? (input.trim() ? JSON.parse(input) : {}) : input;
  const packages = lock && typeof lock === "object" && lock.packages && typeof lock.packages === "object" ? lock.packages : {};
  const out = [];
  for (const [path, entry] of Object.entries(packages)) {
    if (!path || !entry || typeof entry !== "object") continue;
    const version = typeof entry.version === "string" ? entry.version.trim() : "";
    if (!version) continue;
    const name = typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : nameFromLockPath(path);
    if (!name) continue;
    out.push({
      ecosystem: "npm",
      name,
      version,
      dev: entry.dev === true,
      optional: entry.optional === true,
      license: typeof entry.license === "string" && entry.license.trim() ? entry.license.trim() : null,
      resolved: typeof entry.resolved === "string" ? entry.resolved : null,
    });
  }
  out.sort((a, b) => compare(a.name, b.name) || compare(a.version, b.version));
  return out;
}

function sectionKind(section) {
  if (section === "dependencies" || section.endsWith(".dependencies")) return "runtime";
  if (section === "build-dependencies" || section.endsWith(".build-dependencies")) return "build";
  if (section === "dev-dependencies" || section.endsWith(".dev-dependencies")) return "dev";
  return null;
}

function versionFromTomlValue(value) {
  const text = String(value ?? "").trim();
  if (text.startsWith("{")) {
    const m = text.match(/\bversion\s*=\s*"([^"]+)"/);
    return m ? m[1].trim() : "";
  }
  const m = text.match(/^"([^"]+)"/);
  return m ? m[1].trim() : "";
}

/**
 * Leest de directe afhankelijkheden uit `Cargo.toml`: `{ name, version, dependencies:
 * [{ ecosystem: "cargo", name, version, kind }] }`. Alleen pakketten met een expliciete
 * versie in `[dependencies]`, `[build-dependencies]`, `[dev-dependencies]` of de
 * doelgroep-varianten daarvan (zoals `[target.'cfg(...)'.dependencies]`) tellen mee.
 * Dezelfde naam+versie in meerdere doelgroepen wordt één keer opgenomen.
 */
export function parseCargoToml(text, fallbackName = "") {
  let name = String(fallbackName ?? "");
  let version = "";
  let section = "";
  let kind = null;
  const found = new Map();
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("[")) {
      section = line.replace(/^\[+|\]+$/g, "").trim();
      kind = sectionKind(section);
      continue;
    }
    if (section === "package") {
      const n = line.match(/^name\s*=\s*"([^"]+)"/);
      if (n) name = n[1];
      const v = line.match(/^version\s*=\s*"([^"]+)"/);
      if (v) version = v[1];
      continue;
    }
    if (!kind) continue;
    const m = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!m) continue;
    const depVersion = versionFromTomlValue(m[2]);
    if (!depVersion) continue;
    const key = `${m[1]}@${depVersion}`;
    if (!found.has(key)) found.set(key, { ecosystem: "cargo", name: m[1], version: depVersion, kind });
  }
  const dependencies = [...found.values()].sort((a, b) => compare(a.name, b.name) || compare(a.version, b.version));
  return { name, version, dependencies };
}

/**
 * Bouwt een CycloneDX 1.5-document (`bomFormat`, `specVersion`, `metadata`, `components`).
 * `npmLock` mag een object of de tekst van package-lock.json zijn; `cargoToml` de tekst van
 * Cargo.toml. Componenten worden ontdubbeld op PURL en gesorteerd, zodat dezelfde invoer
 * met dezelfde `timestamp` exact hetzelfde document geeft.
 */
export function buildSbom({
  name = "the-council",
  version = "0.1.0",
  npmLock = null,
  cargoToml = "",
  timestamp = new Date().toISOString(),
  serialNumber = null,
} = {}) {
  const npm = npmLock == null ? [] : parsePackageLock(npmLock);
  const cargo = cargoToml ? parseCargoToml(cargoToml).dependencies : [];
  const components = new Map();
  for (const p of npm) {
    const purl = purlFor("npm", p.name, p.version);
    if (!purl || components.has(purl)) continue;
    const component = { type: "library", "bom-ref": purl, name: p.name, version: p.version, purl };
    if (p.license) component.licenses = [{ license: { name: p.license } }];
    if (p.dev) component.properties = [{ name: "the-council:npm-dev", value: "true" }];
    components.set(purl, component);
  }
  for (const d of cargo) {
    const purl = purlFor("cargo", d.name, d.version);
    if (!purl || components.has(purl)) continue;
    components.set(purl, {
      type: "library",
      "bom-ref": purl,
      name: d.name,
      version: d.version,
      purl,
      properties: [{ name: "the-council:cargo-kind", value: d.kind }],
    });
  }
  const sorted = [...components.values()].sort((a, b) => compare(a.purl, b.purl));
  const doc = {
    bomFormat: SBOM_FORMAT,
    specVersion: SBOM_SPEC_VERSION,
    version: 1,
    ...(serialNumber ? { serialNumber } : {}),
    metadata: {
      timestamp,
      tools: { components: [{ type: "application", name: SBOM_TOOL.name, version: SBOM_TOOL.version }] },
      component: { type: "application", name, version },
    },
    components: sorted,
  };
  return doc;
}

/** Telt de componenten per ecosysteem: `{ npm, cargo, other, total }`. */
export function summarizeSbom(doc) {
  const counts = { npm: 0, cargo: 0, other: 0, total: 0 };
  for (const c of Array.isArray(doc?.components) ? doc.components : []) {
    const purl = String(c?.purl ?? "");
    if (purl.startsWith("pkg:npm/")) counts.npm++;
    else if (purl.startsWith("pkg:cargo/")) counts.cargo++;
    else counts.other++;
    counts.total++;
  }
  return counts;
}

function parseArgs(argv) {
  const opts = { out: "docs/sbom.cdx.json", stdout: false, timestamp: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--stdout") opts.stdout = true;
    else if (arg === "--out") opts.out = argv[++i] ?? opts.out;
    else if (arg === "--timestamp") opts.timestamp = argv[++i] ?? null;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new Error(`Onbekende optie: ${arg}`);
  }
  return opts;
}

function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log("Gebruik: node scripts/sbom.mjs [--out pad.json | --stdout] [--timestamp ISO]");
    return 0;
  }
  const root = fileURLToPath(new URL("..", import.meta.url));
  const npmLock = readFileSync(resolve(root, "app/package-lock.json"), "utf8");
  const cargoToml = readFileSync(resolve(root, "app/src-tauri/Cargo.toml"), "utf8");
  const cargoMeta = parseCargoToml(cargoToml, "the-council");
  const doc = buildSbom({
    name: cargoMeta.name || "the-council",
    version: cargoMeta.version || "0.1.0",
    npmLock,
    cargoToml,
    timestamp: opts.timestamp || new Date().toISOString(),
  });
  const json = JSON.stringify(doc, null, 2) + "\n";
  const counts = summarizeSbom(doc);
  if (opts.stdout) {
    process.stdout.write(json);
    return 0;
  }
  const target = resolve(root, opts.out);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, json);
  console.log(`SBOM geschreven: ${opts.out} · npm ${counts.npm} · cargo ${counts.cargo} · totaal ${counts.total}`);
  return 0;
}

const isMain = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`SBOM maken mislukt: ${error?.message || error}`);
    process.exitCode = 1;
  }
}
