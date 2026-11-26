# UX flows: ReelRate Web

T3 of [tasks/web-todo.md](../../tasks/web-todo.md). The input for Figma wireframes (T5). The rules behind each step are in the [web specs](../web/CAPABILITY-MAP-web.md); this doc shows how a person moves through them. Words come from [GLOSSARY.md](../../GLOSSARY.md).

## 1. Sitemap

```mermaid
flowchart TD
  Home["/ Home"] --> Browse["/movies Browse"]
  Home --> Movie
  Browse --> Movie["/movies/[id] Movie page"]
  Movie --> Person["/people/[id] Person page"]
  Person --> Movie
  Movie -- "Genre / Keyword chip" --> Browse

  subgraph Header["Header (every page)"]
    Logo["Logo → /"]
    Search["Search → /movies?q="]
    SignIn["Sign in → /sign-in"]
    MemberMenu["Display Name menu"]
  end
  SignIn --> SignInPage["/sign-in"]
  SignInPage <--> SignUpPage["/sign-up"]
  MemberMenu --> WL["/me/watchlist"]
  MemberMenu --> WD["/me/watched"]
  MemberMenu --> MR["/me/reviews"]
  MemberMenu --> SignOut["Sign out → /"]
  WL --> Movie
  WD --> Movie
  MR --> Movie

  Footer["Footer (every page): TMDB notice, About"] --> About["/about"]
```

**Navigation at 390 px:** Logo · search icon (opens a full-width search field) · menu button (Browse, About, and Sign in or the Member links).
**Navigation at 1440 px:** Logo · Browse · search field · Sign in / Display Name menu.

## 2. Flows

### Flow A: A Guest finds a Movie

```mermaid
flowchart TD
  A1["Opens /"] --> A2{"How?"}
  A2 -- "Taps a card in a row" --> M["Movie page"]
  A2 -- "See all on a row" --> B["Browse, pre-filtered"]
  A2 -- "Types in search, Enter" --> B2["Browse ?q=…"]
  B --> F["Changes Genre / year / sort"]
  B2 --> F
  F --> R{"Any results?"}
  R -- yes --> G["Grid, page 1"] --> P["Next page / taps a card"] --> M
  R -- no --> E["Empty: 'No Movies match these filters'"] --> C["Clear filters"] --> B
  M --> X{"Movie exists?"}
  X -- yes --> MP["Hero, Overview, Cast, Reviews"]
  X -- "no (bad id)" --> NF["404 page → Browse"]
  MP --> PN["Taps a name"] --> PP["Person page"] --> M
```

### Flow B: A Guest presses "+ Watchlist"

```mermaid
flowchart TD
  B1["Guest on /movies/4"] --> B2["Taps + Watchlist"]
  B2 --> B3["/sign-in?returnTo=/movies/4"]
  B3 --> B4{"Has an account?"}
  B4 -- yes --> B5["Email + password → Sign in"]
  B4 -- no --> B6["'Create account' link → /sign-up?returnTo=/movies/4"]
  B6 --> B7["Email, password, Display Name → Create account"]
  B7 -- "409 email taken" --> B8["'Email already in use' under email"] --> B7
  B7 -- "ok (signed in automatically)" --> B9
  B5 -- "401" --> B10["'Invalid email or password', password cleared"] --> B5
  B5 -- ok --> B9["Back on /movies/4, signed in"]
  B9 --> B11["Buttons show real state; nothing added yet"]
  B11 --> B12["Taps + Watchlist → ✓ In Watchlist (instant)"]
  B12 -- "action fails" --> B13["Button flips back + toast"]
```

