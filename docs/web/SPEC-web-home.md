# Spec: web Home (`/`)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: `GET /movies`, `GET /movies/{id}`, `GET /genres` in [SPEC-catalogue.md](../../SPEC-catalogue.md), `GET /me/watchlist` in [SPEC-library.md](../../SPEC-library.md). No new endpoint. Tasks: T26, then the Home redesign H1–H6 (2026-11-27).

## Objective

The first page gives anyone a quick way into the catalogue: what the community rates highest, what was added most recently, and a few **Genres**, each one tap away from the full Browse list. A Member also sees their **Watchlist** first, as a large hero, so the page opens on Movies they chose.

## Hero (H2–H4)

| Who | Hero Movies (up to 5) | Heading |
|---|---|---|
| Member with a Watchlist | `GET /me/watchlist?limit=5` (newest added first) | "From your Watchlist" |
| Guest, empty Watchlist, or the Watchlist call fails | Top rated (rated only); Recently added if none are rated | "Top rated" |

Each hero Movie is completed with `GET /movies/{id}` (cached): its first Photo is the backdrop (falls back to the poster), and a Trailer makes the play button link to `/movies/{id}#trailer`.

- **Layout:** a large backdrop frame (year, title linking to the Movie, Community Rating, play button) and, beside it on desktop or under it on mobile, the list of the hero Movies as small cards. Choosing a card shows it in the frame.
- **Carousel:** never advances by itself. Previous/next buttons, one dot per slide, and the left/right arrow keys while focus is inside it. `aria-roledescription="carousel"`, slides are labelled "2 of 5"; hidden slides are `inert`.
- **Dynamic glass:** the page background is the current backdrop, heavily blurred and dimmed, and it crossfades when the slide changes. The header, Genre chips and row buttons are frosted glass on every page (translucent + backdrop blur); the header turns more opaque once the page scrolls.
- **Find by genre:** a row of glass chips, one per Genre from `GET /genres`, each linking to `/movies?genreId=<id>`.
- Text on images always sits on a dark scrim (AA contrast in both themes). Reduced motion: no crossfade, no slide movement.

## Brand intro

Every visit to Home (a fresh load, or coming back to it) opens with the Lumen lockup on a plain cover, about 1.4 s: the lens ring draws itself, the glint catches the light, "lumen" is lit from left to right, the slogan fades up, then the lockup pulls out of focus and the cover lifts.

- Pure CSS, so it ends by itself without JavaScript. Any key, click, tap or wheel skips it.
- It never blocks the page: `pointer-events: none` and `aria-hidden`, so the page under it can be used and read from the first frame, and it ends `visibility: hidden`.
- Reduced motion: no intro.

## Rows (fetched in parallel, `revalidate: 60`)

| Row | API call | "See all" link |
|---|---|---|
| Top rated | `GET /movies?sort=rating&order=desc&limit=12` | `/movies?sort=rating` |
| Recently added | `GET /movies?sort=newest&limit=12` | `/movies?sort=newest` |
| Genre rows (3) | `GET /movies?genreId=<id>&sort=rating&order=desc&limit=12` | `/movies?genreId=<id>&sort=rating` |

**Which Genres:** a constant list in code, `HOME_GENRES = ['Drama', 'Sci-Fi', 'Animation']`, looked up by name in `GET /genres`. A name that isn't found, or a Genre with no Movies, means that row is skipped.

**Top rated** shows only Movies that have a Community Rating. The API sorts Movies with no rating last, so the row keeps the items that have a rating and is skipped when none do.

## Layout

- **Hero:** see above. The page `<h1>` ("Lumen home") is visually hidden; search lives in the header. The tab title is `Lumen · Lights. Camera. Your take.` (the slogan).
- **Rows:** heading + "See all" + a horizontal row of MovieCards. Scroll snap; swipe on touch; on desktop, arrow buttons and keyboard focus scroll it. Each row is a `<section>` with its heading as its accessible name.

## Rules

1. Each row is its own Suspense boundary with its own error state. One failing call doesn't break the page.
2. Only the hero reads cookies, behind its own `<Suspense>`; the rest of the page is cached for everyone. A failing hero falls back to Top rated, and if that fails too the hero is left out (the rows still show).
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
- [ ] A Member with Movies in their Watchlist sees them in the hero under "From your Watchlist"; a Guest sees "Top rated"
- [ ] The hero changes slide by dot, by previous/next and by arrow keys, and never by itself
- [ ] The page background follows the current hero Movie; reduced motion shows no crossfade
- [ ] A Genre chip opens `/movies?genreId=<id>`
- [ ] Home opens with the brand intro on load and on coming back; a key or click skips it; reduced motion shows none
- [ ] axe finds no serious or critical violations on Home (desktop and mobile)

## Out of Scope

Personal rows ("Because you watched…"), Popular / Trending (needs popularity data), editorial picks, an autoplaying carousel, trailers playing inside the hero.
