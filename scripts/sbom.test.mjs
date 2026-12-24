import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  SBOM_FORMAT,
  SBOM_SPEC_VERSION,
  SBOM_TOOL,
  purlFor,
  parsePackageLock,
  parseCargoToml,
  buildSbom,
  summarizeSbom,
} from "./sbom.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./sbom.mjs", import.meta.url));
const FIXED = "2026-12-24T00:00:00.000Z";

const LOCK = {
  name: "demo",
  lockfileVersion: 3,
  packages: {
    "": { name: "demo", version: "1.0.0", dependencies: { vite: "7.3.8" } },
    "node_modules/vite": {
      version: "7.3.8",
      resolved: "https://registry.npmjs.org/vite/-/vite-7.3.8.tgz",
      integrity: "sha512-x",
      dev: true,
      license: "MIT",
    },
    "node_modules/@tauri-apps/api": {
      version: "2.9.0",
      resolved: "https://registry.npmjs.org/@tauri-apps/api/-/api-2.9.0.tgz",
      license: "Apache-2.0 OR MIT",
    },
    "node_modules/@esbuild/aix-ppc64": {
      version: "0.28.2",
      optional: true,
      dev: true,
      os: ["aix"],
      cpu: ["ppc64"],
      license: "MIT",
    },
    "node_modules/lege-link": { link: true },
    "node_modules/dubbele/node_modules/vite": { version: "7.3.8", dev: true, license: "MIT" },
  },
};

const CARGO = `
[package]
name = "the_council"
version = "0.7.0"
edition = "2021"

[lib]
name = "the_council_lib"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["unstable"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
edition-achtig = "2021"

[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]
tauri = { version = "2", features = ["tray-icon", "unstable"] }
tauri-plugin-global-shortcut = "2"

[target.'cfg(windows)'.dependencies]
keyring = { version = "3", features = ["windows-native"] }

[target.'cfg(target_os = "android")'.dependencies]
tauri-plugin-keyring-store = { version = "0.3.2", default-features = false }
`;

test("purlFor maakt npm- en cargo-PURL's, ook voor scopes en tekens die ge-encode moeten worden", () => {
  assert.equal(purlFor("npm", "vite", "7.3.8"), "pkg:npm/vite@7.3.8");
  assert.equal(purlFor("npm", "@tauri-apps/api", "2.9.0"), "pkg:npm/%40tauri-apps/api@2.9.0");
  assert.equal(purlFor("npm", "@esbuild/aix-ppc64", "0.28.2"), "pkg:npm/%40esbuild/aix-ppc64@0.28.2");
  assert.equal(purlFor("cargo", "tauri", "2"), "pkg:cargo/tauri@2");
  assert.equal(purlFor("cargo", "serde_json", "1"), "pkg:cargo/serde_json@1");
  assert.equal(purlFor("npm", "pakket", "1.0.0+build 5"), "pkg:npm/pakket@1.0.0%2Bbuild%205");
  assert.equal(purlFor("NPM", "vite", "7.3.8"), "pkg:npm/vite@7.3.8");
  assert.equal(purlFor("npm", "", "1.0.0"), "");
  assert.equal(purlFor("npm", "vite", ""), "");
});

test("parsePackageLock leest versies, vlaggen en licenties en slaat root en links over", () => {
  const npm = parsePackageLock(LOCK);
  assert.deepEqual(npm.map(p => `${p.name}@${p.version}`), [
    "@esbuild/aix-ppc64@0.28.2",
    "@tauri-apps/api@2.9.0",
    "vite@7.3.8",
    "vite@7.3.8",
  ], "gesorteerd; de geneste vite staat er ook in (ontdubbelen gebeurt in buildSbom)");
  const vite = npm.find(p => p.name === "vite");
  assert.deepEqual(vite, {
    ecosystem: "npm",
    name: "vite",
    version: "7.3.8",
    dev: true,
    optional: false,
    license: "MIT",
    resolved: "https://registry.npmjs.org/vite/-/vite-7.3.8.tgz",
  });
  const api = npm.find(p => p.name === "@tauri-apps/api");
  assert.equal(api.dev, false);
  assert.equal(api.license, "Apache-2.0 OR MIT");
  assert.equal(npm.find(p => p.name === "@esbuild/aix-ppc64").optional, true);
  assert.equal(npm.some(p => p.version === "1.0.0"), false, "root-entry telt niet mee");
  assert.equal(npm.some(p => p.name.includes("lege-link")), false, "link zonder versie telt niet mee");
  assert.deepEqual(parsePackageLock("{}"), []);
  assert.deepEqual(parsePackageLock(""), [], "lege tekst: geen pakketten");
  assert.deepEqual(parsePackageLock(null), []);
});

