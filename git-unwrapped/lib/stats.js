// Pure stats logic: turns GitHub GraphQL data into "Wrapped" facts.
// No network calls here, so it's easy to test.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function computeStats(user, year) {
  const cc = user.contributionsCollection;
  const days = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Months + weekdays
  const byMonth = Array(12).fill(0);
  const byWeekday = Array(7).fill(0);
  let bestDay = { date: null, count: 0 };
  let activeDays = 0;
  for (const d of days) {
    const m = Number(d.date.slice(5, 7)) - 1;
    byMonth[m] += d.contributionCount;
    byWeekday[d.weekday] += d.contributionCount;
    if (d.contributionCount > 0) activeDays++;
    if (d.contributionCount > bestDay.count) bestDay = { date: d.date, count: d.contributionCount };
  }
  const total = cc.contributionCalendar.totalContributions;
  const busiestMonthIdx = byMonth.indexOf(Math.max(...byMonth));
  const busiestWeekdayIdx = byWeekday.indexOf(Math.max(...byWeekday));
  const weekendShare = total ? (byWeekday[0] + byWeekday[6]) / total : 0;

  // Streaks
  let longest = 0, run = 0, longestEnd = null;
  for (const d of days) {
    if (d.contributionCount > 0) {
      run++;
      if (run > longest) { longest = run; longestEnd = d.date; }
    } else run = 0;
  }
  // current streak (allow today to be empty)
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) current++;
    else if (i === days.length - 1) continue;
    else break;
  }

  // Languages (weighted by commits per repo, plus 1 per owned repo pushed this year)
  const langs = {};
  const add = (l, w) => { if (l) langs[l.name] = { name: l.name, color: l.color || "#888", score: (langs[l.name]?.score || 0) + w }; };
  for (const r of cc.commitContributionsByRepository || []) add(r.repository.primaryLanguage, r.contributions.totalCount);
  const repos = user.repositories?.nodes || [];
  const pushedThisYear = repos.filter((r) => r.pushedAt?.startsWith(String(year)));
  for (const r of pushedThisYear) add(r.primaryLanguage, 1);
  const langTotal = Object.values(langs).reduce((s, l) => s + l.score, 0) || 1;
  const topLanguages = Object.values(langs)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((l) => ({ name: l.name, color: l.color, pct: Math.round((l.score / langTotal) * 100) }));

  const topRepoNode = (cc.commitContributionsByRepository || [])
    .slice()
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)[0];
  const topRepo = topRepoNode
    ? { name: topRepoNode.repository.nameWithOwner, commits: topRepoNode.contributions.totalCount,
        stars: topRepoNode.repository.stargazerCount, language: topRepoNode.repository.primaryLanguage?.name || null }
    : null;
  const newRepos = repos.filter((r) => r.createdAt?.startsWith(String(year))).length;

  const stats = {
    year,
    login: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatarUrl,
    followers: user.followers?.totalCount || 0,
    total,
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    reviews: cc.totalPullRequestReviewContributions,
    privateContributions: cc.restrictedContributionsCount || 0,
    reposContributedTo: cc.totalRepositoriesWithContributedCommits,
    newRepos,
    activeDays,
    byMonth,
    byWeekday,
    busiestMonth: { name: MONTHS[busiestMonthIdx], count: byMonth[busiestMonthIdx] },
    busiestWeekday: WEEKDAYS[busiestWeekdayIdx],
    weekendShare: Math.round(weekendShare * 100),
    bestDay,
    longestStreak: { days: longest, endedOn: longestEnd },
    currentStreak: current,
    topLanguages,
    topRepo,
  };
  stats.personality = pickPersonality(stats);
  return stats;
}

// Rules-based archetype, so every wrap gets one even if AI is unavailable.
export function pickPersonality(s) {
  const monthMax = Math.max(...s.byMonth);
  const rules = [
    [s.total === 0, "The Ghost", "👻", "Your graph is a pristine winter field. Mysterious. Possibly working in private repos."],
    [s.longestStreak.days >= 60, "The Streak Machine", "🔥", "You treated the contribution graph like a daily vitamin."],
    [s.reviews > s.pullRequests * 1.5 && s.reviews >= 20, "The Gatekeeper", "🛡️", "Other people's code passes through you before it reaches main."],
    [s.weekendShare >= 35, "The Weekend Warrior", "⚔️", "Saturdays are for shipping. Rest is a myth."],
    [s.topLanguages.length >= 5 && s.topLanguages[4].pct >= 5, "The Polyglot", "🌍", "Five-plus languages. Your brain has a package manager."],
    [s.newRepos >= 15, "The Idea Factory", "💡", "So many new repos. So many README.md files that say 'TODO'."],
    [s.total > 0 && monthMax / s.total >= 0.3, "The Sprinter", "⚡", "One month of pure chaos, then calm. Classic hackathon energy."],
    [s.issues > s.pullRequests && s.issues >= 15, "The Bug Hunter", "🐛", "You find the problems. Fixing them is a team sport."],
    [s.activeDays >= 200, "The Metronome", "🎵", "Steady, relentless, on beat. Your graph is a green carpet."],
  ];
  const hit = rules.find(([cond]) => cond);
  const [, title, emoji, blurb] = hit || [null, "The Steady Shipper", "📦", "Not flashy. Just ships. The backbone of every team."];
  return { title, emoji, blurb };
}

// Template fallback used when the AI budget is exhausted or the call fails.
export function fallbackCopy(s) {
  const lang = s.topLanguages[0]?.name || "mystery code";
  return {
    source: "template",
    headline: `${s.total.toLocaleString("en-US")} contributions. ${s.personality.title}.`,
    roast: `${s.busiestMonth.name} was your peak, which means the other eleven months were... "planning". ${s.longestStreak.days}-day best streak? Your houseplants are more consistent. And ${lang}? Bold choice.`,
    toast: `${s.activeDays} active days, ${s.commits.toLocaleString("en-US")} commits, and a ${s.longestStreak.days}-day streak. You showed up, and in ${lang} no less. Here's to an even greener ${s.year + 1}.`,
    prediction: `In ${s.year + 1} you will finally clean up that one repo. (You won't.)`,
  };
}
