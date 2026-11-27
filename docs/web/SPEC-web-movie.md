# Spec: web Movie page (`/movies/[id]`)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: `GET /movies/:id`, `GET /movies/:id/credits` in [SPEC-catalogue.md](../../SPEC-catalogue.md); `GET /movies/:id/reviews` in [SPEC-reviews.md](../../SPEC-reviews.md). Task: T20. The personal parts (Watchlist/Watched buttons, "Your Review") are in [SPEC-web-library.md](./SPEC-web-library.md) and [SPEC-web-reviews.md](./SPEC-web-reviews.md).

## Objective

One page tells you everything about a **Movie**: what it is, who made it, how the community rates it, where to watch it, and what **Members** wrote. The page is the same for everyone (cached). Personal parts load on top of it for a **Member**.

## API calls (in parallel, `revalidate: 60`)

1. `GET /movies/:id`: the page (title, year, Certification, runtime, synopsis, poster, Genres, Keywords, directors, writers, stars, Trailers, Photos, Community Rating, Streaming Links)
2. `GET /movies/:id/credits`: the full Cast for the Cast section
3. `GET /movies/:id/reviews?page=<reviewsPage>&limit=10`: the Review list (rendered by the reviews area)

## Sections, top to bottom

1. **Hero:** poster (or PosterPlaceholder), title, `releaseYear · Certification · 2h 28m`, Genre Chips (link to `/movies?genreId=`), CommunityRatingBadge ("8.7 / 10 · 5 Reviews" or "No ratings yet"). The library buttons slot in here.
2. **Overview:** synopsis; "Director(s)", "Writer(s)" and "Stars" rows, each name linking to `/people/[id]`.
3. **Where to watch:** Streaming Links as service logos or names (open in a new tab, `rel="noopener noreferrer"`). The section is hidden when there are none.
4. **Trailers:** the first Trailer as a click-to-play YouTube embed (`youtube-nocookie.com`, loaded only after a click), showing the video's cover and title until then; further ones as links. The cover (`i.ytimg.com/vi/<id>/maxresdefault.jpg`, or `hqdefault.jpg` when a video has no HD one) is fetched by the Next image optimizer, so the browser itself never calls YouTube before play.
5. **Photos:** a horizontal strip, opening a simple viewer. Hidden when empty.
6. **Cast:** CreditRows (photo, name → Person page, character) in billing order. The first 10 show, with "Show all" expanding the rest.
7. **Keywords:** Chips linking to `/movies?keywordId=`.
8. **Reviews:** "Your Review" for a Member, then the public Review list (reviews spec).

## Rules

1. `[id]` that isn't a positive integer → `notFound()` without calling the API. An API 404 → `notFound()`.
2. The page never reads cookies (it stays cacheable). Personal parts are Client Components that fetch `/api/me/movies/[id]` after the page loads.
3. Runtime is formatted as `2h 28m`; a missing runtime, synopsis or Certification `NOT_RATED` is simply left out (no "N/A" text).
4. `<title>`: `Inception (2010) · ReelRate`.
5. The YouTube iframe is never loaded before the visitor clicks play (privacy + speed).

## States

| State | What shows |
|---|---|
| Loading | `loading.tsx`: Skeletons for the hero and the overview |
| Not found | designed 404 with a link to Browse |
| Error | `error.tsx` |
| Missing data | the related section is hidden (no Trailers, Photos, Streaming Links or Keywords) |

## Success Criteria

- [ ] `/movies/abc` and `/movies/999999` → the 404 page
- [ ] A Movie with Reviews shows "8.7 / 10 · 5 Reviews"; one with none shows "No ratings yet"
- [ ] The Cast shows in billing order; "Show all" reveals the rest
- [ ] Every Person name links to their Person page; every Genre and Keyword links to a filtered Browse
- [ ] No YouTube request happens before play is clicked
- [ ] A Movie with no Trailers, Photos or Streaming Links shows no empty headings for them
- [ ] The HTML for a Guest and a Member is identical (personal parts arrive client-side)

## Out of Scope

"View on TMDB" link (open question in the Import spec), user lists other than Watchlist/Watched, share buttons, Trivia, Popularity rank, similar Movies.
