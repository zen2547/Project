# Capability Map: ReelRate Web — V2

Status: approved (T2, 2026-11-26)

The web app for the ReelRate API. A **Guest** browses **Movies**, **People** and **Reviews**. A **Member** signs in, keeps a **Watchlist** and **Watched** list, and writes **Reviews**. Words in bold come from [GLOSSARY.md](../../GLOSSARY.md); the UI uses them as written (**Sign in**, never "Login").

Runs only on this machine for now. Lives in `web/` inside this repo, as a pnpm workspace package next to the API (which stays at the root). One commit can change both, and the web app reads the API's `openapi.json` by path. Plan: [tasks/web-plan.md](../../tasks/web-plan.md).

| Area | Routes | Spec |
|---|---|---|
| session | `/sign-in`, `/sign-up`, Sign out, silent refresh | [SPEC-web-session.md](./SPEC-web-session.md) |
| browse | `/movies` | [SPEC-web-browse.md](./SPEC-web-browse.md) |
| movie | `/movies/[id]` | [SPEC-web-movie.md](./SPEC-web-movie.md) |
| library | Watchlist/Watched buttons, `/me/watchlist`, `/me/watched` | [SPEC-web-library.md](./SPEC-web-library.md) |
| reviews | Review form + Review list on the Movie page, `/me/reviews` | [SPEC-web-reviews.md](./SPEC-web-reviews.md) |
| people | `/people/[id]` | [SPEC-web-people.md](./SPEC-web-people.md) |
| home | `/` | [SPEC-web-home.md](./SPEC-web-home.md) |

Plus `/about`: a static page with what ReelRate is and the full TMDB notice. Every page also gets the shared layout from the app shell (T15): Header, Footer, 404 and error pages.

Build order: session → browse → movie → library, reviews → people, home (see the task list).

---

## Shared conventions (apply to every web spec)

### Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js App Router (latest stable at T13), React, TypeScript, Node 24, ESM | Server Components for public pages, Server Actions for writes |
| Styling | Tailwind + shadcn/ui (copied into `src/components/ui`) | Accessible primitives, fully restyled by our tokens |
| Theme | CSS variables from the Figma tokens, dark default + light; `next-themes` | One set of tokens, two modes |
| API types | `openapi-typescript` from the API's `openapi.json` + `openapi-fetch` | A changed API breaks `pnpm build`, not the browser |
| Tests | Vitest + Testing Library (components, pure functions); Playwright (main flow, T28) | Vitest is the same runner the API uses |
| Lint / format | oxlint + prettier | Same as the API |
| Package manager | pnpm | Same as the API |

New dependencies beyond these need Palm's yes (Ask first).

### Project structure

```
Imdb-web/                       repo root = the API (src/, prisma/, test/ unchanged)
├── pnpm-workspace.yaml         packages: ['web']
├── openapi.json                exported by the API (Phase 2), read by web/
├── docs/web/                   this folder (capability map + specs); docs/ux/ for flows and tokens
├── tasks/                      web-plan.md, web-todo.md
└── web/                        the Next.js app (its own package.json)
    ├── src/
    │   ├── app/                routes; one folder per route
    │   │   ├── (auth)/sign-in/  (auth)/sign-up/
    │   │   ├── movies/  movies/[id]/  people/[id]/
    │   │   ├── me/watchlist/  me/watched/  me/reviews/
    │   │   ├── api/            route handlers: only for reads called from the browser
    │   │   └── about/
    │   ├── components/         shared components; ui/ = shadcn primitives
    │   ├── lib/api/            typed API client (server-only)
    │   ├── lib/session/        cookies, refresh, current Member
    │   └── proxy.ts            session refresh on every request (Next's former `middleware.ts`)
    └── e2e/                    Playwright
```

The root `vitest.config.ts`, `tsconfig.json` and lint/format globs exclude `web/`, so the API's checks never pick up web files (T13). Web commands run from the root with `pnpm --filter web <script>`.

### How data moves