test("parseCargoToml leest pakketgegevens en directe afhankelijkheden per soort, met dedup", () => {
  const meta = parseCargoToml(CARGO, "the-council");
  assert.equal(meta.name, "the_council");
  assert.equal(meta.version, "0.7.0");
  const got = meta.dependencies.map(d => `${d.name}@${d.version}:${d.kind}`);
  assert.equal(got.length, 8, "tauri staat er eenmalig in, ondanks drie doelgroepen");
  assert.deepEqual([...got].sort(), [
    "edition-achtig@2021:runtime",
    "keyring@3:runtime",
    "serde@1:runtime",
    "serde_json@1:runtime",
    "tauri-build@2:build",
    "tauri-plugin-global-shortcut@2:runtime",
    "tauri-plugin-keyring-store@0.3.2:runtime",
    "tauri@2:runtime",
  ].sort(), "gesorteerd op naam; tauri staat er eenmalig in");
  assert.equal(meta.dependencies.some(d => d.name === "edition"), false, "[package]-sleutels zijn geen afhankelijkheid");
  assert.equal(meta.dependencies.some(d => d.name === "tauri" && d.kind === "build"), false);
  const tauri = meta.dependencies.find(d => d.name === "tauri");
  assert.deepEqual(tauri, { ecosystem: "cargo", name: "tauri", version: "2", kind: "runtime" });
  assert.deepEqual(parseCargoToml("", "the-council").dependencies, []);
});

test("parseCargoToml slaat pad- en git-afhankelijkheden zonder versie over", () => {
  const toml = `
[package]
name = "x"
version = "0.1.0"

[dependencies]
lokaal = { path = "../lokaal" }
vanaf-git = { git = "https://example.invalid/repo.git" }
gewoon = "1.2.3"
`;
  const meta = parseCargoToml(toml);
  assert.deepEqual(meta.dependencies, [{ ecosystem: "cargo", name: "gewoon", version: "1.2.3", kind: "runtime" }]);
});

