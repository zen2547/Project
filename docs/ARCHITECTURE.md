# Architecture — Lumen API (V1)

How the code is put together and why. **What** each module does lives in [CAPABILITY-MAP.md](../CAPABILITY-MAP.md) and the `SPEC-*.md` files; the words used are defined in [GLOSSARY.md](../GLOSSARY.md); decisions that are hard to reverse are in [docs/adr/](./adr/).

## 1. The big picture

```
┌───────────────┐  HTTP + JSON   ┌─────────────────────────────┐  SQL   ┌──────────────┐
│ Client        │ ─────────────► │ NestJS 12 API (Express)     │ ─────► │ PostgreSQL   │
│ Postman today │  Bearer JWT    │ identity · catalogue ·      │ Prisma │ imdb_dev     │
│ Next.js in V2 │ ◄───────────── │ library · reviews           │ ◄───── │ imdb_test    │
└───────────────┘                └─────────────────────────────┘        └──────────────┘
```

The backend is a REST API only (no HTML). Any client (web, mobile) uses the same endpoints.

## 2. The life of one request

`PUT /movies/4/review` with `{ "score": 9 }`:

```
request
  ├─ 1. AuthGuard        valid JWT? (skipped on @Public() routes) ─── no → 401
  ├─ 2. RoleGuard        @Role('ADMIN') on the route? caller ADMIN? ─ no → 403
  ├─ 3. Validation pipe  body / params / query match the Zod schema? ─ no → 400
  ├─ 4. Controller       HTTP only: route, status code, decorators
  ├─ 5. Service          the rules; throws 404 / 409 / 400
  ├─ 6. Repository       Prisma queries only
  └─ 7. PostgreSQL
error of any kind → GlobalExceptionFilter → { "message": string | string[] }
```

Guards run before validation, so a caller without access gets 401/403 and never learns what a valid body looks like. Global guards are registered in `src/identity/identity.module.ts` (order matters: AuthGuard, then RoleGuard). The pipe and shutdown hooks are set in `src/app.setup.ts`, which both `main.ts` and the e2e helper call, so tests run the same pipeline as the server.

## 3. Modules and dependency direction

```
              ┌────────────┐
              │  identity  │  register / login / JWT, AuthGuard, RoleGuard,
              └─────▲──────┘  @Public(), @Role(), @CurrentUser()
                    │ used by every module
   ┌────────────────┼─────────────────┐
┌──┴────────┐  ┌────┴──────┐  ┌───────┴───┐
│ catalogue │◄─┤  library  │◄─┤  reviews  │
│ Movie     │  │ Watchlist │  │ Review    │
│ Person    │  │ Watched   │  │ Community │
│ Credit …  │  │ /me/movies│  │ Rating    │
└───────────┘  └───────────┘  └───────────┘
   PrismaModule (@Global) and ConfigModule (Zod-validated env) are shared.
```

- Arrows point one way; there are no cycles. `reviews` calls `LibraryService.markWatched(userId, movieId, tx)` inside its own transaction. `library` never imports `reviews`; for `GET /me/movies/:id` it reads the `Review` table directly instead.
- `CatalogueModule` exports `MoviesRepository` so other modules can check that a Movie exists.
- `TmdbModule` stands apart (it only needs Prisma): the two Member-only `/tmdb/*` endpoints call TMDB during a request ([ADR 0005](./adr/0005-members-add-movies-from-tmdb.md)). It owns the TMDB client, mappers and per-Movie import that the CLI (`prisma/import/`) also uses. The client is injected through the `TMDB_CLIENT` token (null without `TMDB_ACCESS_TOKEN`), so tests pass a fake. Limits (30 searches and 10 adds a minute per Member) and caches live in memory.

## 4. Inside a feature folder

```
src/catalogue/movies/
├── dto/movie.dto.ts        Zod schemas = the input contract (+ inferred types)
├── movies.controller.ts    HTTP only
├── movies.service.ts       rules → HttpExceptions
├── movies.repository.ts    Prisma only; returns null / 'duplicate' / boolean
└── movie-page.ts           DB row → response shape (hides internal columns)
```

- Repositories translate Prisma error codes (`P2002`, `P2025`, `P2003`; see `src/prisma/prisma-errors.ts`) into plain results, so services never see Prisma details.
- Services are unit-tested with repositories replaced by `vi.fn()`.
- Response mappers (`movie-page.ts`, `person.ts`, `credit-view.ts`) keep raw columns such as `ratingAvg`, `passwordHash` and `createdAt` out of the API unless the spec asks for them.

## 5. Data model

```
User ─┬─< WatchlistItem >─┐
      ├─< WatchedEntry  >─┤
      └─< Review        >─┤
                          Movie ──< Credit >── Person
                            ├──< Trailer
                            ├──< Photo
                            ├──< StreamingLink >── StreamingService
                            ├── Genre   (many-to-many)
                            └── Keyword (many-to-many)
```

- Deleting a Movie cascades to everything hanging off it; People, Genres, Keywords and Streaming Services stay.
- Deleting a Person who still has Credits is refused by the database (`onDelete: Restrict`) and the API answers 409.
- Uniqueness lives in the database, not in "check, then insert" code: one Review per Member per Movie, one Credit per Person + Movie + role, unique names for Genres, Keywords and Services.
- Schema: `prisma/schema.prisma`. Migrations: `prisma/migrations/` (one per task).

## 6. Key decisions