| What | How | Cache |
|---|---|---|
| Public reads (Movies, People, Genres, Reviews) | Server Components call the API directly | `revalidate: 60` (Genres: 3600) |
| Personal reads (`/me/*` pages) | Server Components with the access cookie | never (`no-store`) |
| Personal state on public pages (Watchlist/Watched buttons, "Your Review") | Client Component → `GET /api/me/movies/[id]` route handler → API | never |
| Every write (Review, Watchlist, Watched, Sign in/up/out) | Server Actions | after a Review write: `revalidatePath('/movies/[id]')` |

- The browser **never** calls the API directly and never sees a token (ADR 0002). The API URL (`API_URL`) is a server-only env variable.
- Everything that reads tokens or calls the API lives in `server-only` modules, so importing them into a Client Component fails the build.
- Public pages must never read cookies. Reading them would make the page per-user, and it couldn't be cached.

### Session cookies

| Cookie | Holds | Flags |
|---|---|---|
| `rr_access` | access JWT | `httpOnly`, `SameSite=Lax`, `path=/`, `maxAge = expiresIn` |
| `rr_refresh` | refresh token | `httpOnly`, `SameSite=Lax`, `path=/`, `maxAge = 30 days` |

`Secure` is added whenever the site runs on https (not on `localhost`).

> **Decided at T2 (2026-11-26):** both cookies use `path=/`. During planning we said `rr_refresh` would use `path=/api/auth`, but silent refresh runs in `proxy.ts` on *page* requests and Server Actions, where a cookie limited to `/api/auth` is never sent. Both cookies are httpOnly and sent only to our own Next server, so `path=/` adds little exposure and saves redirect hops and retry logic.

### Errors

- The API's `{ message: string | string[] }` becomes a typed `ApiError { status, messages }` in `lib/api`.
- **400** → messages shown next to the related form field (or above the form if no field matches).
- **401** on a Member action → the session is gone: go to `/sign-in?returnTo=<current path>`.
- **404** → the route's `notFound()` (designed 404 page).
- **409** → shown as a form error (e.g. "Email already in use").
- Anything else → the route's `error.tsx` with a "Try again" button. No stack traces on screen.

### UI conventions

- Mobile-first; checked at 390, 768 and 1440 px, in both themes.
- WCAG AA: text contrast ≥ 4.5:1 (3:1 for large text and UI parts); every action reachable by keyboard; visible focus; images have `alt` (a decorative placeholder gets `alt=""`).
- Every list page has four designed states: loading (Skeleton), empty (EmptyState with a next step), error, and filled.
- Every list uses the API's `{ data, meta: { page, limit, total } }` and the one shared Pagination component.
- Posters come from `image.tmdb.org` through `next/image`. A missing poster shows PosterPlaceholder (made from the title and first Genre).
- A missing Community Rating shows "No ratings yet", never 0 or a blank.
- Footer on every page: TMDB logo + "This product uses the TMDB API but is not endorsed or certified by TMDB."

### Testing strategy

| Level | What | Where |
|---|---|---|
| Unit | Pure functions: URL ↔ filter parsing, returnTo checks, error mapping, placeholder colours | `src/**/*.test.ts` |
| Component | Each interactive component: ScorePicker, Review form, library buttons, Pagination, filters (API mocked at the Server Action / fetch boundary) | `src/**/*.test.tsx` |
| E2E | The main flow, against the real API + `imdb_web_test` | `e2e/*.spec.ts` (T28) |

Target: every success criterion in each web spec has at least one test.

### Boundaries

- **Always:** use GLOSSARY words in the UI and the code; keep the API client `server-only`; validate URL params and form input with Zod before calling the API; design the loading/empty/error states; keep the TMDB notice in the footer.
- **Ask first:** any new dependency; any API change (it becomes a delta spec in the API repo); anything listed under a spec's Out of Scope; changing how sessions or cookies work.
- **Never:** put a token in `localStorage`, `sessionStorage`, a non-httpOnly cookie or a URL; call the API from the browser; follow a `returnTo` that isn't a same-site path; show TMDB's rating.

## Out of Scope (V2 web)

Admin screens (Postman/Swagger stay the Admin tools), deploy, slugs in URLs, doing the pressed action automatically after Sign in, Sign out of all devices, People search page, social sharing, i18n (English UI only), PWA/offline.
