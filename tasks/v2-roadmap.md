# V2 Roadmap — ReelRate

Status 2026-11-26: **V1 API complete.** All 20 tasks in [todo.md](./todo.md) are done, every success criterion in the four specs is covered by tests (unit 78, e2e 223), and the work is pushed to GitHub (`c5cb5a9`).

This file is the plan for what comes next. Each phase follows the same gated workflow as V1: **spec / plan → Palm approves → build → Palm runs the tests → commit**.

## Phase 0 — Close V1 (small, do first)

- [ ] **Clean-clone check**: clone the repo into a new folder, follow the README (create DBs → `pnpm install` → `migrate dev` → `db seed` → `start:dev`), and fix anything that's missing. Ticks Checkpoint A and F in `plan.md` / `todo.md`.
- [ ] **Review with Palm** (Checkpoints B, D, F): walk through [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) together; note anything to change as a V2 item.
- [ ] Optional: rename the GitHub repo from `Project` to `reelrate` (Settings → Repository name; API and web live in one repo), then run `git remote set-url origin https://github.com/zen2547/reelrate.git`.
- [x] Update `CAPABILITY-MAP.md` → `Status: implemented (V1)`.

## Phase 1 — Plan the frontend together (next session starts here)

Run `/grill-with-docs` the same way the backend was designed. Output: web specs (capability map + one spec per area) plus a Figma design system. Questions to settle, roughly in order:

1. **Pages and routes**: Home / Browse, Movie page, Person page, Login + Register, My Watchlist, My Watched, My Reviews. Admin screens in V2, or keep using Swagger/Postman for admin work?
2. **Home page content**: "Top rated" (`sort=rating`), "Recently added" (`sort=newest`), Genre rows. Does any of it need a new API endpoint?
3. **User flows**: a Guest clicks "Add to Watchlist" → login → back to the same Movie with the action done? Writing a Review: inline on the Movie page or a modal?
4. **Auth in the browser**: JWT in an httpOnly cookie set by a Next.js route handler (recommended: JS can't read it, so XSS can't steal it) or in memory. Token expiry (1h): log out, or add refresh tokens to the API (V1 left them out of scope)?
5. **Images**: V1 has no posters (copyright). Placeholder art, or add an upload feature (an API change)?
6. **Design system in Figma**: colors, type scale, spacing, and components (MovieCard, RatingBadge, Score picker 1–10, Genre/Keyword Chip, Credit row, Pagination, Empty states). Use IMDb's *layout* as reference only; ReelRate gets its own look and name.
7. **Tech**: Next.js (App Router) + React + TypeScript in a `web/` folder of this repo (decided 2026-11-26; first planned as a separate repo); styling (Tailwind?); data fetching (Server Components for public pages, client calls for `/me/*`); API types generated from Swagger (Phase 2).
8. **Responsive targets**: mobile first? Which breakpoints?

**API changes found while planning** go into small delta specs here (`SPEC-<change>.md`), not into the shipped V1 specs.

## Phase 2 — Swagger / OpenAPI (delta spec `SPEC-swagger.md`)

- First check whether `@nestjs/swagger` in Nest 12 can read the Zod / Standard Schema `schema` on `@Body()` / `@Query()` / `@Param()` (https://docs.nestjs.com/openapi/introduction.md). If not, we need a Zod → OpenAPI converter: a **new dependency, so ask Palm first**.
- `/docs` with Bearer auth ("Authorize" button), every endpoint, request/response examples.
- Export `openapi.json` so the frontend can generate TypeScript types (e.g. `openapi-typescript`).
- Success: every route in the [endpoint index](../docs/ARCHITECTURE.md#7-endpoint-index) appears with its access level; an e2e test checks `/docs-json` lists them all.

## Phase 3 — Build the web app (`web/`)

Vertical slices, one page at a time, each with its own tests (component tests and Playwright for the main flows):

1. Layout + Browse page (`GET /movies`, filters, pagination)
2. Movie page (`GET /movies/:id`, plus `GET /me/movies/:id` when signed in)
3. Login / Register + session handling
4. Watchlist / Watched buttons and the two list pages
5. Review form (Score + Comment), the Review list, My Reviews
6. Person page (filmography)
7. (if chosen) Admin screens

The API needs **CORS** enabled for the web origin. That is a small API task, done when Phase 3 starts.

## Phase 4 — Infrastructure (later)

- `docker-compose.yml`: Postgres for dev + test, so a clean clone needs no local Postgres
- GitHub Actions CI: lint, build, unit and e2e (Postgres service container) on every push
- Deploy the API and the web app; production env and secrets
- Login rate limiting (`@nestjs/throttler`), deferred from V1

## Backlog (not planned yet)

From the CAPABILITY-MAP's deferred list: TMDB import, poster/photo uploads, popularity, critic reviews, per-country streaming, soft delete, promoting Members to Admin through the API, refresh tokens, likes on Reviews, spoiler flags.
