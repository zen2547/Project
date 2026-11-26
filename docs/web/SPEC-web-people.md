# Spec: web Person page (`/people/[id]`)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: `GET /people/:id` in [SPEC-catalogue.md](../../SPEC-catalogue.md). Task: T25.

## Objective

From any name on a Movie page, anyone can open that **Person**'s page and see who they are and every **Movie** they have a **Credit** on, grouped by what they did.

## API call

`GET /people/:id` (`revalidate: 60`): `name`, `bio`, `photoUrl`, `birthDate`, and the filmography (each Credit with its role, character, and the Movie's id, title, year and poster).

## Layout

1. **Header:** photo (or a placeholder with initials), name, "Born 11 November 1974" (when known).
2. **Bio:** clamped to 5 lines with "Read more". Hidden when empty.
3. **Filmography:** one section per role that has Credits, in the order **Director → Writer → Cast**. Each entry: poster thumbnail, Movie title (link) and year; for Cast, also "as Cobb". Newest year first inside each section.

## Rules

1. `[id]` that isn't a positive integer, or an API 404 → `notFound()`.
2. Someone with Credits in several roles on one Movie (directed **and** wrote) appears in **each** of those sections.
3. Dates are formatted in English (`11 November 1974`); no age is calculated (no "today" in a cached page).
4. `<title>`: `Christopher Nolan · ReelRate`.

## States

| State | What shows |
|---|---|
| Loading | Skeleton header + Skeleton rows |
| Not found | 404 page |
| No Credits | "No Movies in the catalogue yet" under the header |
| Missing photo / bio / birth date | placeholder / section hidden / line hidden |

## Success Criteria

- [ ] A Person who directed and wrote the same Movie shows it under both Director and Writer
- [ ] Cast entries show the character ("as Cobb")
- [ ] Entries inside each section are newest first
- [ ] `/people/abc` and an unknown id → the 404 page
- [ ] A Person without a photo shows an initials placeholder with `alt=""` and their name as text

## Out of Scope

A People search page, "Known for" highlights, awards, age, social links, photos galleries.
