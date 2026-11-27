# Spec: Where to watch and My Services (V3)

Delta to [SPEC-catalogue.md](./SPEC-catalogue.md) and [SPEC-library.md](./SPEC-library.md). Agreed with Palm on 2026-11-27. Where the data comes from: [SPEC-tmdb-import.md → V3](./SPEC-tmdb-import.md). Words: **Streaming Service**, **Streaming Link**, **Access**, **My Services** ([GLOSSARY.md](./GLOSSARY.md)).

## Objective

On a Movie page, the family sees **which apps have it in Thailand and how** (included in the subscription, free, rent or buy), and one tap opens a search for it in that app. Each **Member** marks the apps the household has (**My Services**: Netflix and YouTube at Palm's home), and Browse can show only Movies that are **ready to watch** on them.

SPEC-catalogue's Out of Scope listed "per-country streaming"; this spec brings in **Thailand only**.

## Data model change (one migration with the Thai fields of SPEC-web-i18n)

```prisma
enum Access {
  INCLUDED // part of the subscription (TMDB "flatrate")
  FREE     // free, maybe with ads (TMDB "free" + "ads")
  RENT
  BUY
}

model StreamingService {
  // …unchanged fields…
  tmdbProviderId Int?    @unique // TMDB watch-provider id; null for services an Admin added
  searchUrl      String?         // https template with {query}, e.g. https://www.netflix.com/search?q={query}
  members        MyService[]
}

model StreamingLink {
  movieId   Int
  serviceId Int
  access    Access  @default(INCLUDED)
  url       String
  imported  Boolean @default(false) // written by the Import; replaced on every Import
  // …relations unchanged…
  @@id([movieId, serviceId, access]) // was [movieId, serviceId]
}

model Movie {
  // …
  streamingCheckedAt DateTime? // when the Import last read TMDB's watch providers for this Movie
}

// "My Services": the Streaming Services a Member has.
model MyService {
  userId    Int
  serviceId Int
  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  service   StreamingService @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  @@id([userId, serviceId])
}
```

- Existing links become `access = INCLUDED`, `imported = false` (the defaults), so nothing is lost.
- The seed fills `searchUrl` for the services it creates (table below).

### Search URL templates (seed)

| Service | `searchUrl` |
|---|---|
| Netflix | `https://www.netflix.com/search?q={query}` |
| YouTube | `https://www.youtube.com/results?search_query={query}` |
| Prime Video | `https://www.primevideo.com/search?phrase={query}` |
| Disney+ Hotstar | `https://www.hotstar.com/th/explore?search_query={query}` |
| Apple TV | `https://tv.apple.com/th/search?term={query}` |
| Google Play Movies | `https://play.google.com/store/search?q={query}&c=movies` |

Any other service has `searchUrl = null`, so its links open TMDB's "where to watch" page for that Movie. An Admin can set a template later (`PATCH /streaming-services/:id`). The builder checks each template against the real site; a template that doesn't land on a search page is left `null`.

## API

| Method | Path | Auth | Change |
|---|---|---|---|
| GET | `/movies/:id` | G | `streamingLinks[]` gains `access`; the list is sorted Included → Free → Rent → Buy, then by service name. New `streamingCheckedAt` (ISO or `null`). |
| GET | `/movies` | G | New query `serviceIds=8,192` (up to 20 ids): only Movies with an **Included or Free** link on one of them ("ready to watch"). Combines with the other filters. |
| GET | `/streaming-services` | G | gains `searchUrl` |
| POST / PATCH | `/streaming-services` (`/:id`) | A | body gains optional `searchUrl` (https, must contain `{query}`) |
| PUT | `/movies/:id/streaming-links/:serviceId` | A | body gains optional `access` (default `INCLUDED`); the link is written with `imported = false` |
| DELETE | `/movies/:id/streaming-links/:serviceId` | A | new optional query `access`; without it, every link of that service on the Movie is removed |
| GET | `/me/services` | M | `{ data: [{ id, name, logoUrl }] }`, sorted by name |
| PUT | `/me/services` | M | body `{ serviceIds: number[] }` (0–20, unique) replaces the Member's My Services; unknown id → 400. Returns the new list. |

`tmdbProviderId` and `imported` stay out of responses (like `tmdbId`). `openapi.json` and the web types are regenerated.

## Web

### Movie page → "Where to watch" (SPEC-web-movie rule 3, extended)

- Groups by Access, each a row of service logos with the name under it: **Included**, **Free**, **Rent or buy** (Rent and Buy share a row; a service that offers both shows once, labelled "Rent · Buy").
- A service in the Member's My Services gets a gold ring and sorts first in its row.
- Each logo is a link (`target="_blank"`, `rel="noopener noreferrer"`) named "Search for <title> on <service>".
- Under the rows: "Updated <date> · Data from JustWatch" (`streamingCheckedAt`). No `streamingCheckedAt` and only Admin links → no line.
- No links → the section is hidden (as today).

### My Services (Member only)

- **Where:** a "My apps" card on the Member's library pages (`/me/...`): every Streaming Service as a toggle chip with its logo; changes save at once (optimistic, toast on error).
- **Browse:** a "Ready to watch on my apps" switch next to the Genre filter. On → `serviceIds=<My Services>` is added to the query and kept in the URL (`?ready=1`). Guests and Members with no My Services don't see the switch.
- **Home:** for a Member with My Services, one more row, "Ready to watch tonight": Movies from their Watchlist with an Included or Free link on My Services (up to 12). Hidden when empty.

## Rules

1. Only the Import writes `imported` links; Admin endpoints always write `imported = false`.
2. "Ready to watch" means an **Included or Free** link. Rent and Buy never count, even on My Services (YouTube Premium removes ads; it does not include films).
3. A Member's My Services are private: only `/me/services` reads them.
4. Deleting a Streaming Service deletes its links and removes it from every My Services (cascade).

## Success Criteria

- [ ] An Admin link on a Movie survives an Import that rewrites the imported links
- [ ] `GET /movies/:id` lists links sorted Included → Free → Rent → Buy, each with `access`
- [ ] `GET /movies?serviceIds=8` returns only Movies with an Included or Free link on service 8; a Rent-only Movie is not in it
- [ ] `PUT /me/services` replaces the list; an unknown id → 400; a Guest → 401
- [ ] Another Member's My Services can't be read
- [ ] The Movie page shows the groups, rings the Member's apps, and every link has an accessible name and opens a new tab
- [ ] "Data from JustWatch" is shown wherever imported streaming data is shown
- [ ] Browse "Ready to watch on my apps" survives a reload (`?ready=1`)
- [ ] Every existing unit, e2e and web test stays green

## Out of Scope

Countries other than Thailand, deep links straight into a Movie inside an app, prices, notifications when a Movie arrives on a service, sharing one My Services list across a household (each Member sets their own).
