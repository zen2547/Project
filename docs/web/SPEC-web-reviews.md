# Spec: web Reviews

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: [SPEC-reviews.md](../../SPEC-reviews.md). Tasks: T23–T24 (the public list ships with the Movie page in T20).

## Objective

Anyone can read a **Movie**'s **Reviews**. A **Member** writes, edits or deletes their own **Review** (a **Score** 1–10 and an optional **Comment**) inside the Movie page, sees the **Community Rating** change straight away, and finds all their Reviews on `/me/reviews`.

## API calls

| Where | Call |
|---|---|
| Review list (server, cached 60 s) | `GET /movies/:id/reviews?page=<reviewsPage>&limit=10` |
| "Your Review" pre-fill (client) | `myReview` from `GET /api/me/movies/[id]` (shared with the library buttons) |
| Save | `saveReview` Server Action → `PUT /movies/:id/review { score, comment? }` |
| Delete | `deleteReview` Server Action → `DELETE /movies/:id/review` |
| `/me/reviews` | `GET /me/reviews?page=&limit=20` (no cache) |

## "Your Review" (Movie page, above the list)

- **Guest:** a card "Rate this Movie" with a disabled ScorePicker and a "Sign in to write a Review" button (returnTo the Movie).
- **Member without a Review:** ScorePicker + Comment textarea + "Post Review".
- **Member with a Review:** shows their Score and Comment with "Edit" and "Delete". "Edit" opens the same form pre-filled; the button reads "Save changes".
- **ScorePicker:** 10 options in a radio group (`role="radiogroup"`). Arrow keys move, and each option is announced as "Score 7 of 10". On mobile it is one row of 10 tap targets, each ≥ 32 px wide, wrapping to 2 rows of 5 below 360 px.
- **Comment:** optional; a live counter "1 820 / 2000"; the counter warns from 1 900 on, and the Post button is blocked past 2000.
- **Delete:** a confirm dialog "Delete your Review? Your Score will be removed from the Community Rating." → `deleteReview`.

## After a save or a delete

1. The action calls `revalidatePath('/movies/[id]')`, so the page re-renders with the new Community Rating and the list.
2. The library buttons re-read personal state ("✓ Watched" appears after a save).
3. Focus moves to the "Your Review" heading, and an `aria-live` message says "Review saved" / "Review deleted".

## Review list (public)

Each Review: author **Display Name**, Score badge, Comment (or no text if empty), date ("12 Nov 2026"; "edited" when `updatedAt` ≠ `createdAt`). Newest first. Pagination through `?reviewsPage=` (the URL keeps the place). Comments longer than 6 lines are clamped, with "Read more".

## `/me/reviews`

A list of the Member's Reviews: poster thumbnail, Movie title + year (link to the Movie page), Score, Comment, date. Newest first, with Pagination. Editing happens on the Movie page (each row links there).

## Rules

1. Score is required: "Post Review" is disabled until one is picked. The Comment is trimmed, and an empty one is sent as no comment.
2. Form validation mirrors the API (Zod: score 1–10 integer, comment ≤ 2000). The API's 400 messages are still shown if they come back.
3. A 401 from either action → Sign in with returnTo the Movie. The text being typed is kept in `sessionStorage` (keyed by Movie id) and restored after Sign in. It is cleared on a successful save.
4. Deleting a Review leaves the Movie **Watched** (V1 rule); the UI doesn't change the Watched button.
5. Author info is only the Display Name; no email or profile links.

## States

| State | "Your Review" | Review list | `/me/reviews` |
|---|---|---|---|
| Loading | Skeleton the size of the form | Skeleton rows | Skeleton rows |
| Empty | form (Member) / Sign in card (Guest) | "No Reviews yet. Be the first." | EmptyState + "Browse Movies" |
| Pending | button spinner, form disabled | — | — |
| Error | message above the form; input kept | `error.tsx` section | `error.tsx` |

## Success Criteria

- [ ] A Member posts Score 9 → the Community Rating and the count update without a manual reload, and the Review appears at the top of the list
- [ ] Editing pre-fills the current Score and Comment; saving replaces them (no second Review)
- [ ] Delete asks for confirmation, removes the Review, updates the Community Rating, and leaves "✓ Watched" on
- [ ] Arrow keys change the Score; a screen reader announces "Score 7 of 10"
- [ ] A Comment over 2000 characters can't be posted; the counter shows the limit
- [ ] A Guest sees "Sign in to write a Review", which returns to the same Movie
- [ ] A session that expires mid-typing → Sign in → back on the Movie with the text restored
- [ ] `/me/reviews` lists the Member's Reviews newest first, each linking to its Movie

## Out of Scope

Likes on Reviews, spoiler flags, replies, reporting, sorting the list by Score, filtering by Score, Admin moderation, Review titles.
