# Implementation Plan: ReelRate Web (frontend + UX/UI)

Source: the Phase 1 planning decisions (2026-11-26), summarised below. They become specs in T1–T2. Task list: [web-todo.md](./web-todo.md). The V1 API plan stays in [plan.md](./plan.md) / [todo.md](./todo.md).

The web app lives in `web/` inside this repo (a pnpm workspace package), so this plan, the web specs in `docs/web/` and the API stay together.

## Overview

The web app (`web/`) is a Next.js site for the ReelRate API. A **Guest** browses Movies, People and Reviews. A **Member** signs in, keeps a Watchlist and Watched list, and writes Reviews. It runs on this machine only for now: no deploy, no Admin screens (Admin work stays in Postman / Swagger). Palm designs it in Figma first, and the code follows that design.

## Architecture Decisions

| Decision | Why |
|---|---|
| `web/` folder in this repo (a pnpm workspace package; the API stays at the root): Next.js App Router, TS, Tailwind, shadcn/ui, pnpm, oxlint, Node 24 | One clone, one commit can change API + web together, `openapi.json` is read by path. Same tooling as the API. shadcn copies its components into the repo, so we get accessible primitives that our theme can fully restyle |
| **BFF:** the browser only talks to Next; Next calls the API with the Bearer token | Tokens stay in httpOnly cookies, so JS (and XSS) can't read them. The API needs no CORS |
| Access JWT 15 min + refresh token 30 days with rotation, reuse detection by family, a 10 s grace window, and only a hash stored in the DB | Short damage window if a token leaks, no frequent re-sign-ins, and two tabs refreshing at the same moment don't sign the Member out (ADR 0002, written in T1) |
| Catalogue comes from a **TMDB Import** into our own DB (`tmdbId` unique on Movie and Person); TMDB's own scores are never imported | Our Community Rating stays ours, the TMDB key never reaches the browser, and re-running the Import updates instead of duplicating (ADR 0003, written in T1) |
| API types generated from `openapi.json` (Phase 2 Swagger) | One source of truth; if the API changes, the web build breaks |
| Public pages: Server Components with `revalidate: 60`. `/me/*`: never cached. Posting a Review calls `revalidatePath` | This is why V1 split `GET /me/movies/:id` from `GET /movies/:id` |
| Filters live in the URL (`/movies?q=&genreId=&sort=&page=`); routes use plain numeric ids | Back button and links work; slugs go to the backlog |
| Mobile-first, works on every screen; Figma frames at 390 and 1440; dark theme first, light too; amber/gold accent; WCAG AA | Its own look, using IMDb's layout as reference only |
| Words on screen follow GLOSSARY: **Sign in / Sign up / Sign out**, Review, Score, Comment, Community Rating, Watchlist, Watched | Same words in code, docs and UI |

**Routes:** `/`, `/movies`, `/movies/[id]`, `/people/[id]`, `/sign-in`, `/sign-up`, `/me/watchlist`, `/me/watched`, `/me/reviews`

**Flows:** when a Guest presses a Member action, send them to `/sign-in?returnTo=<page>` and bring them back to that page without doing the action for them. The Review form sits inside the Movie page (no modal).

## Dependency graph

```
Specs (T1–T2) ──┬── UX docs (T3–T4) ── Figma: wireframes → design system → hi-fi (T5–T7)
                │                                                  │
                └── API: refresh tokens (T8–T9) · Import (T10–T11)  │
                         · Swagger (T12)                           │
                                  │                                │
                    web scaffold + theme (T13) ◄───────────────────┘
                                  │
                    API client (T14) → app shell (T15)
                                  │
         Sign up/in/out (T16) → session refresh (T17) → Browse (T18–T19) → Movie page (T20)
                                  │
         Watchlist/Watched (T21–T22) · Reviews (T23–T24) · Person (T25) · Home (T26)
                                  │
                    accessibility + responsive (T27) → Playwright main flow + README (T28)
```

Parallel work: the Figma tasks (T5–T7, Palm) and the API tasks (T8–T12, Claude) don't depend on each other, so both can move at the same time once the specs are approved.

## Task List

### Phase A: Specs and UX foundations
- [x] T1: API delta specs + ADRs (refresh tokens, TMDB Import)
- [x] T2: Web capability map + page specs
- [x] T3: Sitemap, user flows and screen states
- [x] T4: Design tokens + component inventory (draft for Figma)
- [x] T5: (Claude builds, Palm reviews) Clickable HTML wireframe, 9 pages × 390/1440
- [x] T6: (Claude in Figma, Palm reviews) Design system: variables + components
- [x] T7: (Claude in Figma, Palm reviews) Hi-fi Home, Browse, Movie page (partial: Movie skipped)

### Checkpoint A: specs approved, design system reviewed

### Phase B: API prerequisites (this repo)
- [x] T8: Refresh tokens: issue + rotate
- [x] T9: Refresh tokens: reuse detection, grace window, Sign out
- [x] T10: `tmdbId` on Movie and Person + seed ids
- [x] T11: `pnpm import:tmdb`
- [ ] T12: Swagger `/docs` + exported `openapi.json`

### Checkpoint B: API green, openapi.json lists every route

### Phase C: Web foundation
- [x] T13: Scaffold `web/` + workspace + theme from the tokens
- [ ] T14: Typed API client (server-only)
- [ ] T15: App shell: header, footer (TMDB credit), 404/error, theme toggle

### Checkpoint C: empty shell runs on both themes

### Phase D: Vertical slices
- [ ] T16: Sign up, Sign in, Sign out (BFF + cookies + returnTo)
- [ ] T17: Silent session refresh + expiry
- [ ] T18: Browse: list + pagination
- [ ] T19: Browse: search, filters, sort
- [ ] T20: Movie page
- [ ] T21: Watchlist / Watched buttons on the Movie page
- [ ] T22: My Watchlist + My Watched pages
- [ ] T23: Review form on the Movie page
- [ ] T24: My Reviews page
- [ ] T25: Person page
- [ ] T26: Home page rows

### Checkpoints after T17, T20, T24, T26

### Phase E: Polish
- [ ] T27: Accessibility + responsive pass
- [ ] T28: Playwright main flow + README

### Checkpoint E: complete

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Refresh-token race between tabs signs Members out | High | 10 s grace window (API) + single-flight refresh in Next (T17); e2e test for both |
| Playwright needs seeded data, but API e2e truncates `imdb_test` | Med | Separate `imdb_web_test` DB (name still ends in `_test`) seeded before the Playwright run |
| Next middleware can't set cookies on Server Component renders | Med | Refresh in middleware (it can set cookies), not inside pages; spike early in T17 |
| `@nestjs/swagger` may not read Zod schemas | Med | Check first in T12; a converter is a new dependency, so ask Palm |
| TMDB data quality (missing runtime, odd certifications) | Low | Import treats every TMDB field as optional; the poster placeholder covers missing images |
| Figma takes longer than the API work | Low | T13–T16 only need tokens (T4), not hi-fi screens |

## Open Questions (answer at the task that needs them)

- **New dependencies to approve:** shadcn/ui, `openapi-typescript` + `openapi-fetch` (T14), Vitest + Testing Library, Playwright, `next-themes` (T13/T15), `@nestjs/swagger` (T12). We already agreed on shadcn; the rest need a yes.
- TMDB API key: Palm signs up at TMDB and puts it in `.env` before T11.
