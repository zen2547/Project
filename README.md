# Lumen

**Lights. Camera. Your take.**

A movie catalogue and review app, inspired by IMDb movie pages. Guests browse Movies, People and Reviews; Members sign up, keep a Watchlist and a Watched list, and post Reviews (a 1–10 Score plus an optional Comment). The Community Rating on each Movie comes from Lumen Members only. Catalogue data is imported from TMDB.

Two parts in one repo:

- **API** (repo root): NestJS 12 REST API, the source of truth
- **Web** ([`web/`](./web)): Next.js 16 app that talks to the API from its server only

## Highlights

- **Secure session design**: the browser never holds a token. Next.js keeps a 15-minute access JWT and a rotating 30-day refresh token in httpOnly cookies; reusing a stolen refresh token ends that sign-in ([ADR 0002](./docs/adr/0002-bff-session-with-rotating-refresh-tokens.md))
- **Typed end to end**: Zod validates every request; the API publishes an OpenAPI document whose response schemas are checked against the code at build time; the web app generates its types from it, so an API change breaks the web build, not the browser
- **Cache Components**: public pages are cached static shells (`"use cache"` + `cacheLife` + `cacheTag`); personal parts stream in behind `<Suspense>`; saving a Review refreshes the Community Rating at once (`updateTag`)
- **Correct under concurrency**: Community Rating recomputed under a row lock ([ADR 0001](./docs/adr/0001-denormalized-community-rating.md)); one Review per Member per Movie decided by a unique index
- **Tested at every level**: API unit + real-Postgres e2e; web unit/component tests (Vitest + Testing Library) and a Playwright main flow with axe accessibility checks
- **Spec-driven**: specs with success criteria per module and per page, a glossary, ADRs, and a design system in Figma

Docs: [ARCHITECTURE](./docs/ARCHITECTURE.md) · [API specs](./CAPABILITY-MAP.md) · [Web specs](./docs/web/CAPABILITY-MAP-web.md) · [UX flows and tokens](./docs/ux/) · [Glossary](./GLOSSARY.md) · [ADRs](./docs/adr/) · Swagger at `/docs` when the API runs

## Stack

API: NestJS 12 · Prisma 7 · PostgreSQL · Zod · Swagger · Vitest
Web: Next.js 16 (App Router, Cache Components) · React 19 · Tailwind 4 · shadcn/ui · openapi-fetch · Vitest · Playwright · pnpm workspaces

## Getting started

Needs Node 24, pnpm and a local PostgreSQL (tested on 18) on `localhost:5432`.

```bash
pnpm install
cp .env.example .env              # put your Postgres password in both URLs
cp web/.env.example web/.env.local

# one-time: create the databases
psql -U postgres -c "CREATE DATABASE imdb_dev"
psql -U postgres -c "CREATE DATABASE imdb_test"

pnpm prisma migrate dev           # apply migrations to imdb_dev
pnpm prisma db seed               # Admin + 12 Movies + 3 Members with 20 Reviews (re-run REPLACES the catalogue)
pnpm import:tmdb --existing       # optional: posters and Trailers for the 12 seed Movies (needs TMDB_ACCESS_TOKEN in .env)
pnpm import:tmdb --limit 100      # optional: 100 more real Movies from TMDB Top Rated
pnpm import:tmdb --list thai        # optional: Thai films (also: popular, now-playing; or --id 27205, --search "Inception")

pnpm start:dev                    # API → http://localhost:3000 (Swagger: /docs)
pnpm --filter web dev             # Web → http://localhost:3001
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm start:dev` | API with watch mode |
| `pnpm build` · `pnpm lint` · `pnpm test` | API build, oxlint (type-aware), unit tests |
| `pnpm test:e2e` | API e2e against `imdb_test` (refuses any DB not named `*_test`) |
| `pnpm prisma db seed` | Upsert the Admin from `.env`, replace the catalogue with 12 real Movies, add 3 Members (password in `prisma/seed-data/reviews.ts`) with 20 Reviews |
| `pnpm import:tmdb [--list top-rated\|popular\|now-playing\|thai] [--limit N]` | Import a TMDB list (default Top Rated, 100); also fills Thai title and synopsis, Genre Thai names and the Thai watch providers (Streaming Links); re-running updates instead of duplicating; never touches Reviews, My Services or Admin Streaming Links |
| `pnpm import:tmdb --id <n>` / `--search "<title>"` | Import one Movie by TMDB id, or the first TMDB search result for a title (prints what it imported; no match exits 1) |
| `pnpm import:tmdb --existing` | Re-import every Movie that already has a `tmdbId` (e.g. give the seed Movies posters); same rules, creates nothing new |
| `pnpm openapi:export` | Write `openapi.json` (no DB needed); commit it after any route change |
| `pnpm --filter web dev` | Web app on port 3001 |
| `pnpm --filter web build` · `lint` · `test` | Web build (type check), oxlint, unit/component tests |
| `pnpm --filter web api:types` | Regenerate the web's API types from `openapi.json` |
| `pnpm --filter web test:e2e` | Playwright main flow + axe on desktop and mobile; starts its own API (port 3100) on a fresh, seeded `imdb_web_test` and the web app (port 3101) |
