import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const directory = resolve("app/.secrets");
const privatePath = resolve(directory, "update-signing-private.pem");
if (existsSync(privatePath)) throw new Error("Signing key bestaat al. Overschrijf hem niet; bewaar de bestaande sleutel veilig.");
mkdirSync(directory, { recursive: true });
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const der = publicKey.export({ type: "spki", format: "der" });
const rawPublicKey = der.subarray(der.length - 32);
writeFileSync(privatePath, privateKey.export({ type: "pkcs8", format: "pem" }), { flag: "wx", mode: 0o600 });
console.log("GitHub repository variable UPDATE_SIGNING_PUBLIC_KEY:");
console.log(rawPublicKey.toString("base64"));
console.log("\nGitHub Actions secret UPDATE_SIGNING_PRIVATE_KEY: inhoud van app/.secrets/update-signing-private.pem");
console.log("Bewaar de private key ook in een veilige offline back-up. Commit dit bestand NOOIT.");
