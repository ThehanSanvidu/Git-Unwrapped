// GET /api/leaderboard — community stats, all from Netlify Database.
import { getDatabase } from "@netlify/database";

const YEAR = Number(process.env.WRAP_YEAR || new Date().getUTCFullYear());

export default async () => {
  const db = getDatabase();
  const [top, streaks, recent, personalities, languages, [totals]] = await Promise.all([
    db.sql`SELECT login, name, avatar_url, total_contributions, personality
           FROM wraps WHERE year = ${YEAR} AND NOT hidden
           ORDER BY total_contributions DESC LIMIT 10`,
    db.sql`SELECT login, name, avatar_url, longest_streak
           FROM wraps WHERE year = ${YEAR} AND NOT hidden
           ORDER BY longest_streak DESC LIMIT 5`,
    db.sql`SELECT login, avatar_url, personality
           FROM wraps WHERE year = ${YEAR} AND NOT hidden
           ORDER BY created_at DESC LIMIT 16`,
    db.sql`SELECT personality, count(*)::int AS n
           FROM wraps WHERE year = ${YEAR} GROUP BY personality ORDER BY n DESC`,
    db.sql`SELECT top_language AS language, count(*)::int AS n
           FROM wraps WHERE year = ${YEAR} AND top_language IS NOT NULL
           GROUP BY top_language ORDER BY n DESC LIMIT 8`,
    db.sql`SELECT count(*)::int AS wraps, coalesce(sum(total_contributions), 0)::bigint AS contributions,
                  coalesce(sum(views), 0)::bigint AS views
           FROM wraps WHERE year = ${YEAR}`,
  ]);

  return new Response(
    JSON.stringify({
      year: YEAR, top, streaks, recent, personalities, languages,
      totals: { wraps: totals.wraps, contributions: Number(totals.contributions), views: Number(totals.views) },
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=30",
        "Netlify-CDN-Cache-Control": "public, durable, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
};

export const config = { path: "/api/leaderboard" };
