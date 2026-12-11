// SAMPLE DATA used only while GITHUB_TOKEN is not set.
// Produces a made-up year shaped exactly like the GitHub GraphQL response,
// seeded by the username so the same login always gets the same sample wrap.
// Once GITHUB_TOKEN is configured, real GitHub data is used instead.

const LANGS = [
  { name: "JavaScript", color: "#f1e05a" }, { name: "TypeScript", color: "#3178c6" },
  { name: "Python", color: "#3572A5" }, { name: "Go", color: "#00ADD8" },
  { name: "Rust", color: "#dea584" }, { name: "CSS", color: "#563d7c" },
];

function rng(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function sampleGitHubYear(login, year) {
  const r = rng(`${login}:${year}`);
  const now = new Date();
  const end = new Date(Date.UTC(year, 11, 31));
  const last = now < end ? now : end;

  const weeks = [];
  let week = [];
  let total = 0;
  for (let d = new Date(Date.UTC(year, 0, 1)); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
    const weekday = d.getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const active = r() < (weekend ? 0.35 : 0.75);
    const count = active ? 1 + Math.floor(r() * r() * 14) : 0;
    total += count;
    week.push({ date: d.toISOString().slice(0, 10), contributionCount: count, weekday });
    if (weekday === 6) { weeks.push({ contributionDays: week }); week = []; }
  }
  if (week.length) weeks.push({ contributionDays: week });

  const langs = [...LANGS].sort(() => r() - 0.5).slice(0, 4);
  const repoNames = ["dotfiles", "side-project", "api", "website", "cli-tool", "experiments"];
  const commits = Math.round(total * 0.7);
  const byRepo = repoNames.slice(0, 4).map((name, i) => ({
    repository: { nameWithOwner: `${login}/${name}`, stargazerCount: Math.floor(r() * 120), primaryLanguage: langs[i % langs.length] },
    contributions: { totalCount: Math.max(1, Math.round(commits * [0.45, 0.25, 0.18, 0.12][i])) },
  }));

  return {
    login,
    name: login,
    avatarUrl: `https://github.com/${encodeURIComponent(login)}.png`,
    followers: { totalCount: Math.floor(r() * 300) },
    contributionsCollection: {
      totalCommitContributions: commits,
      totalPullRequestContributions: Math.round(total * 0.12),
      totalIssueContributions: Math.round(total * 0.06),
      totalPullRequestReviewContributions: Math.round(total * 0.1),
      totalRepositoriesWithContributedCommits: byRepo.length,
      restrictedContributionsCount: 0,
      contributionCalendar: { totalContributions: total, weeks },
      commitContributionsByRepository: byRepo,
    },
    repositories: {
      nodes: repoNames.map((name, i) => ({
        name, pushedAt: `${year}-0${1 + (i % 9)}-15T12:00:00Z`, createdAt: `${year - 1}-06-01T00:00:00Z`,
        stargazerCount: Math.floor(r() * 50), primaryLanguage: langs[i % langs.length],
      })),
    },
  };
}
