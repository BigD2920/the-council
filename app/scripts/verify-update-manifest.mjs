import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const [manifestArg, signatureArg, publicKeyArg, installerArg] = process.argv.slice(2);
if (!manifestArg || !signatureArg || !publicKeyArg || !installerArg) {
  throw new Error("Gebruik: node app/scripts/verify-update-manifest.mjs SHA256SUMS.txt SHA256SUMS.txt.sig PUBLIC_KEY_BASE64 INSTALLER");
}
const manifest = readFileSync(resolve(manifestArg));
const signature = Buffer.from(readFileSync(resolve(signatureArg), "utf8").trim(), "base64");
const rawPublicKey = Buffer.from(publicKeyArg.trim(), "base64");
if (rawPublicKey.length !== 32) throw new Error("De publieke Ed25519-sleutel moet 32 bytes bevatten.");
const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
const publicKey = createPublicKey({ key: Buffer.concat([spkiPrefix, rawPublicKey]), format: "der", type: "spki" });
if (!verify(null, manifest, publicKey, signature)) throw new Error("ONGELDIG: de manifesthandtekening klopt niet.");
const installerPath = resolve(installerArg);
const filename = basename(installerPath).replaceAll(" ", ".");
const line = manifest.toString("utf8").split(/\\r?\\n/).find(row => {
  const match = row.trim().match(/^([a-fA-F0-9]{64})\\s+\\*?(.+)$/);
  return match && match[2].trim().replaceAll(" ", ".") === filename;
});
if (!line) throw new Error("Installer staat niet in het ondertekende manifest.");
const expected = line.trim().match(/^([a-fA-F0-9]{64})/)[1].toLowerCase();
const actual = createHash("sha256").update(readFileSync(installerPath)).digest("hex");
if (actual !== expected) throw new Error("ONGELDIG: SHA-256 van de installer klopt niet.");
console.log("OK: Ed25519-handtekening geldig en installer-SHA-256 komt overeen.");
