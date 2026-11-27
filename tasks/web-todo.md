# Tasks: ReelRate Web (frontend + UX/UI)

Plan: [web-plan.md](./web-plan.md). Same gated workflow as V1: spec → Palm approves → build → **Palm runs the checks** → tick → commit.

- **API tasks** count as done when `pnpm lint && pnpm test && pnpm test:e2e && pnpm build` are green in `Imdb-web`.
- **Web tasks** count as done when `pnpm lint && pnpm test && pnpm build` are green for `web/` (`pnpm --filter web lint` etc.), plus `pnpm test:e2e` (Playwright) once T28 exists.
- Every web slice ships with component tests and works at 390 px and 1440 px, in both themes.

---

## Phase A: Specs and UX foundations

### T1: API delta specs + ADRs ✅
**Description:** Write `SPEC-refresh-tokens.md` and `SPEC-tmdb-import.md` as delta specs, using the same format as the V1 specs (endpoints, rules, success criteria, out of scope). Write ADR 0002 (BFF + refresh rotation) and ADR 0003 (Import into our own DB, Community Rating stays ours).
**Acceptance criteria:**
- [x] Refresh spec covers: 15 min access / 30 day refresh, rotation, reuse revokes the family, a 10 s grace window, only hashes stored, `POST /auth/refresh`, `POST /auth/logout` (this device only)
- [x] Import spec covers: `tmdbId` unique on Movie + Person, which fields are imported and which aren't, `--limit`, idempotent re-runs, seed Movies carry `tmdbId`, e2e never calls TMDB
- [x] Each success criterion can be checked by a test
**Verification:** Palm reads and approves both specs and both ADRs
**Dependencies:** None · **Files:** `SPEC-refresh-tokens.md`, `SPEC-tmdb-import.md`, `docs/adr/0002-*.md`, `docs/adr/0003-*.md` · **Scope:** M

### T2: Web capability map + page specs ✅
**Description:** `CAPABILITY-MAP-web.md` (stack, conventions, boundaries, routes, caching rules, Always / Ask first / Never) plus one spec per area: session, browse, movie, library, reviews, people, home. Each spec lists the API calls it uses, the screen states and its success criteria.
**Acceptance criteria:**
- [x] Every one of the 9 routes appears in exactly one spec
- [x] Every spec names its API endpoints from the endpoint index, plus any new ones from T1
- [x] Out of Scope lists: Admin screens, deploy, slugs, auto-action after Sign in, sign out of all devices
**Verification:** Palm approves
**Dependencies:** T1 · **Files:** `docs/web/CAPABILITY-MAP-web.md`, `docs/web/SPEC-web-*.md` · **Scope:** M

### T3: Sitemap, user flows and screen states ✅
**Description:** `docs/ux/flows.md`: the sitemap, the 4 main flows (Guest browses → Movie; Guest presses Add to Watchlist → Sign in → back; Member writes, edits and deletes a Review; the session expires mid-action), and for each page its states: loading, empty, error, Guest vs Member.
**Acceptance criteria:**
- [x] Each flow drawn step by step (Mermaid), including the failure branch
- [x] A state table for all 9 pages
**Verification:** Palm walks through each flow and agrees
**Dependencies:** T2 · **Files:** `docs/ux/flows.md` · **Scope:** S

### T4: Design tokens + component inventory ✅
**Description:** `docs/ux/design-tokens.md`: a starting point for Figma. Dark and light palettes with an amber/gold accent (each text/background pair checked against WCAG AA contrast), type scale, spacing, radius and breakpoints. Plus the component list with variants: Button, Input, MovieCard, PosterPlaceholder, CommunityRatingBadge, ScorePicker (1–10), Chip (Genre/Keyword), CreditRow, Pagination, EmptyState, Header/Nav, Footer (TMDB credit), Skeleton.
**Acceptance criteria:**
- [x] Every colour pair used for text reaches 4.5:1 (3:1 for large text and UI)
- [x] Every component lists its variants and states (hover, focus, disabled, loading)
**Verification:** Palm reviews; contrast ratios are listed in the doc
**Dependencies:** T2 · **Files:** `docs/ux/design-tokens.md` · **Scope:** S