Design note: after Sign in, the button must **look** pressable again (it wasn't done for them). A short toast "Signed in as Palm" confirms where they are.

### Flow C: A Member writes, edits and deletes a Review

```mermaid
flowchart TD
  C1["Member on /movies/4"] --> C2["'Your Review': picks Score 8, types a Comment"]
  C2 --> C3["Post Review"]
  C3 -- "400" --> C4["Message on the field; text kept"] --> C2
  C3 -- "401 (session gone)" --> C5["Text saved for this Movie → /sign-in?returnTo=/movies/4"]
  C5 --> C6["Signs in → back, Score + text restored"] --> C3
  C3 -- ok --> C7["Community Rating + count update; Review tops the list; ✓ Watched turns on; 'Review saved'"]
  C7 --> C8["Edit → form pre-filled → Save changes"] --> C7
  C7 --> C9["Delete → confirm dialog"]
  C9 -- Cancel --> C7
  C9 -- Delete --> C10["Review gone, rating updated, ✓ Watched stays, empty form again"]
```

### Flow D: The session expires

```mermaid
flowchart TD
  D1["Member comes back after 2 hours (access cookie expired)"] --> D2["proxy.ts: refresh with rr_refresh"]
  D2 -- ok --> D3["New cookies; the page renders signed in. The Member notices nothing"]
  D2 -- "401 (revoked / >30 days idle)" --> D4["Cookies cleared; continue as Guest"]
  D4 --> D5{"Which page?"}
  D5 -- "public page" --> D6["Renders for a Guest; header shows Sign in"]
  D5 -- "/me/*" --> D7["/sign-in?returnTo=/me/watchlist"] --> D8["Signs in → back on the list"]
  D2 -- "API down" --> D9["Cookies kept; the page shows its error state"]
```

## 3. Screen states

Legend: **L** loading · **E** empty · **Err** error · **G/M** what differs for a Guest vs a Member.

| Page | L | E | Err | G / M |
|---|---|---|---|---|
| `/` Home | per row: heading + 6 Skeleton cards | whole catalogue empty: one EmptyState | per row: "Couldn't load this row" + Retry | same for both |
| `/movies` Browse | 24 Skeleton cards, filter bar live | "No Movies match these filters" + Clear filters | `error.tsx` + Try again | same |
| `/movies/[id]` Movie | Skeleton hero + overview; library buttons disabled at full size | sections without data are hidden | 404 page; `error.tsx` | **G:** buttons open Sign in, "Sign in to write a Review" card. **M:** live buttons, "Your Review" form or their Review |
| `/people/[id]` Person | Skeleton header + rows | "No Movies in the catalogue yet" | 404 page; `error.tsx` | same |
| `/sign-in` | button spinner (pending) | empty form | field messages + `aria-live` summary | M is redirected to `returnTo` |
| `/sign-up` | button spinner | empty form | field messages (409 under email) | M is redirected |
| `/me/watchlist` | Skeleton grid | "Your Watchlist is empty" + Browse | `error.tsx` | G → Sign in |
| `/me/watched` | Skeleton grid | "Nothing marked Watched yet" + Browse | `error.tsx` | G → Sign in |
| `/me/reviews` | Skeleton rows | "You haven't written a Review yet" + Browse | `error.tsx` | G → Sign in |
| `/about` | static | — | — | same |
| 404 | — | "We couldn't find that page" + Browse + Home | — | same |

**Small states to design as components** (one frame each in T6): toast (success / error), confirm dialog, button pending, toggle pressed / unpressed / disabled, field with error, Skeleton card / row, EmptyState with action.

## 4. Frames for T5

| Page | 390 | 1440 | Extra variants |
|---|---|---|---|
| Home | ✓ | ✓ | |
| Browse | ✓ (+ filter sheet open) | ✓ | empty result |
| Movie | ✓ Guest, ✓ Member | ✓ Guest, ✓ Member | Member with own Review; delete dialog |
| Person | ✓ | ✓ | |
| Sign in | ✓ | ✓ | error state |
| Sign up | ✓ | ✓ | |
| My Watchlist | ✓ | ✓ | empty |
| My Watched | ✓ | ✓ | |
| My Reviews | ✓ | ✓ | |

That is 20 main frames plus the variants. The mobile menu, toast and Skeletons are shown once and reused.
