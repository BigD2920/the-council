import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign, verify } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("release signing and offline verification scripts agree; tampering is rejected", () => {
  const temp = mkdtempSync(join(tmpdir(), "council-update-signing-"));
  try {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const publicDer = publicKey.export({ type: "spki", format: "der" });
    const publicKeyBase64 = publicDer.subarray(publicDer.length - 32).toString("base64");
    const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
    const installer = Buffer.from("test installer bytes");
    const installerPath = join(temp, "Council-test-setup.exe");
    const manifestPath = join(temp, "SHA256SUMS.txt");
    const signaturePath = manifestPath + ".sig";
    const manifest = Buffer.from(createHash("sha256").update(installer).digest("hex") + "  Council-test-setup.exe\n");
    writeFileSync(installerPath, installer);
    writeFileSync(manifestPath, manifest);

    execFileSync(process.execPath, [resolve("scripts/sign-update-manifest.mjs"), manifestPath], {
      env: { ...process.env, UPDATE_SIGNING_PRIVATE_KEY: privatePem },
      stdio: "pipe"
    });
    const signature = readFileSync(signaturePath, "utf8").trim();
    assert.equal(verify(null, manifest, publicKey, Buffer.from(signature, "base64")), true);
    execFileSync(process.execPath, [resolve("scripts/verify-update-manifest.mjs"), manifestPath, signaturePath, publicKeyBase64, installerPath], { stdio: "pipe" });

    writeFileSync(manifestPath, Buffer.from(manifest.toString("utf8").replace("Council-test", "Council-evil")));
    assert.throws(() => execFileSync(process.execPath, [resolve("scripts/verify-update-manifest.mjs"), manifestPath, signaturePath, publicKeyBase64, installerPath], { stdio: "pipe" }));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