Ownership changed on 2026-11-26: Claude builds T5–T7 with the design skills and Palm reviews and decides at each step. T5 is a clickable HTML wireframe (Artifact). T6–T7 are built in Figma through the Figma MCP.

### T5: (Claude builds, Palm reviews) Clickable wireframe ✅
**Description:** A grey-box, clickable HTML wireframe (private Artifact) covering all 9 pages + About, following the flows in T3. Toggles for viewport (390 / 1440), Guest vs Member, and page state (filled / loading / empty / error).
**Acceptance criteria:**
- [x] Every page from `flows.md` §4 is reachable, at both widths
- [x] Flows A–D can be clicked through end to end (including the failure branches as state toggles)
- [x] Every state from the T3 table can be shown
**Verification:** Palm clicks through each flow on a phone and on desktop and leaves feedback
**Dependencies:** T3 · **Scope:** M

### T6: (Claude builds in Figma, Palm reviews) Design system ✅
**Description:** The T4 tokens as Figma variables (Dark + Light modes), text styles, and every component from the inventory built as a component with variants (`figma-generate-library`).
**File:** [ReelRate Design System](https://www.figma.com/design/fnBLu7mw050suDWUI1YiJo) (Palm's Starter team).
**Plan limits (decided 2026-11-26):** Figma Starter allows one mode per collection, so the themes are two collections, `Color Dark` (components bind to it; dark is the default) and `Color Light` (same names, reference). The light theme is checked in code at T13, where one CSS variable set switches. MCP reads are capped at ~20/month on a View seat, so reviews use the inline screenshot from each write instead of extra reads.
**Acceptance criteria:**
- [x] Foundations: `Color Dark` 13, `Color Light` 13, `Poster` 6, `Spacing` 9, `Radius` 4 variables, all scoped with `var(--…)` WEB code syntax; 12 text styles (Mobile/Desktop display–h3, body, body-sm, caption, score); Foundations page with a Dark and a Light specimen
- [x] Every component from the inventory, bound to `Color Dark` variables only (no hard-coded colours): 23 component sets/components on page `Components`
  - [x] Batch 1 on page `Components`: Button (20), ToggleButton (6), Input (4), Chip (3), CommunityRatingBadge (4), ScorePicker (3)
  - [x] Batch 2: PosterPlaceholder (3), MovieCard (6, nests PosterPlaceholder + CommunityRatingBadge), ReviewItem (3, nests Button), CreditRow (2), FilmographyItem, Pagination (2), EmptyState (2), Skeleton (4); new text style `label` (Inter Semi Bold 14/20)
  - [x] Batch 3: Select (3), Textarea (3), Toast (2), Dialog, TrailerEmbed (2), Header (4), Footer (2), Sheet (2), MovieRow (2); Button/ToggleButton content centred
- [x] Light-theme check frame (`Light check`): an instance of every family, 163 paints rebound to `Color Light`, 0 missed. It found and fixed one AA failure (error Toast text → `surface`)
**Verification:** Palm reviews in Figma and adjusts what they want
**Dependencies:** T4, T5, Figma connected through `/mcp` · **Scope:** L

### T7: (Claude builds in Figma, Palm reviews) Hi-fi key screens ✅ (partial: Home + Browse; Movie skipped by decision)
**Description:** Home, Browse and Movie page at 390 + 1440, built from the T6 components (`figma-generate-design`). Other pages reuse the same patterns.
**Acceptance criteria:**
- [ ] 6 hi-fi frames use only design-system components
  - [x] `Home / 1440`, `Home / 390` (page `Screens`)
  - [x] `Browse / 1440`, `Browse / 390` (6 and 2 columns)
  - [ ] `Movie / 1440` (Member), `Movie / 390` (Guest)
  - [ ] PosterPlaceholder scrim fill: set to `color/bg` at 45% opacity (it renders near-solid, so posters look cut in half)
**Decision 2026-11-26 (Palm):** T7 closed with 4 of 6 frames. The Movie page skips hi-fi; T20/T21/T23 build it from the T5 wireframe, the specs and the T6 components. The scrim fix lands in code (`design-tokens.md` values), not in Figma.
**Status 2026-11-26:** stopped by the Figma Starter MCP call limit. Figma gotcha learned: binding a paint to the same variable it already has, using a placeholder colour, renders that placeholder colour (black). Always seed the paint with the variable's resolved colour.
**Verification:** Palm reviews in Figma
**Dependencies:** T6 · **Scope:** M

### Checkpoint A
- [x] T1–T4 approved
- [x] Design system and key screens reviewed
- [x] Review with Palm before Phase C (Phase B can start as soon as T1 is approved)

---

## Phase B: API prerequisites (`Imdb-web`)

### T8: Refresh tokens: issue and rotate ✅
**Description:** `RefreshToken` model (userId, tokenHash, familyId, expiresAt, revokedAt, replacedAt) and its migration. Login returns `{ accessToken, refreshToken }`. `POST /auth/refresh` swaps a valid refresh token for a new pair and revokes the old one. Access expiry becomes 15 min.
**Acceptance criteria:**
- [x] Only a hash of the token is stored; the response never echoes the hash
- [x] Refresh with a valid token → new pair, and the old token no longer works after the grace window
- [x] Expired or unknown token → 401
**Verification:** `pnpm test:e2e -- auth`; Postman: login → refresh → refresh
**Dependencies:** T1 · **Files:** `prisma/schema.prisma`, migration, `src/identity/auth/*`, `src/identity/refresh-tokens/*`, `test/auth.e2e-spec.ts` · **Scope:** M

### T9: Refresh tokens: reuse detection, grace window, Sign out ✅
**Description:** A rotated token used again after the 10 s grace window revokes its whole family. Used again inside the window, it gets a new sibling pair in the same family (only hashes are stored, so the first new pair can't be re-sent). `POST /auth/logout` revokes the caller's family.
**Acceptance criteria:**
- [x] Reuse after 10 s → 401, and every token in the family stops working
- [x] Two refreshes with the same token within 10 s → both 200, nothing revoked
- [x] After logout, that family's refresh token → 401; other devices still work
**Verification:** `pnpm test` (unit, clock mocked) + `pnpm test:e2e -- auth`
**Dependencies:** T8 · **Files:** `src/identity/refresh-tokens/*`, `src/identity/auth/auth.controller.ts`, tests · **Scope:** M

### T10: `tmdbId` on Movie and Person ✅
**Description:** A nullable unique `tmdbId` on Movie and Person, the migration, and the 12 seed Movies given their real TMDB ids (seed People stay `null`; the Import claims them by name, per the spec). The response mappers keep `tmdbId` hidden, and Admin bodies reject it.
**Acceptance criteria:**
- [x] Two Movies with the same `tmdbId` → rejected by the DB
- [x] `pnpm prisma db seed` still works and the existing e2e tests stay green
**Verification:** full API checks
**Dependencies:** T1 · **Files:** `prisma/schema.prisma`, migration, `prisma/seed-data/*` · **Scope:** S

### T11: `pnpm import:tmdb` ✅
**Description:** A CLI script: fetch TMDB Top Rated (`--limit`, default 100), then upsert by `tmdbId` the Movies, People, Credits (director, writers, the first 10 cast), Genres, the first 10 Keywords, YouTube Trailers, 5 backdrop Photos and the US Certification. Never Community Rating or Streaming Links. Uses Prisma directly like the seed, one transaction per Movie, and the TMDB client sits behind an interface so tests use a fake.
**Acceptance criteria:**
- [x] Running it twice creates no duplicates (e2e with a fake TMDB client)
- [x] Existing Reviews on seed Movies survive an Import
- [x] A missing `TMDB_ACCESS_TOKEN` gives a clear error; the API itself doesn't need the token to start
**Verification:** `pnpm test && pnpm test:e2e -- import-tmdb`; Palm runs `pnpm import:tmdb --limit 5` against `imdb_dev`
**Dependencies:** T10 · **Files:** `prisma/import/tmdb-client.ts`, `prisma/import/import-tmdb.ts`, `prisma/import/*.spec.ts`, `test/import-tmdb.e2e-spec.ts`, `package.json`, `.env.example` · **Scope:** M

### T12: Swagger `/docs` + `openapi.json` ✅
**Description:** Run Phase 2 of the roadmap (`SPEC-swagger.md`), including the refresh routes. First check whether `@nestjs/swagger` can read the Zod schemas.
**Acceptance criteria:**
- [x] `/docs` lists every route with its access level and the Bearer "Authorize" button works
- [x] `pnpm openapi:export` writes `openapi.json`; an e2e test checks that `/docs-json` contains every route
**Verification:** full API checks + open `/docs`
**Dependencies:** T9, T11 · **Files:** `SPEC-swagger.md`, `src/main.ts`, `src/app.setup.ts`, controllers' decorators, `test/docs.e2e-spec.ts` · **Scope:** L (if it grows, split it per module)

### Checkpoint B
- [x] All API checks green
- [x] `openapi.json` committed and complete
- [x] Review with Palm

---

## Phase C: Web foundation (`web/`)

From here on, file paths in web tasks are relative to `web/`.

### T13: Scaffold `web/` + workspace + theme ✅
**Description:** Create the Next.js app in `web/`: App Router, TS, Tailwind, shadcn/ui init, Vitest + Testing Library, Playwright, oxlint + prettier, `web/.env.example` (`API_URL`), dev port 3001. Add `packages: ['web']` to the root `pnpm-workspace.yaml`. Keep the API's tools away from `web/`: `exclude: ['web/**']` in the root `vitest.config.ts` (its `**/*.spec.ts` would otherwise pick up Playwright specs), `exclude: ['web']` in the root `tsconfig.json`, and `web/` out of the root lint and format globs. Put the T4/T6 tokens into the Tailwind/shadcn CSS variables (dark + light). Add the web commands to `CLAUDE.md` and the README.
**Acceptance criteria:**
- [x] `pnpm --filter web dev` serves a page on `http://localhost:3001` that uses the tokens in both themes
- [x] `pnpm --filter web lint`, `pnpm --filter web test` (one trivial test) and `pnpm --filter web build` pass
- [x] The API's `pnpm test`, `pnpm lint` and `pnpm build` at the root still pass and don't touch `web/`
**Verification:** Palm runs the web commands and the API commands
**Dependencies:** Checkpoint A (tokens), dependency approval · **Files:** `web/` scaffold, `pnpm-workspace.yaml`, `vitest.config.ts`, `tsconfig.json`, `CLAUDE.md`, `README.md` (scaffold: exempt from the 5-file rule) · **Scope:** M

### T14: Typed API client ✅
**Description:** `openapi-typescript` turns `openapi.json` into types. A `server-only` client module adds the base URL, the Bearer token from the cookie, `revalidate` options, and maps the `{ message }` error shape to a typed error.
**Acceptance criteria:**
- [x] Importing the client from a Client Component fails the build
- [x] A changed API response shape breaks `pnpm build`
- [x] 401 / 404 / 400 surface as distinct typed errors (unit tests)
**Verification:** `pnpm test && pnpm build`
**Dependencies:** T12, T13 · **Files:** `src/lib/api/schema.d.ts`, `src/lib/api/client.ts`, `src/lib/api/errors.ts`, tests · **Scope:** S

### T15: App shell ✅
**Description:** Root layout: Header (logo, nav, search entry, Sign in or the Member menu), Footer with the TMDB logo + notice, theme toggle, `not-found.tsx`, `error.tsx`, and a Skeleton primitive.
**Acceptance criteria:**
- [x] At 390 px the nav collapses into a menu that works by keyboard
- [x] An unknown route shows the designed 404
- [x] The theme choice persists across reloads
**Verification:** `pnpm test`; Palm checks at 390 and 1440
**Dependencies:** T13 · **Files:** `src/app/layout.tsx`, `src/components/header/*`, `src/components/footer.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx` · **Scope:** M

### Checkpoint C
- [ ] Shell runs in both themes and at both widths; all checks green; review with Palm

---

## Phase D: Vertical slices

### T16: Sign up, Sign in, Sign out ✅
**Description:** `/sign-up` and `/sign-in` forms (Server Actions or route handlers) call the API, then set two httpOnly cookies (`rr_access` and `rr_refresh`, both `path=/`, `SameSite=Lax`). `returnTo` takes only relative paths. Sign out calls `/auth/logout` and clears both cookies.
**Acceptance criteria:**
- [x] After Sign in, no token is readable from `document.cookie`
- [x] `returnTo=https://evil.com` → ignored, goes to `/`
- [x] API errors (409 email taken, 401 wrong password, 400 fields) show next to the right field
**Verification:** `pnpm test`; Palm signs up, signs out and signs in with a seed Member
**Dependencies:** T9, T14, T15 · **Files:** `src/app/(auth)/sign-in/*`, `src/app/(auth)/sign-up/*`, `src/lib/session/*`, tests · **Scope:** M

### T17: Silent session refresh ✅
**Description:** Middleware: if the access token has expired (or is about to) and a refresh cookie exists, call `/auth/refresh` once (single-flight per request) and rewrite the cookies. If that fails, clear the cookies; `/me/*` pages then redirect to `/sign-in?returnTo=…`.
**Acceptance criteria:**
- [x] With a 15 min access token, a Member who comes back after 20 min is still signed in
- [x] A revoked refresh token → cookies cleared and redirect to Sign in with `returnTo`
- [x] Two tabs reloading at the same time both stay signed in
**Verification:** `pnpm test` (middleware unit tests with a fake API); manual check with a short access expiry in `.env`
**Dependencies:** T16 · **Files:** `src/middleware.ts`, `src/lib/session/refresh.ts`, tests · **Scope:** M

### Checkpoint after T17
- [x] The riskiest part (sessions) works end to end; review with Palm

### T18: Browse: list + pagination ✅
**Description:** `/movies` Server Component: `GET /movies` → MovieCard grid (poster or PosterPlaceholder, title, year, CommunityRatingBadge), Pagination driven by `meta`, plus loading and empty states.
**Acceptance criteria:**
- [x] `?page=2` shows the second page, and Back returns to page 1
- [x] A Movie with no Reviews shows "No ratings yet", not 0
- [x] A missing poster shows the placeholder (generated from the title and Genre)
**Verification:** `pnpm test`; Palm checks at both widths
**Dependencies:** T15 · **Files:** `src/app/movies/page.tsx`, `src/components/movie-card.tsx`, `src/components/poster-placeholder.tsx`, `src/components/pagination.tsx`, tests · **Scope:** M

### T19: Browse: search, filters, sort ✅
**Description:** Search box (`q`), Genre and year filters, and sort (rating / year / newest + order), all stored in the URL. Changing a filter resets `page` to 1.
**Acceptance criteria:**
- [x] Copying the URL into a new tab shows the same results
- [x] No results → an EmptyState with a "clear filters" action
**Verification:** `pnpm test`; manual check
**Dependencies:** T18 · **Files:** `src/app/movies/filters.tsx`, `src/lib/movie-query.ts`, tests · **Scope:** S

### T20: Movie page ✅
**Description:** `/movies/[id]`: header (poster, title, year, Certification, runtime, Genres), Community Rating, synopsis, Keywords, Credits (directors, writers, Cast with characters, links to People), Trailers (YouTube embed), Photos, and the public Review list (paginated). `revalidate: 60`.
**Acceptance criteria:**
- [x] An unknown id → the designed 404
- [x] The page renders the same for Guests and Members (no `/me` call in this task)
- [x] Cast is shown in billing order
**Verification:** `pnpm test`; Palm checks with an imported Movie and a seed Movie
**Dependencies:** T18 · **Files:** `src/app/movies/[id]/page.tsx`, `src/components/credit-row.tsx`, `src/components/review-list.tsx`, `src/components/trailer.tsx`, tests · **Scope:** M

### Checkpoint after T20
- [x] A Guest can browse, search and open any Movie; review with Palm

### T21: Watchlist / Watched buttons ✅
**Description:** On the Movie page, a Client Component reads `GET /me/movies/:id` through a Next route handler and shows the Watchlist and Watched toggles (optimistic, rolled back on error). A Guest who presses one goes to `/sign-in?returnTo=/movies/[id]`.
**Acceptance criteria:**
- [x] A double click leaves the state correct (the API is idempotent)
- [x] A Guest is sent to Sign in and comes back to the same Movie, with nothing added
**Verification:** `pnpm test`; manual check as a Guest and as a Member
**Dependencies:** T17, T20 · **Files:** `src/app/api/me/movies/[id]/route.ts`, `src/app/api/me/watchlist/[id]/route.ts`, `src/app/api/me/watched/[id]/route.ts`, `src/components/library-buttons.tsx`, tests · **Scope:** M

### T22: My Watchlist + My Watched ✅
**Description:** `/me/watchlist` and `/me/watched`: paginated MovieCard lists with a remove action. Not cached.
**Acceptance criteria:**
- [x] Removing a Movie updates the list without a full reload
- [x] An empty list shows an EmptyState that links to Browse
- [x] A Guest is redirected to Sign in
**Verification:** `pnpm test`; manual check
**Dependencies:** T21 · **Files:** `src/app/me/watchlist/page.tsx`, `src/app/me/watched/page.tsx`, `src/components/library-list.tsx`, tests · **Scope:** S

### T23: Review form ✅
**Description:** A "Your Review" section on the Movie page: ScorePicker 1–10 (radio group, keyboard-friendly), optional Comment, save (`PUT`), delete (`DELETE`) with confirmation, and the Member's existing Review pre-filled. After saving: `revalidatePath`, the Movie is shown as Watched, and the Community Rating updates.
**Acceptance criteria:**
- [x] The ScorePicker works with arrow keys and screen readers announce "Score 7 of 10"
- [x] After saving, the Community Rating and count change straight away
- [x] A 400 from the API (Comment too long) shows on the field
**Verification:** `pnpm test`; manual check
**Dependencies:** T21 · **Files:** `src/components/score-picker.tsx`, `src/components/review-form.tsx`, `src/app/movies/[id]/actions.ts`, tests · **Scope:** M

### T24: My Reviews ✅
**Description:** `/me/reviews`: the Member's Reviews (Movie, Score, Comment, date), each linking to its Movie page.
**Acceptance criteria:**
- [x] Paginated; an empty state links to Browse; Guests are redirected
**Verification:** `pnpm test`; manual check
**Dependencies:** T23 · **Files:** `src/app/me/reviews/page.tsx`, tests · **Scope:** S

### Checkpoint after T24
- [x] The full Member loop works: Sign in → Watchlist → Review → My lists; review with Palm

### T25: Person page ✅
**Description:** `/people/[id]`: photo or placeholder, name, bio, birth date, and the filmography grouped by role (Director / Writer / Cast with characters).
**Acceptance criteria:**
- [x] Someone who both directed and acted in a Movie shows under both roles
- [x] An unknown id → 404
**Verification:** `pnpm test`; manual check
**Dependencies:** T20 · **Files:** `src/app/people/[id]/page.tsx`, `src/components/filmography.tsx`, tests · **Scope:** S

### T26: Home page ✅
**Description:** `/`: rows for Top rated (`sort=rating`), Recently added (`sort=newest`) and 3 Genre rows, fetched in parallel, each with a "See all" link to the matching Browse URL.
**Acceptance criteria:**
- [x] One row failing doesn't break the page (that row shows an error state)
- [x] Rows scroll horizontally by touch on mobile and by keyboard
**Verification:** `pnpm test`; manual check
**Dependencies:** T18 · **Files:** `src/app/page.tsx`, `src/components/movie-row.tsx`, tests · **Scope:** S

### Checkpoint after T26
- [x] All 9 pages are built and match the Figma key screens; review with Palm

---

## Phase E: Polish

### T27: Accessibility + responsive pass ✅
**Description:** Check every page at 390 / 768 / 1440 in both themes, run axe, and check focus order, focus visibility, alt text and headings. Fix what's found.
**Acceptance criteria:**
- [x] No axe violations at "serious" or "critical" level on any page
- [x] Every action can be reached by keyboard alone
**Verification:** axe through Playwright (`@axe-core/playwright`: a new dependency, so ask first); manual check
**Dependencies:** T26 · **Scope:** M

### T28: Playwright main flow + README ✅
**Description:** The `imdb_web_test` DB is seeded before the run; the API and web start against it. Flow: Browse → search → Movie → Add to Watchlist (as a Guest → Sign in → back) → add → write a Review → see it on My Reviews → Sign out. README: setup, env, commands, screenshots.
**Acceptance criteria:**
- [x] `pnpm test:e2e` runs the flow green from a clean DB
- [x] Following the README from a clean clone works
**Verification:** Palm runs `pnpm test:e2e`
**Dependencies:** T27 · **Files:** `playwright.config.ts`, `e2e/main-flow.spec.ts`, `e2e/global-setup.ts`, `README.md` · **Scope:** M

### Checkpoint E: complete
- [x] Every success criterion in the web specs is covered by a test
- [x] Review with Palm, then decide: deploy (Phase 4) or more features
