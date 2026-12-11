# 🎁 Git Unwrapped

Paste a GitHub username and get a Spotify-Wrapped-style story of your coding year. It shows your busiest month, longest streak, languages, main-character repo, developer personality, an AI roast or toast, a downloadable share card and a public leaderboard.

Built for **Netlify Unwrapped, Week 2: "Year in review"** (deadline **Mon Dec 14, 11:59pm PT**).

| Netlify primitive | What it does in the app |
|---|---|
| **AI Gateway** | Writes a custom headline, roast, toast and prediction from each person's real stats. No API keys are needed. |
| **Netlify Database** | Postgres caches every wrap, which keeps it fast and cheap. It also powers the leaderboard, community stats, personality counts and view counts, and enforces a daily AI budget. |

---

## Free plan: read this first ⚠️

The free plan gives you **300 credits/month**. If you run out, Netlify **pauses your site**, and the contest requires it to stay live. Costs:

- **Every production deploy costs 15 credits.** Do your testing locally (free) and in deploy previews (free). Deploy to production only about 5 times in total.
- **AI costs 180 credits per $1.** One wrap costs about 0.2 credits with `gpt-5-mini`. AI copy is generated only once per user, and the app stops calling AI after `AI_DAILY_LIMIT` new wraps a day (default 150). After that it falls back to template copy, so the app never breaks.
- **Database** is billed for compute while it's awake, and the free plan allows 48 compute units a month. The CDN cache headers in the functions keep repeat views from hitting it.

Watch **Usage & billing** in the Netlify dashboard every day until Dec 18.

---

## Setup (about 20 minutes)

### 1. Tools
```bash
# Node 20+ required
npm install -g netlify-cli@latest
netlify login
```

### 2. GitHub token (free, read-only)
1. Go to github.com → Settings → Developer settings → **Fine-grained personal access tokens** → Generate new token.
2. Under Repository access, choose **Public repositories (read-only)**. Leave every permission unset.
3. Copy the token.

The app only reads public profile data. Without a token, GitHub's API allows just 60 requests per hour, which isn't enough.

### 3. Create the site
```bash
cd git-unwrapped
npm install
netlify init                       # "Create & configure a new project"
netlify env:set GITHUB_TOKEN ghp_yourtokenhere
```
Then rename the site to something memorable under **Project configuration → Change project name**, for example `git-unwrapped.netlify.app`.

### 4. First production deploy (required)
AI Gateway **only activates after one production deploy**. This deploy also creates the database and runs the migration in `netlify/database/migrations/`.
```bash
netlify deploy --prod
```

### 5. Develop locally (free)
```bash
netlify dev        # http://localhost:8888, starts a local Postgres + AI Gateway access
npm test           # stats logic tests
```
Open `http://localhost:8888/u/torvalds` to see a full story.

### 6. Ship
Test changes with a free draft deploy (`netlify deploy`, without `--prod`). When you're happy, run `netlify deploy --prod`.
> If you connect a Git repo instead, **every push to `main` is a 15-credit production deploy.** Work on a branch and merge rarely.

---

## Optional environment variables
| Variable | Default | Purpose |
|---|---|---|
| `GITHUB_TOKEN` | — (required) | GitHub GraphQL API |
| `AI_MODEL` | `gpt-5-mini` | Any model AI Gateway serves. Prefixes decide the SDK: this code uses the OpenAI SDK. |
| `AI_DAILY_LIMIT` | `150` | Maximum new AI generations per 24 hours |
| `WRAP_YEAR` | current year | Year to wrap |

---

## How it works
```
browser ──/api/wrap?u=login──► netlify/functions/wrap.js
                                 │ 1. cached row in Netlify Database (< 12h)? → return it
                                 │ 2. GitHub GraphQL → lib/stats.js (streaks, months, languages, personality)
                                 │ 3. AI Gateway → lib/ai.js (roast/toast JSON), once per user, within daily budget
                                 │ 4. upsert row (cache + leaderboard)
browser ──/api/leaderboard──► netlify/functions/leaderboard.js (top, streaks, recent, personalities, totals)
```
The frontend is plain HTML/CSS/JS in `public/`, with no build step. Share links look like `/u/<login>`. The card PNG is drawn client-side on a canvas.

---

## 3-day plan
- **Fri Dec 11:** setup steps 1–4. Get `/u/yourname` working on the live URL.
- **Sat Dec 12:** polish. Wrap 10–15 well-known devs so the leaderboard isn't empty when judges arrive. Test on your phone. Tune the personalities in `lib/stats.js`.
- **Sun Dec 13:** stretch goals (below), then post your own card with #NetlifyUnwrapped.
- **Mon Dec 14:** final `netlify deploy --prod` well **before** 11:59pm PT, then submit. **No production deploys after that until Dec 18.**

## Stretch ideas (pick 1–2)
- **Compare mode:** `/vs/alice/bob` shows two wraps side by side, with AI deciding who had the better year.
- **Team wrap:** enter a GitHub org and get an aggregate story for the whole team.
- **Dynamic OG image:** an edge function renders the card as a PNG, so shared links show a preview on X and Slack.
- **"Your 2027 resolution":** an AI slide based on your weakest stat.

## Submission form answers
- **App name:** Git Unwrapped
- **One-liner:** Spotify Wrapped for your GitHub year: streaks, stats, a developer personality, and an AI that roasts or toasts you.
- **Theme:** Year in review
- **Primitive:** AI Gateway (plus Netlify Database)
- **How it uses it:** AI Gateway writes a personalized roast, toast and prediction from each developer's real GitHub stats, with no API keys. Netlify Database caches every wrap and powers the live leaderboard, community stats and a daily AI budget.

## Troubleshooting
- **A deploy complains about `rateLimit`:** delete the `rateLimit` line in `netlify/functions/wrap.js`, then set a rate-limit rule in the UI instead.
- **No "copy by AI" on the summary slide:** the AI call failed or the daily budget was reached, so template copy was used. Check the function logs and confirm at least one production deploy exists.
- **Wraps say "SAMPLE DATA":** `GITHUB_TOKEN` is not set, so the app shows made-up sample stats (never saved or put on the leaderboard). Set it with `netlify env:set GITHUB_TOKEN ...` and redeploy to get real data.
- **To hide someone from the leaderboard:** in the Database page or `netlify database connect`, run `UPDATE wraps SET hidden = true WHERE login = 'name';`
