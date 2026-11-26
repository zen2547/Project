# Import TMDB data into our own catalogue instead of calling TMDB live

The catalogue is filled by an **Import** (`pnpm import:tmdb`) that copies Movies, People, Credits, posters and Trailers from TMDB into our own PostgreSQL. Rows are matched by a unique `tmdbId`, so re-running it updates instead of duplicating. The API and the web app read only our database and never call TMDB while serving a page. We never import TMDB's scores: the **Community Rating** is always the average of our own Members' **Reviews**. Details: [SPEC-tmdb-import.md](../../SPEC-tmdb-import.md).

## Considered Options

- **Call TMDB live from the web app or the API.** Always fresh and needs no schema change. Rejected for three reasons. The token would have to sit somewhere the browser can reach, or every page would wait on TMDB. Our filters, sorting and pagination (`GET /movies?sort=rating`) can't run across two data sources. And Reviews, the Watchlist and Watched need a local Movie row to point at anyway.
- **IMDb's datasets (TSV files).** Free for non-commercial use, but multi-gigabyte files with no images, no synopses and no trailers. Rejected.
- **The official IMDb API (AWS Data Exchange).** Priced for businesses. Rejected for a non-commercial project.
- **Show TMDB's `vote_average` next to, or instead of, our rating.** Rejected: ReelRate is about its own community. Mixing in another site's score would make two "ratings" that mean different things (the V1 spec already left external ratings out).

## Consequences

- An imported Movie belongs to the Import: its Genres, Keywords, Credits, Trailers and Photos are replaced on each run, so Admin edits to those parts don't survive. Reviews, the Community Rating, Watchlist and Watched entries always do.
- Catalogue data is only as fresh as the last Import. Acceptable for a locally run project.
- The data comes under TMDB's terms: non-commercial use, and every page shows TMDB's logo and notice. Commercial use later would mean revisiting this decision.
- Images are hot-linked from TMDB's image CDN (`image.tmdb.org`), not copied. The web app needs that host allowed in `next.config` for `next/image`.
