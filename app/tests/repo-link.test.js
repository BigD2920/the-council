import test from "node:test";
import assert from "node:assert/strict";
import {
  ensureRepoLinks, parseRepoUrl, validateRepoUrl, validateRepoFolder,
  linkProjectToRepo, unlinkProjectFromRepo,
  getRepoContext, repoLinkPanel,
} from "../src/repo-link.js";

test("initieert repo-link velden op elk project", () => {
  const data = { projects: [{ id: "p1", name: "Project Een" }] };
  ensureRepoLinks(data);
  const p = data.projects[0];
  assert.equal(p.repo, "");
  assert.equal(p.repoFolder, "");
  assert.equal(p.repoReadme, "");
  assert.equal(p.repoReadmeFetchedAt, "");
  assert.deepEqual(p.repoCommits, []);
  assert.deepEqual(p.repoPrs, []);
  assert.equal(p.repoError, "");
});

test("parseRepoUrl: geldige github urls", () => {
  assert.deepEqual(parseRepoUrl("https://github.com/eigenaar/repo"), { owner: "eigenaar", repo: "repo" });
  assert.deepEqual(parseRepoUrl("https://github.com/JanDeVries/mijn-app/"), { owner: "JanDeVries", repo: "mijn-app" });
  assert.equal(parseRepoUrl("https://gitlab.com/eigenaar/repo"), null);
  assert.equal(parseRepoUrl("https://github.com/"), null);
  assert.equal(parseRepoUrl(""), null);
});

test("validateRepoUrl: alleen geldige github repo urls", () => {
  assert.equal(validateRepoUrl("https://github.com/eigenaar/repo"), null);
  assert.equal(validateRepoUrl("https://github.com/a/b"), null);
  assert.match(validateRepoUrl("https://gitlab.com/eigenaar/repo"), /GitHub-repo-url/);
  assert.match(validateRepoUrl("not a url"), /GitHub-repo-url/);
});

test("validateRepoFolder: veilige mappaden", () => {
  assert.equal(validateRepoFolder("apps/x"), null);
  assert.equal(validateRepoFolder(""), null);
  assert.match(validateRepoFolder("/etc/passwd"), /Ongeldige map/);
  assert.match(validateRepoFolder("../secret"), /Ongeldige map/);
  assert.match(validateRepoFolder("map/./sub"), /Ongeldige map/);
  assert.match(validateRepoFolder("map//dubbel"), /Ongeldige map/);
});

test("linkProjectToRepo en unlinkProjectFromRepo", async () => {
  const data = { projects: [{ id: "p1", name: "Project Een", repo: "", repoFolder: "", repoReadme: "", repoCommits: [], repoPrs: [], repoError: "" }] };
  const mockInvoke = async (cmd) => {
    if (cmd === "repo_github_readme") return "# Mijn App\nDeze app doet dingen.";
    if (cmd === "repo_github_commits") return [{ sha: "abc123", message: "Initieel", date: "2026-12-20T10:00:00Z", author: "tester" }];
    if (cmd === "repo_github_prs") return [{ number: 1, title: "Verbetering", url: "https://github.com/eigenaar/repo/pull/1", state: "open" }];
    return "";
  };
  const p = await linkProjectToRepo(data, "p1", "https://github.com/eigenaar/repo", "apps/x", mockInvoke);
  assert.equal(p.repo, "eigenaar/repo");
  assert.equal(p.repoFolder, "apps/x");
  assert.match(p.repoReadme, /Mijn App/);
  assert.equal(p.repoCommits.length, 1);
  assert.equal(p.repoPrs.length, 1);
  assert.equal(p.repoError, "");

  // ongeldige url
  try {
    await linkProjectToRepo(data, "p1", "https://gitlab.com/eigenaar/repo", "apps/x", mockInvoke);
    assert.fail("moest fout geven");
  } catch (e) {
    assert.match(String(e), /GitHub-repo-url/);
  }

  // ongeldige folder
  try {
    await linkProjectToRepo(data, "p1", "https://github.com/eigenaar/repo", "../secret", mockInvoke);
    assert.fail("moest fout geven");
  } catch (e) {
    assert.match(String(e), /Ongeldige map/);
  }

  // ontkoppelen
  const ok = unlinkProjectFromRepo(data, "p1");
  assert.equal(ok, true);
  assert.equal(data.projects[0].repo, "");
  assert.equal(data.projects[0].repoReadme, "");
});

test("getRepoContext: gelezen readme met commits en pr's", () => {
  const data = {
    projects: [{
      id: "p1",
      repo: "eigenaar/repo",
      repoFolder: "apps/x",
      repoReadme: "# Hallo\nDit is de readme.",
      repoCommits: [{ sha: "a1", message: "Eerste commit", date: "2026-12-20T10:00:00Z", author: "jan" }],
      repoPrs: [{ number: 5, title: "Fix", url: "https://github.com/eigenaar/repo/pull/5", state: "open" }],
    }],
  };
  const ctx = getRepoContext(data, "p1");
  assert.ok(ctx.includes("## GitHub-context: eigenaar/repo / apps/x"));
  assert.ok(ctx.includes("# Hallo"));
  assert.ok(ctx.includes("Eerste commit"));
  assert.ok(ctx.includes("#5"));
  assert.ok(ctx.includes("Fix"));
  assert.equal(getRepoContext(data, "niet-bestaand"), null);
  assert.equal(getRepoContext({ projects: [] }, "p1"), null);
});

test("repoLinkPanel render", () => {
  const data = { projects: [{ id: "p1", name: "P", repo: "", repoFolder: "", repoReadme: "", repoCommits: [], repoPrs: [], repoError: "", repoReadmeFetchedAt: "" }] };
  const html = repoLinkPanel(data, "p1", (s) => String(s));
  assert.ok(html.includes("GitHub-repo koppeling"));
  assert.ok(html.includes("Koppelen"));
});
