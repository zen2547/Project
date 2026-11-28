# Spec: TMDB Import — V2 delta

Delta to [SPEC-catalogue.md](./SPEC-catalogue.md), which stays as shipped in V1. Why we import instead of calling TMDB live: [ADR 0003](./docs/adr/0003-import-tmdb-into-our-catalogue.md). Tasks: T10–T11 in [tasks/web-todo.md](./tasks/web-todo.md).

## Objective

Fill the catalogue with ~100 real **Movies**, their **People**, **Credits**, posters and **Trailers** from TMDB, using one command run on Palm's machine. An **Import** can be run again at any time: it updates what it brought in before and never makes copies. **Reviews**, **Watchlists** and **Watched** entries on those Movies survive it. The API never calls TMDB while serving requests, and the TMDB key never reaches the browser.

Non-commercial use only, under TMDB's API terms. Every page of the web app (`web/`) shows TMDB's logo and the notice *"This product uses the TMDB API but is not endorsed or certified by TMDB."*

## Data model change

```prisma
model Movie {
  // …unchanged fields…
  tmdbId Int? @unique   // null for Movies an Admin added by hand
}

model Person {
  // …unchanged fields…
  tmdbId Int? @unique
}
```

- Nullable, so Admin-created Movies and People keep working.
- `@unique`: the database, not the code, guarantees one row per TMDB id (same idea as V1).
- `tmdbId` stays **out of API responses** for now. The response mappers keep hiding it (see Open Questions).
- The Admin create/update bodies don't accept `tmdbId` (strict schemas). Only the Import and the seed set it.

## Command

```bash
pnpm import:tmdb               # TMDB "Top Rated", first 100 Movies
pnpm import:tmdb --limit 20    # 1–500
pnpm import:tmdb --existing    # re-import every Movie that already has a tmdbId
pnpm import:tmdb --list popular --limit 200   # V3: top-rated (default) | popular | now-playing | thai
pnpm import:tmdb --id 27205     # V3: one Movie by its TMDB id
pnpm import:tmdb --search "Inception"   # V3: the best match for a title
```

