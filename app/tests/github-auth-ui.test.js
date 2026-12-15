import test from "node:test";
import assert from "node:assert/strict";
import { createGithubAuthRuntime, githubAuthCard, refreshGithubAuthStatus } from "../src/github-auth-ui.js";

test("GitHub sign-in card never asks for a PAT and shows the secure device flow", () => {
  const rt = createGithubAuthRuntime();
  rt.status = false;
  const html = githubAuthCard(rt, value => String(value));
  assert.match(html, /Aanmelden met GitHub/);
  assert.match(html, /geen persoonlijke toegangstoken \(PAT\)/);
  assert.doesNotMatch(html, /github_pat_/);
});

test("device flow code is escaped before it reaches the UI", () => {
  const rt = createGithubAuthRuntime();
  rt.status = false;
  rt.pending = {
    user_code: "<img src=x onerror=alert(1)>",
    verification_uri: "https://github.com/login/device",
    expires_in: 600,
    interval: 5,
  };
  const html = githubAuthCard(rt, value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"));
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img/);
});

test("OAuth status is loaded through the native command", async () => {
  const rt = createGithubAuthRuntime();
  await refreshGithubAuthStatus(rt, async command => {
    assert.equal(command, "github_auth_status");
    return true;
  });
  assert.equal(rt.status, true);
  assert.equal(rt.error, "");
});
