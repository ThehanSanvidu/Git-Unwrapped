// GET /api/wrap?u=<github-login>
// 1. Return the cached wrap from Netlify Database if it's fresh.
// 2. Otherwise fetch GitHub, compute stats, write AI copy (AI Gateway), save, return.
import { getDatabase } from "@netlify/database";
import { fetchGitHubYear, GitHubError } from "../../lib/github.js";
import { computeStats, fallbackCopy } from "../../lib/stats.js";
import { generateCopy } from "../../lib/ai.js";
import { sampleGitHubYear } from "../../lib/sample.js";

const YEAR = Number(process.env.WRAP_YEAR || new Date().getUTCFullYear());
const FRESH_HOURS = 12;                                          // re-fetch GitHub after this
const AI_DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT || 150); // protects free-plan credits
const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

const json = (body, status = 200, cache = false) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...(cache
        ? { "Cache-Control": "public, max-age=300",
            "Netlify-CDN-Cache-Control": "public, durable, s-maxage=3600, stale-while-revalidate=86400" }
        : { "Cache-Control": "no-store" }),
    },
  });

const shape = (row) => ({ stats: row.stats, copy: row.copy, views: row.views, cached: true });

export default async (req) => {
  const url = new URL(req.url);
  const login = (url.searchParams.get("u") || "").trim().replace(/^@/, "").toLowerCase();
  if (!LOGIN_RE.test(login)) return json({ error: "That doesn't look like a GitHub username." }, 400);

  // No GITHUB_TOKEN yet: return a clearly labelled SAMPLE wrap. It is not saved,
  // so it never reaches the cache or the leaderboard. Real data takes over once the token is set.
  if (!process.env.GITHUB_TOKEN) {
    const stats = computeStats(sampleGitHubYear(login, YEAR), YEAR);
    return json({ stats, copy: fallbackCopy(stats), views: 1, cached: false, sample: true });
  }

  const db = getDatabase();

  // 1. Cache hit?
  const [row] = await db.sql`SELECT * FROM wraps WHERE login = ${login} AND year = ${YEAR}`;
  const ageHours = row ? (Date.now() - new Date(row.updated_at).getTime()) / 36e5 : Infinity;
  if (row && ageHours < FRESH_HOURS) {
    await db.sql`UPDATE wraps SET views = views + 1 WHERE login = ${login} AND year = ${YEAR}`;
    return json(shape({ ...row, views: row.views + 1 }), 200, true);
  }

  // 2. Fresh data from GitHub
  let stats;
  try {
    stats = computeStats(await fetchGitHubYear(login, YEAR), YEAR);
  } catch (e) {
    if (row) return json(shape(row), 200);                    // serve stale rather than fail
    const status = e instanceof GitHubError ? e.status : 500;
    return json({ error: e.message || "Something went wrong" }, status);
  }

  // 3. AI copy: generate once per user per year, within a daily budget
  let copy = row?.copy;
  let aiGeneratedAt = row?.ai_generated_at || null;
  if (!copy || copy.source !== "ai") {
    const [{ n }] = await db.sql`
      SELECT count(*)::int AS n FROM wraps WHERE ai_generated_at > now() - interval '1 day'`;
    if (n < AI_DAILY_LIMIT) {
      try {
        copy = await generateCopy(stats);
        aiGeneratedAt = new Date().toISOString();
      } catch (e) {
        console.error("AI copy failed, using template:", e.message);
      }
    }
    if (!copy) copy = fallbackCopy(stats);
  }

  // 4. Upsert: this row is both the cache and the leaderboard entry
  const [saved] = await db.sql`
    INSERT INTO wraps (login, year, name, avatar_url, total_contributions, longest_streak,
                       top_language, personality, stats, copy, ai_generated_at)
    VALUES (${login}, ${YEAR}, ${stats.name}, ${stats.avatarUrl}, ${stats.total},
            ${stats.longestStreak.days}, ${stats.topLanguages[0]?.name || null},
            ${stats.personality.title}, ${JSON.stringify(stats)}::jsonb,
            ${JSON.stringify(copy)}::jsonb, ${aiGeneratedAt})
    ON CONFLICT (login, year) DO UPDATE SET
      name = EXCLUDED.name, avatar_url = EXCLUDED.avatar_url,
      total_contributions = EXCLUDED.total_contributions,
      longest_streak = EXCLUDED.longest_streak, top_language = EXCLUDED.top_language,
      personality = EXCLUDED.personality, stats = EXCLUDED.stats, copy = EXCLUDED.copy,
      ai_generated_at = EXCLUDED.ai_generated_at,
      views = wraps.views + 1, updated_at = now()
    RETURNING views`;

  return json({ stats, copy, views: saved.views, cached: false }, 200, true);
};

export const config = {
  path: "/api/wrap",
  // Stops one visitor from burning your credits. Remove this block if a deploy rejects it.
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
