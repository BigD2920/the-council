// Koppelt Council-projecten aan hun (privé) GitHub-repo + map (bijv. eigenaar/repo + apps/x).
// De koppeling wordt alleen lokaal of in de privé-datarepo bewaard. Geen privé-repo data
// wordt naar deze publieke repo gekopieerd. Leest via de bestaande GitHub-aanmelding.
import { invoke } from "@tauri-apps/api/core";

const MAX_README_CHARS = 8000;
const GITHUB_REPO = /^https:\/\/github\.com\/([^\/]+)\/([^\/]+?)\/?$/;

export function ensureRepoLinks(data) {
  data.projects ??= [];
  for (const p of data.projects) {
    if (typeof p.repo !== "string") p.repo = "";
    if (typeof p.repoFolder !== "string") p.repoFolder = "";
    if (typeof p.repoReadme !== "string") p.repoReadme = "";
    if (typeof p.repoReadmeFetchedAt !== "string") p.repoReadmeFetchedAt = "";
    if (typeof p.repoCommits !== "object" || !Array.isArray(p.repoCommits)) p.repoCommits = [];
    if (typeof p.repoPrs !== "object" || !Array.isArray(p.repoPrs)) p.repoPrs = [];
    if (typeof p.repoError !== "string") p.repoError = "";
  }
  return data.projects;
}

export function parseRepoUrl(url) {
  const m = String(url || "").trim().match(GITHUB_REPO);
  if (!m) return null;
  return { owner: m[1], repo: m[2] };
}

export function validateRepoUrl(url) {
  const p = parseRepoUrl(url);
  if (!p) return "Gebruik een GitHub-repo-url, bv. https://github.com/eigenaar/repo";
  if (p.owner.length > 100 || p.repo.length > 100) return "Repo-naam is te lang.";
  return null;
}

export function validateRepoFolder(folder) {
  const f = String(folder || "").trim();
  if (!f) return null;
  if (f.startsWith("/") || f.includes("\\") || f.split("/").some(part => part === ".." || part === "." || part === "")) {
    return "Ongeldige map (geen absolute paden, geen .., geen lege delen).";
  }
  return null;
}

export async function fetchRepoData(owner, repo, path, invokeFn = invoke) {
  const [readme, commits, prs] = await Promise.allSettled([
    invokeFn("repo_github_readme", { owner, repo, path }),
    invokeFn("repo_github_commits", { owner, repo, path }),
    invokeFn("repo_github_prs", { owner, repo }),
  ]);
  const readmeText = readme.status === "fulfilled" ? String(readme.value || "") : "";
  const commitList = commits.status === "fulfilled" && Array.isArray(commits.value) ? commits.value : [];
  const prList = prs.status === "fulfilled" && Array.isArray(prs.value) ? prs.value : [];
  return { readme: readmeText.slice(0, MAX_README_CHARS), commits: commitList, prs: prList };
}

export async function linkProjectToRepo(data, projectId, repoUrl, repoFolder, invokeFn = invoke) {
  const p = data.projects?.find(x => x.id === projectId);
  if (!p) throw new Error("Project niet gevonden.");
  const err = validateRepoUrl(repoUrl);
  if (err) throw new Error(err);
  const folderErr = validateRepoFolder(repoFolder);
  if (folderErr) throw new Error(folderErr);
  const parsed = parseRepoUrl(repoUrl);
  const now = new Date().toISOString();
  p.repo = `${parsed.owner}/${parsed.repo}`;
  p.repoFolder = String(repoFolder || "").trim();
  p.repoError = "";
  try {
    const data2 = await fetchRepoData(parsed.owner, parsed.repo, p.repoFolder, invokeFn);
    p.repoReadme = data2.readme;
    p.repoCommits = data2.commits;
    p.repoPrs = data2.prs;
    p.repoReadmeFetchedAt = now;
  } catch (e) {
    p.repoError = String(e?.message ?? e);
  }
  return p;
}

export function unlinkProjectFromRepo(data, projectId) {
  const p = data.projects?.find(x => x.id === projectId);
  if (!p) return false;
  p.repo = "";
  p.repoFolder = "";
  p.repoReadme = "";
  p.repoReadmeFetchedAt = "";
  p.repoCommits = [];
  p.repoPrs = [];
  p.repoError = "";
  return true;
}

