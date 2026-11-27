# CLAUDE.md — Lumen

Read this first in every new session.

## What this is

**Lumen** ("Lights. Camera. Your take."; called ReelRate until 2026-11-27, so the package is still `reelrate` and cookies/tokens use `rr`): a movie catalogue and review app inspired by IMDb movie pages. The NestJS REST API lives at the repo root; the Next.js web app lives in `web/` (a pnpm workspace package). Palm's portfolio project for AI Engineer / Senior Dev job applications, so code quality, naming and commit history matter.

- **Status:** V1 and V2 done ([tasks/web-plan.md](tasks/web-plan.md), [tasks/web-todo.md](tasks/web-todo.md), all 28 tasks). API: unit 154 + e2e 328. Web: 178 unit/component tests + Playwright main flow with axe (desktop + mobile). Decisions made while Palm was away: [tasks/autopilot-log.md](tasks/autopilot-log.md). Figma: [Lumen Design System](https://www.figma.com/design/fnBLu7mw050suDWUI1YiJo). Next ideas: deploy, CI, Docker (Phase 4 in the roadmap).
- **Remote:** https://github.com/zen2547/Project (may be renamed `reelrate`), branch `main`.

## Read in this order

1. [tasks/v2-roadmap.md](tasks/v2-roadmap.md): where we are and what's next
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): request flow, modules, data model, decisions, endpoint index
3. [CAPABILITY-MAP.md](CAPABILITY-MAP.md): stack, conventions, boundaries (Always / Ask first / Never)
4. `SPEC-<module>.md`: exact endpoints, rules and success criteria per module
5. [GLOSSARY.md](GLOSSARY.md): use these words in code and docs (Member, Review, Score, Comment, Community Rating, Credit, Watchlist, Watched…)
6. [docs/adr/](docs/adr/): why the hard-to-reverse choices were made

## How Palm and Claude work together

- **Palm runs the tests.** Claude writes the code and the tests, then hands over the exact commands (and Postman checks) and waits for the results. Don't run `pnpm test`, `pnpm test:e2e`, `pnpm lint`, `pnpm build` or the seed, and don't apply migrations, unless Palm asks for it in that session.
- **Gated workflow:** spec / plan → Palm approves → build → Palm reports passing → tick `tasks/*.md` → commit. Push only when Palm says so.
- **Commit only what passed.** Stage by path; never commit `.env`.
- **Replies:** short and clear, Thai/English mixed is fine, and say briefly *why* after the code (Palm is still learning).
- **Ask first** before: schema changes not in a spec, any new dependency, changing the auth approach, anything in a spec's Out of Scope.

## Commands

```bash
pnpm start:dev                  # http://localhost:3000
pnpm build                      # also the only full type check (Vitest doesn't type-check)
pnpm lint                       # oxlint --type-aware
pnpm test                       # unit: src/**/*.spec.ts
pnpm test:e2e                   # e2e against imdb_test (all files)
pnpm exec vitest run --config vitest.config.e2e.ts test/<file>   # one e2e file (`test:e2e -- <file>` runs them all)
pnpm prisma migrate dev         # apply pending migrations to imdb_dev (Palm runs this)
pnpm prisma db seed             # Admin + 12 Movies + 3 Members + 20 Reviews (replaces the catalogue)
pnpm import:tmdb [--limit N]    # TMDB Top Rated into imdb_dev (needs TMDB_ACCESS_TOKEN; run after the seed)
pnpm openapi:export             # writes openapi.json (no DB needed); commit it after any route change
pnpm --filter web api:types     # regenerate web/src/lib/api/schema.d.ts from openapi.json
pnpm prisma generate            # regenerate src/prisma/generated after a schema change

# web app (web/, Next.js 16 + Cache Components). Needs the API running for real data.
pnpm --filter web dev           # http://localhost:3001
pnpm --filter web build         # type check + production build
pnpm --filter web lint          # oxlint
pnpm --filter web test          # Vitest + Testing Library (src/**/*.test.tsx)
pnpm --filter web test:e2e      # Playwright main flow (T28)
```

Web gotchas: Next 16 has breaking changes. Read `web/node_modules/next/dist/docs/` before using an API (see `web/AGENTS.md`). With Cache Components on, `cookies()` only works behind `<Suspense>`; public data uses `'use cache'` + `cacheLife` + `cacheTag`; `middleware.ts` is now `proxy.ts`.

## Gotchas

- **ESM + NestJS 12:** relative imports end in `.js`; no `__dirname` (use `import.meta.dirname`); mocks are `vi.fn()`. Nest docs index: https://docs.nestjs.com/llms.txt
- **Validation is Zod**, through the global `StandardSchemaValidationPipe`: `@Body({ schema })`, `@Param('id', { schema: idParamSchema })`, `@Query({ schema })`. Bodies use `z.strictObject`.
- **Creating a migration without touching the DB:** `prisma migrate dev --create-only` APPLIES any earlier pending migrations first. Instead, copy `prisma/schema.prisma` to a snapshot, edit the schema, then run
  `pnpm exec prisma migrate diff --from-schema <snapshot> --to-schema prisma/schema.prisma --script -o prisma/migrations/<UTC yyyymmddHHMMSS>_<name>/migration.sql`
  followed by `pnpm exec prisma generate`.
- **Prisma `satisfies` objects:** don't add `as const` to anything holding an `orderBy` array (readonly arrays don't fit Prisma's types).
- **Databases:** local PostgreSQL 18 on `localhost:5432`, `imdb_dev` and `imdb_test` (credentials in `.env`, see `.env.example`). E2E refuses any DB not named `*_test`.
- **Community Rating** (`Movie.ratingAvg` / `reviewCount`) is written only by the reviews module, inside a transaction that locks the Movie row. See ADR 0001.
- **Seed accounts:** the Admin comes from `ADMIN_*` in `.env`; the seed Members' password is in `prisma/seed-data/reviews.ts` (local only).