- Script: `prisma/import/import-tmdb.ts`, run with the same runner as the seed. The client, mappers and per-Movie import live in `src/tmdb/` (shared with the API's add-from-TMDB, [SPEC-add-from-tmdb.md](./SPEC-add-from-tmdb.md)).
- Reads `TMDB_ACCESS_TOKEN` (TMDB's "API Read Access Token", sent as a Bearer token) and `DATABASE_URL`, and validates them itself. The API's env schema does **not** require the token, so the server starts without it.
- Prints progress and a summary at the end: `Movies: 87 created, 13 updated · People: 1 204 created, 96 updated · 2 skipped`.

### Re-importing existing Movies

`--existing` imports, by id, every Movie in our catalogue whose `tmdbId` is set, instead of Top Rated. The seed's 12 Movies have a `tmdbId` but aren't in Top Rated's first pages, so a plain Import never fills their posters, Trailers or Photos. This does.

- Same per-Movie path as a normal Import, so every rule below holds: Import-owned parts are replaced, Reviews, the Community Rating, Watchlist, Watched and Streaming Links are never touched, and People are claimed by name (rule 5).
- Movies without a `tmdbId` (added by an Admin) are left alone. Nothing new is created.
- A `tmdbId` that TMDB no longer knows (404) is logged and counted as skipped.
- It can't be combined with `--limit`. Full local setup: `db seed`, then `import:tmdb --existing`, then `import:tmdb`.

## What is imported

One `GET /movie/{id}?append_to_response=credits,keywords,videos,images,release_dates` per Movie, plus one `GET /person/{id}` per new Person.

| Lumen | From TMDB | Rule |
|---|---|---|
| `Movie.title` | `title` | as-is |
| `Movie.releaseYear` | `release_date` | year part; a Movie with no date is **skipped** |
| `Movie.runtimeMinutes` | `runtime` | `null` if 0 or missing |
| `Movie.synopsis` | `overview` | `null` if empty |
| `Movie.posterUrl` | `poster_path` | `https://image.tmdb.org/t/p/w500{path}` or `null` |
| `Movie.certification` | `release_dates`, country `US` | first non-empty of `G, PG, PG-13, R, NC-17` → enum; anything else → `NOT_RATED` |
| **Genres** | `genres[].name` | matched by exact name, created if missing; `Science Fiction` → `Sci-Fi` (the name the seed already uses) |
| **Keywords** | `keywords.keywords[]` | the first 10, matched by exact name, created if missing |
| **Credits**: Director | `credits.crew` where `job = Director` | all of them |
| **Credits**: Writer | `credits.crew` where `department = Writing` | one Credit per Person (Screenplay, Writer, Novel… all become WRITER) |
| **Credits**: Cast | `credits.cast` sorted by `order` | the first 10; `character` as-is; `order` 0–9 |
| **Trailers** | `videos.results` where `site = YouTube` and `type = Trailer` | official ones first, at most 2; `https://www.youtube.com/watch?v={key}` |
| **Photos** | `images.backdrops` | the first 5; `https://image.tmdb.org/t/p/w1280{path}` |
| `Person.name / bio / birthDate / photoUrl` | `/person/{id}`: `name`, `biography`, `birthday`, `profile_path` | `photoUrl` = `https://image.tmdb.org/t/p/w185{path}`; empty → `null` |

**Never imported:** TMDB's `vote_average` / `vote_count` (the **Community Rating** comes only from our Reviews, see ADR 0003), popularity, budgets, other countries' Certifications.

## Rules

1. **Upsert by `tmdbId`.** A Movie with that `tmdbId` gets its fields overwritten. Otherwise a new Movie is created. People work the same way.
2. **An imported Movie is owned by the Import.** On every run its Genres, Keywords, Credits, Trailers and Photos are **replaced** with what TMDB says now. Admin edits to those parts of an imported Movie are lost on the next Import (documented in the README).
3. **Never touched:** Reviews, `ratingAvg` / `reviewCount`, Watchlist, Watched and Streaming Links. Only the reviews module writes the Community Rating (ADR 0001).
4. **One transaction per Movie.** A failure on one Movie rolls back that Movie only. The script logs it, counts it as skipped, and carries on.
5. **Claiming seed People.** When a TMDB Person has no row with its `tmdbId`, but exactly **one** Person with the same name and `tmdbId = null` exists, that row is claimed (its `tmdbId` is set and its fields updated) instead of creating a duplicate. With zero or several matches, a new Person is created. This links the seed's People without hand-copying hundreds of TMDB ids.
6. A Person already imported (`tmdbId` match) is updated only from the first Movie that mentions them in a run. Later Movies in the same run reuse the row without fetching it again.
7. **Politeness:** at most 4 TMDB requests in flight. On a `429`, wait for `Retry-After` and try again, up to 3 times.
8. All URLs written are `https://`, so they pass the API's existing URL checks.

## Seed changes

- The 12 seed Movies get their real `tmdbId` in `prisma/seed-data/movies.ts`. An Import then updates them instead of adding a second "Inception", and the 20 seed Reviews stay attached.
- Seed People keep `tmdbId = null`; rule 5 links them on the first Import.
- `pnpm prisma db seed` still **replaces the whole catalogue**, imported Movies included (it truncates catalogue tables). Order for a full local setup: `db seed`, then `import:tmdb`.

## V3 delta: home use (more sources, Thai text, Where to watch)

Agreed with Palm on 2026-11-27 (grilling session). Goal: Lumen as the family's "what shall we watch tonight" app. Thai text: [docs/web/SPEC-web-i18n.md](./docs/web/SPEC-web-i18n.md). Streaming data model and API: [SPEC-where-to-watch.md](./SPEC-where-to-watch.md). The schema changes for all three ship as **one migration**.

### More sources (`--list`, `--id`, `--search`)

| Argument | TMDB call | Notes |
|---|---|---|
| `--list top-rated` (default) | `/movie/top_rated` | unchanged behaviour |
| `--list popular` | `/movie/popular` | |
| `--list now-playing` | `/movie/now_playing?region=TH` | what is in Thai cinemas |
| `--list thai` | `/discover/movie?with_original_language=th&sort_by=vote_count.desc` | Thai films, best known first |
| `--id <n>` | `/movie/{n}` directly | one Movie; a 404 prints "No TMDB Movie with id n" and exits 1 |
| `--search "<title>"` | `/search/movie?query=…` (first result) | prints the Movie it chose (`Imported: Inception (2010), TMDB 27205`); no result → readable message, exit 1 |

- `--limit` works with `--list` only (1–500, default 100). `--id`, `--search`, `--existing` and `--list` are mutually exclusive; mixing them prints the usage line.
- Same per-Movie path and rules as before (upsert by `tmdbId`, one transaction per Movie, politeness).

### Thai text

The details request gains `translations`: `append_to_response=credits,keywords,videos,images,release_dates,translations,watch/providers`.

| Lumen | From TMDB | Rule |
|---|---|---|
| `Movie.titleTh` | `translations.translations[]` where `iso_639_1 = th` → `data.title` | `null` if missing, empty, or the same as `title` |
| `Movie.synopsisTh` | same entry → `data.overview` | `null` if empty |
| `Genre.nameTh` | `GET /genre/movie/list?language=th` (**once per run**) | set on the matching Genre by TMDB genre id → name; never cleared by an Import |

### Where to watch (Streaming Links from TMDB)

This **reverses** the V2 decision to leave Streaming Links out. TMDB lets non-commercial apps show watch-provider data when it is credited to JustWatch; Lumen is a personal, non-commercial app and the web shows "Data from JustWatch" next to it.

From the same details request, `watch/providers.results.TH` (Thailand only):

| TMDB group | **Access** |
|---|---|
| `flatrate` | Included |
| `free`, `ads` | Free |
| `rent` | Rent |
| `buy` | Buy |

- **Streaming Service:** matched by `tmdbProviderId`; otherwise claimed by exact name if one exists with `tmdbProviderId = null` (like rule 5); otherwise created with `logoUrl = https://image.tmdb.org/t/p/w92{logo_path}`.
- **Streaming Link `url`:** the service's `searchUrl` template with `{query}` replaced by the URL-encoded `title` (English, as TMDB gives it); when the service has no template, the TMDB `link` for that Movie (TMDB's own "where to watch" page).
- **Replaced on every Import:** all `imported` Streaming Links of that Movie are deleted and written again inside the Movie's transaction. Links an Admin added (`imported = false`) are never touched. `Movie.streamingCheckedAt` is set to now.
- No `TH` entry → the Movie's imported links are cleared and `streamingCheckedAt` is still set (we checked; nothing is listed).

### Rule changes

- Rule 3 now reads: **Never touched:** Reviews, `ratingAvg` / `reviewCount`, Watchlist, Watched, My Services and Streaming Links an Admin added.
- "Never imported" drops Streaming Links.

### V3 testing

- **Unit:** argument parsing (every combination, the usage line); the Thai mapping (missing / same-as-English / empty → `null`); the provider mapping (groups → Access, `free` and `ads` both Free, a provider in two groups gives two links); search URL building (encoding, fallback to the TMDB link).
- **E2E** (fake client): `--id` imports exactly one Movie; `--search` with no result exits 1 and writes nothing; a second Import with a provider removed deletes that imported link but keeps an Admin link on the same Movie; `streamingCheckedAt` is set; Genre `nameTh` set from the genre list.

### V3 success criteria

- [ ] `--list popular`, `--list now-playing`, `--list thai` each import the requested number of Movies
- [ ] `--id 27205` and `--search "Inception"` import Inception and print what was imported
- [ ] A Movie with a Thai translation has `titleTh` / `synopsisTh`; one without has `null`
- [ ] A Movie on Netflix (flatrate) in TH gets an Included Netflix link whose URL is a Netflix search for its title
- [ ] Re-importing after a service drops a Movie removes that imported link and keeps Admin links
- [ ] Rule 3 still holds: Reviews, Community Rating, Watchlist, Watched and My Services survive every Import

## Testing

- **Unit** (`src/tmdb/*.spec.ts`, `prisma/import/*.spec.ts`): the pure mapping functions (TMDB JSON → our rows): Certification mapping, `Science Fiction` → `Sci-Fi`, writer de-duplication, cast cut-off, trailer choice, missing fields → `null`, no release date → skipped.
- **E2E** (`test/import-tmdb.e2e-spec.ts`): run the Import against `imdb_test` with a **fake TMDB client** (fixture JSON for 3 Movies). The real TMDB is never called in tests, and no token is needed.

## Success Criteria

- [ ] Two Movies (or two People) with the same `tmdbId` → rejected by the database
- [ ] No `tmdbId` field in any API response; `POST /movies` with `tmdbId` → 400
- [ ] Running the Import twice with the same fixtures → the same row counts both times (no duplicates)
- [ ] A seed Movie with a Review keeps its Review, Community Rating and Watchlist entries after an Import, and gains a `posterUrl`
- [ ] A Movie's Credits after a second Import match the newer fixture (one removed actor → that Credit is gone; the Person stays)
- [ ] TMDB `Science Fiction` lands in the existing `Sci-Fi` Genre
- [ ] A seed Person with a unique name is claimed (gets the `tmdbId`); a name that two Persons share creates a new Person
- [ ] One fixture Movie that fails to save → the other Movies are still imported and the summary counts 1 skipped
- [ ] Without `TMDB_ACCESS_TOKEN` the script stops with a readable error; `pnpm start:dev` still starts without it
- [ ] `pnpm prisma db seed` works and every existing e2e test stays green

## Out of Scope

Scheduled or automatic Imports, searching TMDB from the web app (an Admin "Add from TMDB" button, which needs a new ADR because the API would call TMDB), streaming data for countries other than Thailand, TMDB ratings, People photos larger than w185, downloading images to our own storage, an Admin "Import this Movie" button.

## Open Questions

1. Show a "View on TMDB" link on the Movie page? That needs `tmdbId` in the response. Proposed: no for now; decide while designing the Movie page in Figma.
