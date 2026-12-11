import assert from "node:assert/strict";
import { computeStats, fallbackCopy } from "../lib/stats.js";

// Build a fake 2026 calendar: active every day Mar 1 - Apr 14 (45-day streak), heavy in March.
const days = [];
for (let d = new Date("2025-12-28T00:00:00Z"); d <= new Date("2026-12-11T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  let c = 0;
  if (iso >= "2026-03-01" && iso <= "2026-04-14") c = iso.startsWith("2026-03") ? 10 : 2;
  if (iso === "2026-03-15") c = 40;
  if (iso >= "2026-12-08") c = 1; // current streak of 4 (Dec 8-11)
  days.push({ date: iso, contributionCount: c, weekday: d.getUTCDay() });
}
const weeks = [];
for (let i = 0; i < days.length; i += 7) weeks.push({ contributionDays: days.slice(i, i + 7) });
const yearDays = days.filter((d) => d.date.startsWith("2026"));
const total = yearDays.reduce((s, d) => s + d.contributionCount, 0);

const user = {
  login: "octo", name: "Octo Cat", avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4", followers: { totalCount: 5 },
  contributionsCollection: {
    totalCommitContributions: 300, totalPullRequestContributions: 20, totalIssueContributions: 4,
    totalPullRequestReviewContributions: 9, totalRepositoriesWithContributedCommits: 3, restrictedContributionsCount: 0,
    contributionCalendar: { totalContributions: total, weeks },
    commitContributionsByRepository: [
      { repository: { nameWithOwner: "octo/small", stargazerCount: 1, primaryLanguage: { name: "Go", color: "#00ADD8" } }, contributions: { totalCount: 30 } },
      { repository: { nameWithOwner: "octo/big", stargazerCount: 99, primaryLanguage: { name: "TypeScript", color: "#3178c6" } }, contributions: { totalCount: 250 } },
    ],
  },
  repositories: { nodes: [
    { name: "big", pushedAt: "2026-04-01T00:00:00Z", createdAt: "2026-02-01T00:00:00Z", stargazerCount: 99, primaryLanguage: { name: "TypeScript", color: "#3178c6" } },
    { name: "old", pushedAt: "2024-01-01T00:00:00Z", createdAt: "2023-01-01T00:00:00Z", stargazerCount: 0, primaryLanguage: { name: "Ruby", color: "#701516" } },
  ] },
};

const s = computeStats(user, 2026);
assert.equal(s.total, total);
assert.equal(s.busiestMonth.name, "March");
assert.equal(s.longestStreak.days, 45);
assert.equal(s.longestStreak.endedOn, "2026-04-14");
assert.equal(s.currentStreak, 4);
assert.deepEqual(s.bestDay, { date: "2026-03-15", count: 40 });
assert.equal(s.activeDays, 49);
assert.equal(s.topLanguages[0].name, "TypeScript");
assert.ok(!s.topLanguages.find((l) => l.name === "Ruby"), "repos not pushed this year are ignored");
assert.equal(s.topRepo.name, "octo/big");
assert.equal(s.newRepos, 1);
assert.equal(s.byMonth.reduce((a, b) => a + b, 0), total);
assert.equal(s.personality.title, "The Sprinter"); // March > 30% of total
const f = fallbackCopy(s);
for (const k of ["headline", "roast", "toast", "prediction"]) assert.ok(f[k].length > 10);

// Empty year -> Ghost, no crashes
const empty = structuredClone(user);
empty.contributionsCollection.contributionCalendar = { totalContributions: 0, weeks: [{ contributionDays: [{ date: "2026-01-01", contributionCount: 0, weekday: 4 }] }] };
empty.contributionsCollection.commitContributionsByRepository = [];
empty.repositories.nodes = [];
const e = computeStats(empty, 2026);
assert.equal(e.personality.title, "The Ghost");
assert.equal(e.topRepo, null);
fallbackCopy(e);
console.log("All stats tests passed ✓", { total: s.total, streak: s.longestStreak.days, personality: s.personality.title });
