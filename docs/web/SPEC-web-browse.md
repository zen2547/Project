# Spec: web browse (`/movies`)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: `GET /movies`, `GET /genres` in [SPEC-catalogue.md](../../SPEC-catalogue.md). Tasks: T18–T19.

## Objective

Anyone can scan the catalogue as a grid of **Movies**, search by title, filter by **Genre**, **Keyword** and year, sort, and page through the results. Every filter lives in the URL, so Back, Reload and a shared link all show the same results.

## URL ↔ API

`/movies?q=&genreId=&keywordId=&year=&sort=&order=&page=` → `GET /movies` with the same names, plus `limit=48`.

| Param | Valid | Invalid or missing |
|---|---|---|
| `q` | trimmed, 1–100 chars | dropped |
| `genreId`, `keywordId` | positive int | dropped |
| `year` | 1888 – current year + 5 | dropped |
| `sort` | `rating` \| `year` \| `newest` | `newest` |
| `order` | `asc` \| `desc` | `desc` |
| `page` | positive int | `1` |

Parsing is one Zod schema in `lib/movie-query.ts` (unit-tested). Invalid values are dropped rather than sent to the API, so a hand-edited URL never shows a 400 error page.

`limit=48` divides evenly into rows of 2, 3, 4 and 6 cards (API max is 50).

## Layout

- **Filter bar:** search input (submits on Enter, or after 400 ms of no typing), Genre select (from `GET /genres`, cached for 1 h), year input, sort select ("Top rated", "Newest added", "Release year"), and an order toggle. On mobile it folds behind a "Filters" button that opens a sheet. Active filters show as removable Chips. A Keyword shows as a Chip only (it is set by clicking a Keyword on a Movie page).
- **Result count:** "128 Movies" (`meta.total`).
- **Grid of MovieCards:** poster (or PosterPlaceholder), title, year, Certification, CommunityRatingBadge. The whole card links to `/movies/[id]`.
- **Pagination** at the bottom: previous / next plus page numbers, with `aria-current` on the current page.
- **More from TMDB** (title search on page 1, no other filter; [SPEC-add-from-tmdb.md](../../SPEC-add-from-tmdb.md)): under the grid, in its own `<Suspense>`. A Member sees up to 10 TMDB matches, each a link into Lumen or an "Add to Lumen" button (Server Action, then the Movie page, errors as toasts); a Guest sees "Sign in to add films from TMDB" and a Sign in link that returns to the search. When Lumen found nothing, the section replaces the empty state ("Not in Lumen yet. Here's what TMDB has:"). Hidden when TMDB has nothing or the API answers 503.

## Rules

1. Changing any filter or sort resets `page` to 1. Paging keeps the filters.
2. Filters update the URL with `router.push`, so every change is one Back step.
3. A `page` past the last page → the empty state with "Go to page 1".
4. The search input shows the current `q` after a reload.
5. The page is a Server Component with `revalidate: 60`. The filter bar is the only Client Component.

## States

| State | What shows |
|---|---|
| Loading | `loading.tsx`: 12 Skeleton cards, filter bar visible |
| Empty (with filters) | EmptyState "No Movies match these filters" + "Clear filters" |
| Empty (no filters) | EmptyState "The catalogue is empty" + a hint to run the seed or the Import (local dev) |
| Error | `error.tsx` + "Try again" |
| Filled | grid + Pagination |

## Success Criteria

- [ ] `/movies?page=2` shows the second 48 Movies; Back returns to page 1
- [ ] Choosing a Genre → URL has `genreId`, `page` resets to 1, only that Genre's Movies show
- [ ] Copying the URL into a new tab shows the same results and the same filter values
- [ ] `/movies?page=abc&sort=foo` shows page 1 sorted by newest (no error page)
- [ ] No matches → "No Movies match these filters" and a working "Clear filters"
- [ ] A Movie with no Reviews shows "No ratings yet"; a Movie without a poster shows PosterPlaceholder
- [ ] At 390 px the filters open in a sheet, and every control works by keyboard

## Out of Scope

Infinite scroll, filtering by several Genres at once, People search, autocomplete, saving filters, a list/grid toggle.
