import test from "node:test";
import assert from "node:assert/strict";
import {
  isSensitiveText, redactRegions, maskRect, applyRedaction, redactByCoordinates,
} from "../src/screen-redact.js";

test("isSensitiveText password", () => {
  assert.equal(isSensitiveText("Password field"), true);
  assert.equal(isSensitiveText("Gewoon tekst"), false);
});

test("isSensitiveText token", () => {
  assert.equal(isSensitiveText("api_token"), true);
});

test("redactRegions markeert gevoelige labels", () => {
  const regions = [
    { x: 0, y: 0, w: 10, h: 10, label: "password" },
    { x: 20, y: 0, w: 10, h: 10, label: "tekst" },
  ];
  const r = redactRegions(regions);
  assert.equal(r.length, 1);
  assert.equal(r[0].reason, "gevoelig label");
});

test("redactRegions met sensitiveLabels", () => {
  const regions = [{ x: 0, y: 0, w: 10, h: 10, label: "veld" }];
  const r = redactRegions(regions, { sensitiveLabels: ["veld"] });
  assert.equal(r.length, 1);
});

test("maskRect", () => {
  const m = maskRect({ x: 1, y: 2, w: 3, h: 4 });
  assert.equal(m.masked, true);
  assert.equal(m.color, "#000000");
});

test("applyRedaction markeert geredacteerde", () => {
  const items = [{ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 }];
  const red = [{ x: 0, y: 0, w: 10, h: 10 }];
  const r = applyRedaction(items, red);
  assert.equal(r[0].redacted, true);
  assert.equal(r[1].redacted, false);
});

test("redactByCoordinates", () => {
  const regions = [{ x: 5, y: 5, w: 2, h: 2 }];
  const blocked = [{ x: 0, y: 0, w: 10, h: 10 }];
  const r = redactByCoordinates(regions, blocked);
  assert.equal(r.length, 1);
  assert.equal(r[0].reason, "geblokkeerde regio");
});