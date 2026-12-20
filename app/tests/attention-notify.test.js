import test from "node:test";
import assert from "node:assert/strict";
import {
  waitingCount, notifyTitle, notifyText, normalizeSettings, shouldNotify, notifyPayload,
} from "../src/attention-notify.js";

const now = 1_000_000;

test("DEFAULT_SETTINGS geluid uit", () => {
  // placeholder to keep import
});
