# Spec: web Home (`/`)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: `GET /movies`, `GET /genres` in [SPEC-catalogue.md](../../SPEC-catalogue.md). No new endpoint. Task: T26.

## Objective

The first page gives anyone a quick way into the catalogue: what the community rates highest, what was added most recently, and a few **Genres**, each one tap away from the full Browse list.

## Rows (fetched in parallel, `revalidate: 60`)

| Row | API call | "See all" link |
|---|---|---|
| Top rated | `GET /movies?sort=rating&order=desc&limit=12` | `/movies?sort=rating` |
| Recently added | `GET /movies?sort=newest&limit=12` | `/movies?sort=newest` |
| Genre rows (3) | `GET /movies?genreId=<id>&sort=rating&order=desc&limit=12` | `/movies?genreId=<id>&sort=rating` |

**Which Genres:** a constant list in code, `HOME_GENRES = ['Drama', 'Sci-Fi', 'Animation']`, looked up by name in `GET /genres`. A name that isn't found, or a Genre with no Movies, means that row is skipped.

**Top rated** shows only Movies that have a Community Rating. The API sorts Movies with no rating last, so the row keeps the items that have a rating and is skipped when none do.

## Layout

- **Hero strip:** one line about ReelRate and a search box (submits to `/movies?q=`).
- **Rows:** heading + "See all" + a horizontal row of MovieCards. Scroll snap; swipe on touch; on desktop, arrow buttons and keyboard focus scroll it. Each row is a `<section>` with its heading as its accessible name.

## Rules

1. Each row is its own Suspense boundary with its own error state. One failing call doesn't break the page.
2. The page never reads cookies (cached for everyone).
3. Rows of fewer than 4 Movies still show. Empty rows are skipped (rule above).

## States

| State | What shows |
|---|---|
| Loading | each row: heading + 6 Skeleton cards |
| Row error | the row shows "Couldn't load this row" + "Retry" |
| Whole catalogue empty | one EmptyState: "No Movies yet" + local hint (run the seed or the Import) |

## Success Criteria

- [ ] Home shows Top rated, Recently added and up to 3 Genre rows, each with a working "See all" link
- [ ] Top rated contains no Movie without a Community Rating
- [ ] If the Genre call or one row's call fails, the other rows still render
- [ ] A row can be scrolled by touch (390 px) and by keyboard (1440 px)
- [ ] The hero search opens `/movies?q=<text>`

## Out of Scope

Personal rows ("Because you watched…", "From your Watchlist"), Popular / Trending (needs popularity data), editorial picks, a carousel hero with trailers.
