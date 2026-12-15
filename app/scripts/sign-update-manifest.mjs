import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const pem = process.env.UPDATE_SIGNING_PRIVATE_KEY;
if (!pem || !pem.includes("PRIVATE KEY")) throw new Error("GitHub Actions secret UPDATE_SIGNING_PRIVATE_KEY ontbreekt of is ongeldig.");
const manifestPath = resolve(process.argv[2] || "../release-files/SHA256SUMS.txt");
const manifest = readFileSync(manifestPath);
const signature = sign(null, manifest, createPrivateKey(pem));
writeFileSync(manifestPath + ".sig", signature.toString("base64") + "\n", { flag: "w" });
console.log("Ed25519 release manifest signature created.");
