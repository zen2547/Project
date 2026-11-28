---
status: accepted
---

# Members can add a Movie from TMDB during a request

ADR 0003 kept TMDB out of every request: the catalogue changed only when someone ran `pnpm import:tmdb` on the machine. For home use that is too slow. The family searches for a film, Lumen doesn't have it, and nobody is at a terminal. So two Member-only endpoints may now call TMDB while serving a request: search TMDB, and import one Movie by its TMDB id. They use the Import's own per-Movie code. Everything else still reads only our database, and the token never leaves the server. Details: [SPEC-add-from-tmdb.md](../../SPEC-add-from-tmdb.md).

## Considered Options

- **Bigger batch Imports only** (`--list popular --limit 500`). No code, but the long tail (old, Thai or niche films) is never there when you want it.
- **Admin-only "Add from TMDB".** Safer, but at home the person searching is rarely the Admin.
- **Show TMDB results live without importing.** Breaks Reviews, the Watchlist and Where to watch, which all need a local Movie row (the same reason as ADR 0003).

## Consequences

- The API now needs `TMDB_ACCESS_TOKEN` for these two endpoints. It is optional: without it they answer 503 and the rest works.
- Any Member can grow the catalogue. Per-Member limits (30 searches and 10 adds a minute) and "never re-import an existing Movie" keep that safe.
- The per-Movie import code moves into `src/` so the API and the CLI share one implementation.