| Decision | Why |
|---|---|
| Global guards, opt out with `@Public()` | Secure by default: a forgotten decorator closes a route instead of opening it |
| Zod `strictObject` for bodies | Unknown keys are a 400, e.g. nobody can send `ratingAvg` |
| Let the unique index decide | Two requests at once can't both pass a "does it exist?" check |
| Community Rating stored on Movie, recomputed under `SELECT … FOR UPDATE` | Fast lists and sorting; concurrent Reviews can't corrupt the count ([ADR 0001](./adr/0001-denormalized-community-rating.md)) |
| Recompute from the Reviews table, never `+1/-1` | Repairs itself on the next write |
| Idempotent PUT/DELETE on lists | Double clicks return 204, never an error |
| `GET /me/movies/:id` apart from `GET /movies/:id` | The Movie page is the same for everyone (cacheable); personal state is a second call |
| Every list returns `{ data, meta: { page, limit, total } }` | One pagination component on the frontend; `limit` max 50 |
| Every sort ends with `id` | Rows with equal values never jump between pages |

## 7. Endpoint index

Access: **G** = Guest (public), **M** = any signed-in Member (an Admin is one too), **A** = Admin only.

| Area | Method + path | Access |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login` | G |
| | `GET /auth/me` | M |
| Movies | `GET /movies` (`q` matches the Thai title too, `genreId, keywordId, serviceIds` = ready to watch on those services, `year, sort=rating\|year\|newest, order, page, limit`) | G |
| | `GET /movies/:id` (the full Movie page in one call) | G |
| | `POST /movies`, `PATCH /movies/:id`, `DELETE /movies/:id` | A |
| Credits | `GET /movies/:id/credits` | G |
| | `POST /movies/:id/credits`, `PATCH`/`DELETE /movies/:id/credits/:creditId` | A |
| Media | `POST /movies/:id/trailers`, `DELETE …/trailers/:trailerId` | A |
| | `POST /movies/:id/photos`, `DELETE …/photos/:photoId` | A |
| | `PUT /movies/:id/streaming-links/:serviceId` (body `url`, optional `access`), `DELETE …?access=` | A |
| People | `GET /people?q=`, `GET /people/:id` (with filmography) | G |
| | `POST /people`, `PATCH`/`DELETE /people/:id` | A |
| Taxonomy | `GET /genres`, `GET /keywords`, `GET /streaming-services` | G |
| | `POST`, `PATCH /:id`, `DELETE /:id` on each | A |
| Reviews | `GET /movies/:id/reviews` | G |
| | `PUT /movies/:id/review`, `DELETE /movies/:id/review` (the caller's own) | M |
| | `GET /me/reviews` | M |
| Library | `GET /me/watchlist`, `PUT`/`DELETE /me/watchlist/:movieId` | M |
| | `GET /me/watched`, `PUT`/`DELETE /me/watched/:movieId` | M |
| | `GET /me/movies/:movieId` → `{ inWatchlist, watched, myReview }` | M |
| | `GET /me/services`, `PUT /me/services` (My Services, body `{ serviceIds }`, replaces the set) | M |
| TMDB | `GET /tmdb/search?q=&page=` (TMDB matches, each with `movieId` when already in Lumen) | M |
| | `POST /tmdb/movies/:tmdbId` (imports that one Movie: 201 `{ movieId }`, 200 when it already existed; 404, 422, 429, 503) | M |

Plus `POST /auth/refresh` and `POST /auth/logout` (G, [SPEC-refresh-tokens.md](../SPEC-refresh-tokens.md)).

The rules behind each route are in its `SPEC-*.md`. The exact request and response shapes are in the OpenAPI document: Swagger UI at `/docs`, JSON at `/docs-json`, and a committed copy in `openapi.json` (`pnpm openapi:export`, no database needed). The web app generates its API types from that file. See [SPEC-swagger.md](../SPEC-swagger.md).

## 8. Testing

```
Unit  src/**/*.spec.ts     services and pure functions, mocks via vi.fn(), no DB
E2E   test/*.e2e-spec.ts   the real AppModule + a real Postgres (imdb_test) via supertest
```

- `test/helpers/global-setup.ts` runs `prisma migrate deploy` on the test DB once.
- `createTestApp()` boots the app exactly like `main.ts` and truncates every table.
- `test/helpers/test-database-url.ts` refuses to run unless the DB name ends in `_test`.
- Every success criterion in every spec has at least one test that proves it.

## 9. Folder map

```
Imdb-web/
├── CLAUDE.md                          how to work on this repo (start here)
├── CAPABILITY-MAP.md  SPEC-*.md       what we build
├── GLOSSARY.md                        what we call things
├── docs/ARCHITECTURE.md  docs/adr/    how and why
├── tasks/plan.md  tasks/todo.md       V1 plan and progress (done)
├── tasks/v2-roadmap.md                what comes next
├── prisma/  schema.prisma · migrations/ · seed.ts · seed/ · seed-data/
├── src/
│   ├── main.ts  app.module.ts  app.setup.ts
│   ├── config/      env schema (Zod)
│   ├── common/      exception filter, pagination, id-param and https-url schemas
│   ├── prisma/      PrismaService, error helpers, generated client (git-ignored)
│   ├── identity/    auth, guards, decorators, users
│   ├── catalogue/   movies/ (incl. credits + media), people/, genres/, keywords/, streaming-services/
│   ├── library/     watchlist, watched, /me/movies, /me/services
│   ├── tmdb/        TMDB client, mappers and per-Movie import (shared with `pnpm import:tmdb`), /tmdb/* (ADR 0005)
│   └── reviews/     reviews, /me/reviews, community-rating maths
└── test/            helpers/ + one e2e file per feature
```
