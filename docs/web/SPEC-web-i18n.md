# Spec: Thai and English (V3)

Agreed with Palm on 2026-11-27: Palm's family uses Lumen at home, mostly in Thai. Why locale URLs: [ADR 0004](../adr/0004-locale-in-the-url.md). Thai words: [GLOSSARY.md → Thai](../../GLOSSARY.md). Where the Thai movie text comes from: [SPEC-tmdb-import.md → V3](../../SPEC-tmdb-import.md).

SPEC-catalogue's Out of Scope listed "multiple languages"; this spec brings in **Thai** beside English.

## Objective

Every page reads naturally in Thai or English. A Thai phone opens Lumen in Thai with no setup, anyone can switch with one tap, and the choice sticks on that device. Movie titles, synopses and Genres are in Thai when TMDB has a Thai version.

## Languages and URLs

- `en` (default) and `th`, with [next-intl](https://next-intl.dev) (new dependency, approved).
- **English URLs don't change** (`/movies/42`); Thai pages live under `/th` (`/th/movies/42`). `localePrefix: "as-needed"`.
- **First visit:** the proxy picks the language from `Accept-Language` and redirects a Thai browser from `/…` to `/th/…`.
- **Switching:** a "ไทย" / "EN" button in the header (it shows the *other* language) goes to the same page in that language and stores `NEXT_LOCALE` (1 year), so the proxy never overrides the choice again.
- The proxy keeps refreshing the session exactly as before (`handleSession` and next-intl's middleware are composed; the session cookies are path `/`, so they work under `/th`).
- `<html lang>` is `en` or `th`. Each page's `alternates.languages` links the other language.

## What is translated

| Part | How |
|---|---|
| UI text (buttons, headings, labels, empty and error states, toasts, aria-labels, page titles, the About page) | message files `web/messages/en.json` and `th.json`, namespaced by component; typed keys (a missing key is a type error) |
| Movie title and synopsis | `titleTh` / `synopsisTh` when the language is Thai and the value exists, otherwise the English one |
| Genre names | `nameTh`, otherwise `name` |
| People's names, characters, Keywords, Trailer titles | not translated (as TMDB gives them) |
| Reviews and Comments | as the Member wrote them |
| "Lumen", the slogan "Lights. Camera. Your take.", the brand intro | stay English (brand) |
| API error messages | the web maps the ones it knows (wrong email or password, email already used, Display Name taken, password too short, Review too long, rate limited, not found) to message keys; anything else shows "มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง" / "Something went wrong. Try again." The API is unchanged. |

- **Movie page in Thai:** the Thai title is the h1 and the English title sits under it, smaller, when they differ (people search apps in English).
- **Dates:** Thai month names with **Christian-era years** (`th-TH-u-ca-gregory`: "27 พ.ย. 2026"), because film years are always given that way. Numbers and Scores keep Western digits.
- **Thai text never uses the Archivo/Inter look-alikes:** IBM Plex Sans Thai (400, 500, 600, 700) via `next/font`, placed after Inter and Archivo in both font stacks, so Latin letters keep today's look and Thai letters get Plex. Under `:lang(th)`, body text gets `line-height` ≥ 1.6 and headings ≥ 1.35, so vowels and tone marks above and below the line are never clipped.

## API delta (same migration as SPEC-where-to-watch)

```prisma
model Movie { /* … */ titleTh String?  synopsisTh String? }
model Genre { /* … */ nameTh  String? }
```

- Every Movie shape in responses (list item, page, Watchlist, Watched, Reviews' Movie, Person's Credits) gains `titleTh`; the Movie page also gains `synopsisTh`. Every Genre gains `nameTh`.
- `GET /movies?q=` also matches `titleTh` (case-insensitive, same as `title`).
- Admin Movie create/update accept optional `titleTh` and `synopsisTh`; Genre create/update accept optional `nameTh`.

## Rendering and caching

- Routes move under `app/[locale]/`; `generateStaticParams` returns both languages and `setRequestLocale` is called in every layout and page, so `/` and `/th` are both partial prerenders as today.
- `'use cache'` functions that render text take the language as an argument (part of the cache key); data functions stay language-free (the API returns both languages, the component picks).
- Client components get only the namespaces they use.

## Tests

- **Unit:** the pick helpers (`movieTitle`, `movieSynopsis`, `genreName`: Thai when present, English otherwise); the API-error mapper; the date formatter in both languages; a check that `th.json` and `en.json` have exactly the same keys.
- **Components:** existing tests keep passing with an English provider (a shared `renderWithIntl` helper); a few key components (header switch, Movie page heading, Where to watch) also render in Thai.
- **Playwright:** a browser with `Accept-Language: th` opening `/` lands on `/th` and sees Thai navigation; the switch goes to the same page in English and stays there after reload; axe passes on `/th` and `/th/movies/:id` (desktop and mobile).

## Success Criteria

- [ ] A Thai browser lands on `/th` on its first visit; an English one stays on `/`
- [ ] The switch keeps the current page and the choice survives a reload and a new visit
- [ ] No English UI text is left on any Thai page (checked page by page, including empty, error and signed-in states)
- [ ] A Movie with a Thai title shows it in Thai, with the English title under it; one without shows English only
- [ ] Browse search finds a Movie by its Thai title
- [ ] Thai text renders in IBM Plex Sans Thai with no clipped marks at 390 px and 1440 px
- [ ] Session refresh still works on `/th` pages (sign in, wait for the access token to expire, keep browsing)
- [ ] axe finds no serious or critical violations on the Thai pages
- [ ] `en.json` and `th.json` have the same keys

## Out of Scope

Languages other than Thai and English, translating People's names or Keywords, Buddhist-era years, a language field on the Member's account (the choice is per device), translating Reviews.
