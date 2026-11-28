# Spec: Add a Movie from TMDB while searching (V3.1)

Agreed with Palm on 2026-11-27: the family searches for a film, it isn't in Lumen yet, and one tap brings it in. Why the API may now call TMDB: [ADR 0005](./docs/adr/0005-members-add-movies-from-tmdb.md). The per-Movie import is the one from [SPEC-tmdb-import.md](./SPEC-tmdb-import.md) (V3 included: Thai text, Where to watch).

## Objective

On the search results page (`/movies?q=…`), a signed-in **Member** also sees matching films from TMDB that Lumen doesn't have, and can add one with a single button. They stay on the search, so they can add several in a row; each added film's button becomes an "Added" link to its Movie page, complete with Credits, Trailers, Photos, Thai text and Where to watch. Anyone can still search; only Members can add.

## API

| Method | Path | Auth | Behaviour |
|---|---|---|---|
| GET | `/tmdb/search?q=&page=1` | M | Calls TMDB `/search/movie` (`include_adult=false`). Returns `{ data: [{ tmdbId, title, releaseYear, posterUrl, movieId }], meta: { page, totalPages } }`. `posterUrl` is `w185` or `null`; `releaseYear` is `null` without a date; `movieId` is our Movie's id when that `tmdbId` is already in the catalogue, else `null`. `q` is 1–100 characters after trimming. |
| POST | `/tmdb/movies/:tmdbId` | M | Imports that one Movie with the Import's per-Movie path (same rules: upsert by `tmdbId`, one transaction, People claimed by name, Thai text, Streaming Links for TH). **201** `{ movieId }` when created, **200** `{ movieId }` when it already existed (not re-imported). TMDB 404 → **404**; a TMDB Movie with no release date → **422** "This film has no release date on TMDB yet". |

- The token (`TMDB_ACCESS_TOKEN`) stays on the server. It is **optional** for the API: without it both endpoints answer **503** "Adding from TMDB isn't set up on this server" and everything else works as today.
- **Limits per Member (in memory, no new dependency):** 30 searches and 10 adds per minute; over the limit → **429** with `Retry-After`. TMDB politeness from the Import still applies (max 4 in flight, retry on 429).
- Search results are cached in memory for 10 minutes per `(q, page)`; Thai Genre names for 24 hours.
- The per-Movie import code moves from `prisma/import/` to `src/tmdb/` so the API and the CLI share it; `pnpm import:tmdb` keeps working unchanged.
- `tmdbId` still never appears in other responses; only these two endpoints speak in TMDB ids.

## Web

- On `/movies` with a `q`, under the Lumen results: a section **"More from TMDB" / "เพิ่มเติมจาก TMDB"** (its own `<Suspense>`, reads the session).
  - **Member:** up to 10 TMDB results (poster, title, year). Already in Lumen → a link to the Movie. Not yet → an **"Add to Lumen" / "เพิ่มเข้า Lumen"** button: a Server Action calls `POST /tmdb/movies/:tmdbId`, shows a pending state ("กำลังเพิ่ม…"), then stays on the search: the button becomes an **"Added" / "เพิ่มแล้ว"** link to the new Movie page and a toast confirms it, so a Member can add several films in a row (clicks queue up; each button shows its own state). Errors show a toast (404, 422, 429, 503, unreachable) and the button comes back.
  - **Guest:** one line, "Sign in to add films from TMDB" with a Sign in link that returns to this search.
  - When Lumen found nothing, the section moves up and the empty state says "Not in Lumen yet. Here's what TMDB has:".
  - Hidden when TMDB returns nothing or the API answers 503.
- "Data from TMDB" attribution already sits in the footer; nothing new needed.

## Rules

1. Adding never re-imports a Movie that exists (that is what `pnpm import:tmdb --existing` is for), so a click can't overwrite anything.
2. Only the two `/tmdb/*` endpoints call TMDB during a request. Browsing, Movie pages and Home still read only our database (ADR 0003 holds for them).
3. Adding is logged on the server (Member id, tmdbId, created or existing).

## Success Criteria

- [ ] A Member searching "Oppenheimer" (not in Lumen) sees it under "More from TMDB"; "Add to Lumen" keeps them on the search, the button becomes an "Added" link, and that link opens its Movie page with Credits, Trailer, Photos and Where to watch
- [ ] Searching again shows it as a link, not a button; adding it twice returns 200 with the same `movieId`
- [ ] A Guest sees the Sign in line, never the button; `POST /tmdb/movies/:id` as a Guest → 401
- [ ] Without `TMDB_ACCESS_TOKEN` the endpoints return 503, the section is hidden, and the API starts and serves everything else
- [ ] The 11th add within a minute → 429; the web shows a readable toast
- [ ] TMDB is never called in tests (fake client); every existing test stays green
- [ ] Works in Thai and English; axe clean on `/movies?q=…` and `/th/movies?q=…`

## Out of Scope

Adding TV series, re-importing from the web, an Admin queue to approve additions, live TMDB results in the header search dropdown, scheduled Imports.
