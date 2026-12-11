// AI copy via Netlify AI Gateway. No API key needed: Netlify injects
// OPENAI_API_KEY + OPENAI_BASE_URL into functions after your first production deploy.
import OpenAI from "openai";

const MODEL = process.env.AI_MODEL || "gpt-5-mini";

export async function generateCopy(stats) {
  const client = new OpenAI();
  const facts = {
    name: stats.name,
    year: stats.year,
    totalContributions: stats.total,
    commits: stats.commits,
    pullRequests: stats.pullRequests,
    reviews: stats.reviews,
    issues: stats.issues,
    activeDays: stats.activeDays,
    busiestMonth: stats.busiestMonth,
    busiestWeekday: stats.busiestWeekday,
    weekendSharePercent: stats.weekendShare,
    bestDay: stats.bestDay,
    longestStreakDays: stats.longestStreak.days,
    topLanguages: stats.topLanguages.map((l) => `${l.name} ${l.pct}%`),
    topRepo: stats.topRepo?.name,
    newReposThisYear: stats.newRepos,
    personality: stats.personality.title,
  };

  const res = await client.responses.create({
    model: MODEL,
    reasoning: { effort: "minimal" },
    max_output_tokens: 600,
    input: [
      {
        role: "system",
        content:
          "You write copy for 'Git Unwrapped', a Spotify-Wrapped-style recap of a developer's GitHub year. " +
          "Be specific: reference the actual numbers, months, languages and repo. Witty, warm, never mean about " +
          "appearance, identity or anything personal; only roast coding habits. No hashtags. " +
          'Reply with ONLY a JSON object: {"headline": string (max 12 words), "roast": string (2-3 sentences), ' +
          '"toast": string (2-3 sentences, heartfelt), "prediction": string (1 funny sentence about next year)}',
      },
      { role: "user", content: JSON.stringify(facts) },
    ],
  });

  const text = res.output_text || "";
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  for (const k of ["headline", "roast", "toast", "prediction"]) {
    if (typeof json[k] !== "string" || !json[k].trim()) throw new Error(`AI reply missing ${k}`);
    json[k] = json[k].trim().slice(0, 500);
  }
  return { source: "ai", model: res.model || MODEL, ...json };
}