/// Leest de README van een gekoppeld project als context voor de raad (max tekens).
export function getRepoContext(data, projectId) {
  const p = data.projects?.find(x => x.id === projectId);
  if (!p || !p.repo || !p.repoReadme) return null;
  const header = `## GitHub-context: ${p.repo}${p.repoFolder ? ` / ${p.repoFolder}` : ""}\n`;
  const commits = p.repoCommits?.length
    ? `\nLaatste commits:\n${p.repoCommits.map(c => `- ${c.date?.slice(0, 10)} ${c.author}: ${c.message.slice(0, 120)}`).join("\n")}`
    : "";
  const prs = p.repoPrs?.length
    ? `\nOpen PR's:\n${p.repoPrs.map(pr => `- #${pr.number} ${pr.title} (${pr.url})`).join("\n")}`
    : "";
  return `${header}${p.repoReadme}${commits}${prs}`.slice(0, MAX_README_CHARS);
}

export function repoLinkPanel(data, projectId, esc) {
  const p = data.projects?.find(x => x.id === projectId);
  if (!p) return "";
  const linked = Boolean(p.repo);
  return `<div class="panel">
    <div class="paneltitle"><h3>🔗 GitHub-repo koppeling</h3></div>
    <div class="conn-row">
      <label>Repo-url<input id="repo-url-${esc(projectId)}" maxlength="300" placeholder="https://github.com/eigenaar/repo" value="${esc(p.repo ? `https://github.com/${p.repo}` : "")}"></label>
      <label>Map<input id="repo-folder-${esc(projectId)}" maxlength="200" placeholder="apps/x" value="${esc(p.repoFolder)}"></label>
      <button class="primary" id="repo-link-${esc(projectId)}">${linked ? "Bijwerken" : "Koppelen"}</button>
      ${linked ? `<button class="reject" id="repo-unlink-${esc(projectId)}">Ontkoppelen</button>` : ""}
    </div>
    ${p.repoError ? `<div class="conn-result err"><p>${esc(p.repoError)}</p></div>` : ""}
    ${linked && p.repoReadmeFetchedAt ? `<small class="obs-muted">Laatst opgehaald: ${esc(new Date(p.repoReadmeFetchedAt).toLocaleString("nl-BE"))}</small>` : ""}
    ${linked ? `<details><summary>README (${p.repoReadme.length} tekens)</summary><pre class="sw-pre" style="max-height:300px;overflow:auto">${esc(p.repoReadme || "(geen README gevonden)")}</pre></details>` : ""}
    ${linked && p.repoCommits?.length ? `<details><summary>Laatste commits (${p.repoCommits.length})</summary><ul>${p.repoCommits.map(c => `<li>${esc(c.date?.slice(0,10))} ${esc(c.author)}: ${esc(c.message)}</li>`).join("")}</ul></details>` : ""}
    ${linked && p.repoPrs?.length ? `<details><summary>Open PR's (${p.repoPrs.length})</summary><ul>${p.repoPrs.map(pr => `<li><a href="${esc(pr.url)}" target="_blank" rel="noopener noreferrer">#${pr.number} ${esc(pr.title)}</a></li>`).join("")}</ul></details>` : ""}
  </div>`;
}

export function bindRepoLink({ data, projectId, invoke, save, addLog, rerender }) {
  const urlEl = document.querySelector(`#repo-url-${projectId}`);
  const folderEl = document.querySelector(`#repo-folder-${projectId}`);
  const linkBtn = document.querySelector(`#repo-link-${projectId}`);
  const unlinkBtn = document.querySelector(`#repo-unlink-${projectId}`);
  if (!linkBtn) return;
  linkBtn.onclick = async () => {
    linkBtn.disabled = true;
    try {
      await linkProjectToRepo(data, projectId, urlEl.value, folderEl.value);
      save(); rerender();
      addLog(`Project ${projectId} gekoppeld aan GitHub-repo ${data.projects.find(x => x.id === projectId)?.repo}`);
    } catch (e) {
      data.projects.find(x => x.id === projectId).repoError = String(e?.message ?? e);
      rerender();
    } finally {
      linkBtn.disabled = false;
    }
  };
  if (unlinkBtn) unlinkBtn.onclick = () => {
    unlinkProjectFromRepo(data, projectId);
    save(); rerender();
    addLog(`Project ${projectId} ontkoppeld van GitHub-repo`);
  };
}
