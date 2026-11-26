# Spec: web library (Watchlist, Watched)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: [SPEC-library.md](../../SPEC-library.md). Tasks: T21–T22.

## Objective

On any Movie page, a **Member** can add a Movie to their **Watchlist** or mark it **Watched** with one tap, and see both lists on their own pages. A **Guest** who taps is asked to **Sign in** first.

## API calls

| Where | Call |
|---|---|
| Movie page, buttons (client) | `GET /api/me/movies/[id]` route handler → `GET /me/movies/:id` → `{ inWatchlist, watched, myReview }` |
| Toggle Watchlist | Server Action → `PUT` / `DELETE /me/watchlist/:movieId` |
| Toggle Watched | Server Action → `PUT` / `DELETE /me/watched/:movieId` |
| `/me/watchlist` | `GET /me/watchlist?page=&limit=24` (no cache) |
| `/me/watched` | `GET /me/watched?page=&limit=24` (no cache) |

The route handler returns `204` for a Guest (no session) instead of calling the API, so the buttons render in their Guest state.

## The buttons (Movie page hero)

- **"+ Watchlist" / "✓ In Watchlist"** and **"Mark Watched" / "✓ Watched"**: toggle buttons with `aria-pressed`.
- While `/api/me/movies/[id]` is loading: both buttons show disabled at their final size (no layout shift).
- **Optimistic:** the pressed state flips straight away. If the action fails, it flips back and a toast says "Couldn't update your Watchlist. Try again."
- A 401 from the action → `/sign-in?returnTo=/movies/[id]`.
- **Guest** tap → `/sign-in?returnTo=/movies/[id]`. The action is **not** done after Sign in (decided in planning).
- The same `GET /api/me/movies/[id]` result also feeds "Your Review" (reviews spec), so the page makes one personal call, not two.

## The list pages

`/me/watchlist` and `/me/watched`: page title, count (`meta.total`), a grid of MovieCards (as on Browse) each with a "Remove" button, and Pagination. Watchlist is sorted newest added first, Watched newest watched first (API order).

- Remove is optimistic: the card fades out, and comes back with a toast if the call fails.
- Removing the last card on a page past page 1 goes to the previous page.

## Rules

1. Watchlist and Watched are independent: marking Watched leaves the Movie in the Watchlist (V1 rule). The UI never removes one when the other changes.
2. Saving a Review marks the Movie Watched at the API. After a Review save, the buttons re-read `/api/me/movies/[id]`, so "✓ Watched" appears without a reload.
3. Fast double clicks are fine: PUT and DELETE are idempotent, and the button shows the state of the **last** click.
4. Both pages are Member-only (`/me/*` redirect in the session spec).

## States

| State | List pages |
|---|---|
| Loading | Skeleton grid |
| Empty | EmptyState: "Your Watchlist is empty" / "Nothing marked Watched yet" + "Browse Movies" |
| Error | `error.tsx` |
| Filled | grid + Pagination |

## Success Criteria

- [ ] A Member taps "+ Watchlist" → "✓ In Watchlist" at once, and the Movie appears on `/me/watchlist`
- [ ] A failed toggle flips the button back and shows a toast (component test with a failing action)
- [ ] A Guest tapping either button → Sign in → back on the same Movie, with nothing added
- [ ] Marking Watched keeps the Movie in the Watchlist
- [ ] After saving a Review, "✓ Watched" shows without a reload
- [ ] Removing a Movie on `/me/watched` removes the card without a full reload
- [ ] Empty lists show their EmptyState with a link to Browse
- [ ] Buttons expose `aria-pressed` and work by keyboard

## Out of Scope

Custom lists, reordering, notes on Watchlist items, a watch date picker, public or shared lists, bulk actions.
