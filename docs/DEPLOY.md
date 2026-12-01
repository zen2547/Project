# Deploying Lumen for free (home use)

Three free plans, all in Singapore so pages feel quick from Thailand:

| Part | Host | Free plan, in short |
|---|---|---|
| Web (Next.js, `web/`) | **Vercel** Hobby | Non-commercial use; bandwidth and request quotas far above a family's use |
| API (NestJS, repo root) | **Render** Free web service | 750 instance hours a month (enough for one service all month); **sleeps after 15 idle minutes**, the next visit waits ~30–60 s |
| Database (PostgreSQL) | **Neon** Free | One project, ~0.5 GB storage (thousands of Movies); pauses when idle and wakes in a few seconds |

Plans change; check each pricing page before relying on a number here.

**Staying at $0:** none of the three needs a payment card for these plans. Without a card on file, hitting a free limit pauses that part (the site slows or stops until the next month) instead of billing you. Never add a card or pick a paid plan, and skip any "upgrade" or "add payment method" prompt.

## Images

The web app loads TMDB pictures straight from TMDB's CDN at a fitting width (`web/src/lib/image-loader.ts`), so they never count against Vercel's small image-optimisation quota. YouTube trailer covers go through our own route `web/src/app/api/trailer-cover/[id]/[name]/route.ts`, so the browser still never calls YouTube before play.

## 0. Before you start

- The repo has to be on GitHub (Render and Vercel deploy from it).
- Have your `TMDB_ACCESS_TOKEN` and the `ADMIN_*` values you want in production at hand.

## 1. Database: Neon

1. Create a project at neon.tech, region **AWS Asia Pacific (Singapore)**, Postgres 17 or newer.
2. Copy the **direct** connection string (not the pooled `-pooler` one; Prisma migrations need a direct connection). It ends in `?sslmode=require`.
3. From your machine, fill it once (PowerShell; replace the URL):

   ```powershell
   $env:DATABASE_URL = "postgresql://USER:PASSWORD@HOST.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
   pnpm exec prisma migrate deploy
   pnpm seed:admin
   pnpm import:tmdb --list popular --limit 300
   pnpm import:tmdb --list thai --limit 100
   Remove-Item Env:DATABASE_URL
   ```

   `seed:admin` creates only the Admin from your `.env` `ADMIN_*` values (no demo Members or Reviews). The two imports take a while.

## 2. API: Render

1. render.com → **New → Blueprint** → pick the repo. Render reads `render.yaml` and proposes the `lumen-api` service.
2. Fill the secret values it asks for:
   - `DATABASE_URL`: the Neon direct string from step 1.
   - `TMDB_ACCESS_TOKEN`: your token (enables "Add to Lumen" while searching; leave empty to turn it off).
   - `JWT_SECRET` is generated for you.
3. Deploy. Every start runs `prisma migrate deploy` first, so new migrations apply on the next deploy without touching data.
4. Note the service URL, e.g. `https://lumen-api.onrender.com`, and open `/docs` there to check it answers.

## 3. Web: Vercel

1. vercel.com → **Add New → Project** → import the repo.
2. **Root Directory:** `web`. Framework: Next.js (detected). Vercel picks up the pnpm workspace from the repo root.
3. **Environment variables:**
   - `API_URL` = the Render URL from step 2 (no trailing slash)
   - `COOKIE_SECURE` = `true` (Vercel serves https)
   - `ENABLE_EXPERIMENTAL_COREPACK` = `1` (so Vercel installs with the pnpm pinned in `packageManager`, 12.8.1; its default pnpm can't read this lockfile)
4. **Settings → Functions → Region:** Singapore (`sin1`), next to the API and the database.
5. Deploy and open the `*.vercel.app` URL.

## 4. After it is live

- **Sign-ups are open:** anyone with the link can create an account. For a family-only site, keep the link private, or ask for an invite-code feature.
- **Cold starts:** the first visit after the API has slept shows a short wait (or "Can't reach Lumen", then works on retry). A free uptime monitor (for example UptimeRobot) calling `https://<api>/genres` every 10 minutes keeps it awake and still fits Render's 750 free hours for one service.
- **Updating:** push to `main`; Render and Vercel redeploy on their own. Refresh streaming data now and then with `pnpm import:tmdb --existing` against the Neon URL (step 1 pattern).
- **Secrets** live only in the Render and Vercel dashboards and your local `.env`; never commit them.
