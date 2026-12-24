import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeUpdateChannel,
  getUpdateChannel,
  updateChannelLabel,
  createUpdateRuntime,
  updatesCard,
  autoUpdateOnce,
  installPendingUpdate,
  startupUpdatesAndSync,
  UPDATE_START_DELAY_MS,
} from "../src/updates-ui.js";
import {
  WEEK_MS,
  parseVersion,
  compareVersions,
  checkWeeklyCadence,
  hasRequiredSignedAssets,
  verifyCommitChecks,
  selectPromotionCandidate,
  buildPromotedNotes,
} from "../scripts/promote-stable-release.mjs";

const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const signedAssets = (tag = "0.2.150") => [
  { name: `The.Council_${tag}_x64-setup.exe` },
  { name: `The.Council_${tag}_x64_en-US.msi` },
  { name: "SHA256SUMS.txt" },
  { name: "SHA256SUMS.txt.sig" },
];
const mkRelease = (tag, { prerelease = false, draft = false, published_at = "2026-12-01T12:00:00Z", body = "", assets } = {}) => ({
  tag_name: tag,
  prerelease,
  draft,
  published_at,
  body,
  assets: assets ?? signedAssets(tag.replace(/^v/, "")),
});

test("updatekanaal valt veilig terug op stabiel en herkent test", () => {
  assert.equal(normalizeUpdateChannel(undefined), "stable");
  assert.equal(normalizeUpdateChannel(""), "stable");
  assert.equal(normalizeUpdateChannel("stable"), "stable");
  assert.equal(normalizeUpdateChannel("anders"), "stable");
  assert.equal(normalizeUpdateChannel("test"), "test");
  assert.equal(normalizeUpdateChannel("  TEST "), "test");
  assert.equal(getUpdateChannel({}), "stable");
  assert.equal(getUpdateChannel({ preferences: { updateChannel: "test" } }), "test");
  assert.equal(updateChannelLabel("stable"), "Stabiel");
  assert.equal(updateChannelLabel("test"), "Test");
});

test("updatesCard toont kanaalkeuze met Stabiel als standaard en labelt testversies", () => {
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.139", has_token: false, auth_kind: "none" };
  const stableHtml = updatesCard({ preferences: {} }, rt, esc);
  assert.match(stableHtml, /id="upd-channel"/);
  assert.match(stableHtml, /<option value="stable" selected>/);
  assert.match(stableHtml, /kanaal: Stabiel/);

  rt.pendingUpdate = { latest: "0.2.150", current: "0.2.139", notes: "", channel: "test", prerelease: true };
  const testHtml = updatesCard({ preferences: { updateChannel: "test" } }, rt, esc);
  assert.match(testHtml, /<option value="test" selected>/);
  assert.match(testHtml, /kanaal: Test/);
  assert.match(testHtml, /testversie/);
});

test("autoUpdateOnce, installPendingUpdate en startupUpdatesAndSync geven het gekozen kanaal door", async () => {
  const calls = [];
  const rt = createUpdateRuntime();
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    if (cmd === "update_status") return { current: "0.2.139", has_token: false, auth_kind: "none", can_self_update: true };
    if (cmd === "update_check") return { current: "0.2.139", latest: "0.2.150", available: true, notes: "", channel: args.channel, prerelease: args.channel === "test" };
    if (cmd === "update_install") return "ok";
    throw new Error("onverwacht: " + cmd);
  };
  const r = await autoUpdateOnce({ invoke, rt, channel: "test", addLog: () => {} });
  assert.equal(r.state, "available");
  assert.equal(r.channel, "test");
  assert.equal(r.prerelease, true);
  assert.deepEqual(calls, [["update_check", { channel: "test" }]]);

  await installPendingUpdate({ rt, invoke, rerender: () => {} });
  assert.deepEqual(calls[1], ["update_install", { channel: "test" }]);

  const timeouts = [];
  const timers = { setTimeout: (fn, ms) => timeouts.push([fn, ms]), setInterval: () => {} };
  const startupCalls = [];
  const rt2 = createUpdateRuntime();
  await startupUpdatesAndSync({
    getData: () => ({ preferences: { updateChannel: "test" } }),
    rt: rt2,
    invoke: async (cmd, args) => {
      startupCalls.push([cmd, args]);
      if (cmd === "update_status") return { current: "0.2.139", has_token: false, auth_kind: "none", can_self_update: true };
      if (cmd === "update_check") return { current: "0.2.139", latest: "0.2.150", available: false, notes: "", channel: args.channel, prerelease: false };
      throw new Error("onverwacht: " + cmd);
    },
    save: () => {},
    addLog: () => {},
    rerender: () => {},
    timers,
  });
  assert.equal(rt2.channel, "test");
  assert.equal(timeouts[0][1], UPDATE_START_DELAY_MS);
  timeouts[0][0]();
  for (let i = 0; i < 10 && !startupCalls.some(([c]) => c === "update_check"); i++) await new Promise(res => setTimeout(res, 0));
  assert.deepEqual(startupCalls, [
    ["update_status", undefined],
    ["update_check", { channel: "test" }],
  ]);
});

