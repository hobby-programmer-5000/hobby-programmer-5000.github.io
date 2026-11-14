// Writes data/repos.json from the GitHub REST API.
// Usage: node scripts/fetch-repos.mjs [username]
// Set GITHUB_TOKEN to raise the rate limit (the Pages workflow does this).

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const USER = process.argv[2] || "hobby-programmer-5000";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "data", "repos.json");

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "github-pages-landing",
  "X-GitHub-Api-Version": "2022-11-28",
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function api(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

const repos = [];
for (let page = 1; ; page++) {
  const batch = await api(`/users/${USER}/repos?type=owner&per_page=100&page=${page}`);
  repos.push(...batch);
  if (batch.length < 100) break;
}

// Only repositories made here: forks are left out, as are private and archived ones.
const visible = repos.filter((r) => !r.private && !r.archived && !r.fork);

const pick = (r) => ({
  name: r.name,
  url: r.html_url,
  description: r.description || "",
  homepage: r.homepage || "",
  language: r.language || "",
  stars: r.stargazers_count,
  forks: r.forks_count,
  topics: r.topics || [],
  pushed: r.pushed_at,
});

const data = {
  user: USER,
  generated: new Date().toISOString(),
  repos: visible.map(pick).sort((a, b) => b.pushed.localeCompare(a.pushed)),
};

await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(data, null, 2) + "\n");
console.log(`wrote ${data.repos.length} repos to ${out}`);