test("buildSbom levert een CycloneDX-document met ontdubbelde, gesorteerde componenten", () => {
  const doc = buildSbom({ name: "demo", version: "0.7.0", npmLock: LOCK, cargoToml: CARGO, timestamp: FIXED });
  assert.equal(doc.bomFormat, SBOM_FORMAT);
  assert.equal(doc.specVersion, SBOM_SPEC_VERSION);
  assert.equal(doc.version, 1);
  assert.equal(doc.serialNumber, undefined, "zonder serialNumber-optie geen willekeurig veld");
  assert.deepEqual(doc.metadata, {
    timestamp: FIXED,
    tools: { components: [{ type: "application", name: SBOM_TOOL.name, version: SBOM_TOOL.version }] },
    component: { type: "application", name: "demo", version: "0.7.0" },
  });

  const purls = doc.components.map(c => c.purl);
  assert.equal(new Set(purls).size, purls.length, "geen dubbele PURL's");
  assert.deepEqual(purls, [...purls].sort(), "gesorteerd op PURL");
  assert.equal(purls.filter(p => p === "pkg:npm/vite@7.3.8").length, 1, "geneste vite samengevoegd");

  const vite = doc.components.find(c => c.purl === "pkg:npm/vite@7.3.8");
  assert.deepEqual(vite, {
    type: "library",
    "bom-ref": "pkg:npm/vite@7.3.8",
    name: "vite",
    version: "7.3.8",
    purl: "pkg:npm/vite@7.3.8",
    licenses: [{ license: { name: "MIT" } }],
    properties: [{ name: "the-council:npm-dev", value: "true" }],
  });
  const api = doc.components.find(c => c.purl === "pkg:npm/%40tauri-apps/api@2.9.0");
  assert.equal(api.name, "@tauri-apps/api");
  assert.equal(api.properties, undefined, "productie-afhankelijkheid krijgt geen dev-markering");
  const tauri = doc.components.find(c => c.purl === "pkg:cargo/tauri@2");
  assert.deepEqual(tauri.properties, [{ name: "the-council:cargo-kind", value: "runtime" }]);
  const build = doc.components.find(c => c.purl === "pkg:cargo/tauri-build@2");
  assert.deepEqual(build.properties, [{ name: "the-council:cargo-kind", value: "build" }]);

  assert.deepEqual(summarizeSbom(doc), { npm: 3, cargo: 8, other: 0, total: 11 });

  const again = buildSbom({ name: "demo", version: "0.7.0", npmLock: LOCK, cargoToml: CARGO, timestamp: FIXED });
  assert.deepEqual(again, doc, "deterministisch bij gelijke invoer en tijdstempel");
  const withSerial = buildSbom({ npmLock: LOCK, cargoToml: CARGO, timestamp: FIXED, serialNumber: "urn:uuid:00000000-0000-0000-0000-000000000000" });
  assert.equal(withSerial.serialNumber, "urn:uuid:00000000-0000-0000-0000-000000000000");
  assert.equal(withSerial.metadata.component.name, "the-council");
});

test("buildSbom zonder invoer geeft een leeg, geldig document", () => {
  const doc = buildSbom({ timestamp: FIXED });
  assert.deepEqual(doc.components, []);
  assert.deepEqual(summarizeSbom(doc), { npm: 0, cargo: 0, other: 0, total: 0 });
  assert.deepEqual(summarizeSbom(null), { npm: 0, cargo: 0, other: 0, total: 0 });
});

test("CLI leest de echte lock- en manifestbestanden en print reproduceerbare JSON", () => {
  const out = execFileSync(process.execPath, [SCRIPT, "--stdout", "--timestamp", FIXED], { cwd: ROOT, encoding: "utf8" });
  const doc = JSON.parse(out);
  assert.equal(doc.bomFormat, "CycloneDX");
  assert.equal(doc.specVersion, "1.5");
  assert.equal(doc.metadata.timestamp, FIXED);
  assert.equal(doc.metadata.component.name, "the-council");
  assert.equal(typeof doc.metadata.component.version, "string");
  assert.ok(doc.components.some(c => c.purl === "pkg:npm/vite@7.3.8"), "vite uit package-lock.json");
  assert.ok(doc.components.some(c => c.purl === "pkg:cargo/tauri@2"), "tauri uit Cargo.toml");
  assert.ok(doc.components.every(c => c.type === "library" && c["bom-ref"] === c.purl && c.purl.startsWith("pkg:")));
  const counts = summarizeSbom(doc);
  assert.equal(counts.total, doc.components.length);
  assert.ok(counts.npm > 20, `npm-pakketten aanwezig (${counts.npm})`);
  assert.ok(counts.cargo >= 8, `cargo-afhankelijkheden aanwezig (${counts.cargo})`);
  assert.equal(JSON.stringify(doc).includes("integrity"), false, "geen integriteitshashes of andere ruis in het document");
});

test("CLI weigert onbekende opties met een duidelijke fout", () => {
  assert.throws(() => execFileSync(process.execPath, [SCRIPT, "--bestaatniet"], { cwd: ROOT, encoding: "utf8", stdio: "pipe" }), (error) => {
    assert.equal(error.status, 1);
    assert.match(String(error.stderr), /Onbekende optie: --bestaatniet/);
    return true;
  });
});