test("promote-stable: versievergelijking en weeklimiet (ook via stable-promoted-at marker)", () => {
  assert.deepEqual(parseVersion("v0.2.140"), [0, 2, 140]);
  assert.equal(parseVersion("v0.2.140-beta"), null);
  assert.ok(compareVersions("v0.2.150", "v0.2.149") > 0);

  const now = Date.parse("2026-12-23T12:00:00Z");
  const recentStable = mkRelease("v0.2.139", { published_at: "2026-12-20T12:00:00Z" });
  const blocked = checkWeeklyCadence([recentStable], now, WEEK_MS);
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason, /minder dan 7 dagen/);

  const oldButRecentlyPromoted = mkRelease("v0.2.139", {
    published_at: "2026-12-01T12:00:00Z",
    body: buildPromotedNotes("Eerste notitie", "2026-12-21T12:00:00.000Z"),
  });
  assert.equal(checkWeeklyCadence([oldButRecentlyPromoted], now, WEEK_MS).allowed, false);

  const olderStable = mkRelease("v0.2.139", { published_at: "2026-12-15T12:00:00Z" });
  assert.equal(checkWeeklyCadence([olderStable], now, WEEK_MS).allowed, true);
});

test("promote-stable: selecteert nieuwste of gevraagde testversie en weigert lagere of onvolledige releases", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  const stable = mkRelease("v0.2.139", { published_at: "2026-12-10T12:00:00Z" });
  const oldTest = mkRelease("v0.2.138", { prerelease: true });
  const goodTest1 = mkRelease("v0.2.141", { prerelease: true });
  const goodTest2 = mkRelease("v0.2.145", { prerelease: true });
  const noSig = mkRelease("v0.2.146", { prerelease: true, assets: [{ name: "The.Council_0.2.146_x64-setup.exe" }] });

  assert.equal(hasRequiredSignedAssets(goodTest2).ok, true);
  assert.equal(hasRequiredSignedAssets(noSig).ok, false);

  const latest = selectPromotionCandidate({ releases: [stable, oldTest, goodTest1, goodTest2], nowMs: now });
  assert.equal(latest.ok, true);
  assert.equal(latest.candidate.tag_name, "v0.2.145");

  const chosen = selectPromotionCandidate({ releases: [stable, goodTest1, goodTest2], requestedTag: "v0.2.141", nowMs: now });
  assert.equal(chosen.ok, true);
  assert.equal(chosen.candidate.tag_name, "v0.2.141");

  assert.equal(selectPromotionCandidate({ releases: [stable, oldTest], requestedTag: "v0.2.138", nowMs: now }).ok, false);
  assert.equal(selectPromotionCandidate({ releases: [stable, noSig], requestedTag: "v0.2.146", nowMs: now }).ok, false);
  assert.equal(selectPromotionCandidate({ releases: [stable], requestedTag: "v0.2.139", nowMs: now }).ok, false);
});

test("promote-stable: verifyCommitChecks eist groene build/publish en negeert losse cron-jobs", () => {
  const okRuns = [
    { name: "build", status: "completed", conclusion: "success", completed_at: "2026-12-22T21:00:00Z" },
    { name: "publish", status: "completed", conclusion: "success", completed_at: "2026-12-22T21:07:00Z" },
    { name: "werkwatch", status: "completed", conclusion: "failure", completed_at: "2026-12-22T21:10:00Z" },
    { name: "instructie", status: "completed", conclusion: "failure", completed_at: "2026-12-22T21:10:00Z" },
  ];
  assert.equal(verifyCommitChecks(okRuns, { state: "pending", total_count: 0 }).ok, true);

  const missingPublish = [{ name: "build", status: "completed", conclusion: "success" }];
  assert.equal(verifyCommitChecks(missingPublish).ok, false);

  const failedAndroid = [...okRuns, { name: "build-android", status: "completed", conclusion: "failure" }];
  assert.equal(verifyCommitChecks(failedAndroid).ok, false);

  const badStatus = verifyCommitChecks(okRuns, { state: "failure", total_count: 1 });
  assert.equal(badStatus.ok, false);
});
