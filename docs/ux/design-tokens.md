# Design tokens + component inventory: ReelRate Web

T4 of [tasks/web-todo.md](../../tasks/web-todo.md). This is a **starting point** for Palm's Figma design system (T6): change anything, but re-check contrast if you change a colour. Once T6 is final, Figma is the source of truth, and T13 copies its values into CSS variables (the names below map 1:1 to Figma variables and shadcn's CSS variables).

Look: a dark cinema feel by default, with posters as the colour. One warm accent (amber/gold) for ratings, primary actions and focus. Its own look; IMDb's layout is a reference only, never its yellow, logo or type.

## 1. Colour

### Tokens

| Token | Use | Dark (default) | Light |
|---|---|---|---|
| `bg` | page background | `#0E0F13` | `#FAF8F4` |
| `surface` | cards, header, sheets | `#171920` | `#FFFFFF` |
| `raised` | hover rows, inputs, chips | `#20232C` | `#F1EEE7` |
| `border` | dividers (decorative) | `#2E323D` | `#DCD6CA` |
| `border-input` | input and toggle outlines | `#6B7080` | `#8A8478` |
| `text` | body and headings | `#F3F1EC` | `#16171C` |
| `text-muted` | meta lines, captions, placeholders | `#A3A7B3` | `#5B5F6B` |
| `accent` | primary button fill, rating badge fill | `#F2B544` | `#E8A93A` |
| `on-accent` | text/icons on `accent` | `#1A1306` | `#1A1306` |
| `accent-text` | links, selected Score, active nav | `#F2B544` | `#8A5A00` |
| `focus` | focus ring (2 px + 2 px offset) | `#F2B544` | `#8A5A00` |
| `danger` | errors, Delete | `#F87171` | `#B42318` |
| `success` | "Review saved", ✓ states | `#4ADE80` | `#166534` |

### Contrast (WCAG 2.2, computed)

Needed: **4.5:1** for normal text, **3:1** for large text and for UI parts that identify a control (input borders, focus ring).

| Pair | Dark | Light | Passes |
|---|---|---|---|
| `text` on `bg` / `surface` / `raised` | 16.97 / 15.55 / 13.90 | 16.87 / 17.90 / 15.45 | AA text |
| `text-muted` on `bg` / `surface` / `raised` | 7.97 / 7.30 / 6.53 | 6.01 / 6.38 / 5.50 | AA text |
| `accent-text` on `bg` / `surface` / `raised` | 10.46 / 9.59 / 8.57 | 5.59 / 5.93 / 5.12 | AA text |
| `on-accent` on `accent` | 10.06 | 8.92 | AA text |
| `danger` on `bg` / `surface` / `raised` | 6.92 / 6.35 / 5.67 | 6.20 / 6.57 / 5.67 | AA text |
| `success` on `bg` / `raised` | 10.99 / 9.01 | 6.72 / 6.15 | AA text |
| `border-input` on `bg` / `surface` | 3.88 / 3.56 | 3.50 / 3.72 | 3:1 UI |
| `focus` on `bg` / `surface` | 10.46 / 9.59 | 5.59 / 5.93 | 3:1 UI |
| `border` on `bg` | 1.50 | 1.36 | decorative only, never the only sign of a control |

Rules that come out of the numbers:
- In light mode, **`accent` is a fill, never text**: amber on a light background is only 1.95:1. Text and links use `accent-text`.
- Never put `text-muted` on an image. Text over posters sits on a scrim (`bg` at 80% opacity) or below the image.

### Poster placeholder palette

For Movies with no poster: a gradient from one base colour to `bg`. The colour is picked by a hash of the Movie's first Genre (the same Genre always gets the same colour), with the title in `text` on top.

| Base | `text` on it |
|---|---|
| `#3B2F5C` violet | 10.65 |
| `#1F4E5A` teal | 8.10 |
| `#5C2E2E` wine | 9.87 |
| `#2F4A2B` moss | 8.71 |
| `#4A3A1C` bronze | 9.72 |
| `#233A5E` navy | 10.12 |

The same palette is used in both themes (the placeholder is "artwork", like a real poster).

## 2. Typography

- **Headings:** a condensed or display grotesque with character, e.g. *Archivo* (variable, width 75–100) or *Bricolage Grotesque*.
- **Body / UI:** *Inter* or *Geist*.
- Both are on Google Fonts, loaded with `next/font` (self-hosted, no layout shift). Palm picks the final pair in Figma.

| Token | Size / line height (390 → 1440) | Weight | Use |
|---|---|---|---|
| `display` | 32/36 → 56/60 | 700 | Movie title in the hero |
| `h1` | 28/32 → 40/44 | 700 | page titles |
| `h2` | 22/28 → 28/34 | 650 | section headings (Cast, Reviews) |
| `h3` | 18/24 → 20/26 | 600 | card titles, Person names |
| `body` | 16/24 | 400 | text, synopsis, Comments |
| `body-sm` | 14/20 | 400 | meta lines (year · Certification · runtime) |
| `caption` | 12/16 | 500 | badges, counters, footer notice |
| `score` | 20/24 tabular figures | 700 | Community Rating number |

Body text is never below 16 px on mobile (iOS zooms inputs under 16 px).

## 3. Spacing, radius, elevation, motion

- **Spacing scale (4 px base):** `0.5`=2 · `1`=4 · `2`=8 · `3`=12 · `4`=16 · `6`=24 · `8`=32 · `12`=48 · `16`=64 (Tailwind's default scale, so no custom config).
- **Page gutter:** 16 (390) · 24 (768) · 32 (1440). **Max content width:** 1280.
- **Grid:** 2 columns at 390, 3 at 640, 4 at 1024, 6 at 1280 (24 Movies per Browse page fill every layout).
- **Radius:** `sm` 6 (chips, inputs) · `md` 10 (buttons, cards) · `lg` 16 (sheets, dialogs) · `full` (avatars, Score pills). Posters keep a 2:3 ratio with `sm` corners.
- **Elevation (dark):** surfaces get lighter instead of using shadows (`bg` → `surface` → `raised`). Light mode adds one shadow for dialogs and sheets: `0 8px 24px rgb(0 0 0 / 0.12)`.
- **Motion:** 150 ms for hover and press, 200 ms for sheets and dialogs, ease-out. Every motion respects `prefers-reduced-motion` (it becomes an instant change).

## 4. Breakpoints

Tailwind's defaults: `sm 640` · `md 768` · `lg 1024` · `xl 1280`. Designed frames: **390** and **1440**. 768 is checked in code, not designed.

## 5. Component inventory

Every component needs the states listed. Every interactive one also needs **focus-visible** (the `focus` ring) and works at a **44×44 px** touch target on mobile.

| Component | Variants | States | Notes |
|---|---|---|---|
| **Button** | primary (`accent` fill), secondary (`raised`), ghost, danger · sizes sm / md | default, hover, pressed, focus, disabled, pending (spinner, label kept) | an icon-only button needs an `aria-label` |
| **ToggleButton** | Watchlist, Watched | off ("+ Watchlist"), on ("✓ In Watchlist"), disabled-loading | `aria-pressed`; the label changes with the state, not just the colour |
| **Input / Textarea** | text, email, password (show/hide), search | default, hover, focus, error (message below, `danger`), disabled | label always visible (no placeholder-only labels); Textarea has a counter |
| **Select** | Genre, sort | default, open, focus, disabled | shadcn Select |
| **Chip** | Genre, Keyword, active filter (with ×) | default, hover, focus | as links: Genre → Browse filtered |
| **MovieCard** | grid, row (Home), list item (My Reviews) | default, hover (poster lifts slightly), focus, Skeleton | poster 2:3, title (2 lines max), year, CommunityRatingBadge |
| **PosterPlaceholder** | sm / md / lg | — | gradient + title; `alt=""` when the title is shown next to it |
| **CommunityRatingBadge** | sm (cards), lg (hero) | rated ("★ 8.7" + "5 Reviews" on lg), unrated ("No ratings yet") | the star is decorative; the text says "8.7 out of 10" for screen readers |
| **ScorePicker** | interactive, read-only (shows a Score) | none picked, hover, picked, focus, disabled (Guest) | radio group 1–10; one row, wraps to 2×5 under 360 px |
| **ReviewItem** | public, own ("Your Review" with Edit / Delete) | default, clamped (Read more), Skeleton | Display Name, Score pill, date, "edited" |
| **CreditRow** | Cast (with character), crew | default, hover, focus | photo or initials, name → Person |
| **FilmographyItem** | — | default, hover | poster thumbnail, title, year, "as …" |
| **Pagination** | full (desktop), compact (mobile: Prev · 2 / 9 · Next) | current, hover, disabled ends | `aria-current="page"` |
| **EmptyState** | with action, without | — | icon, one line, one action |
| **Skeleton** | card, row, text line, hero | pulse (none with reduced motion) | |
| **Toast** | success, error | enter / exit | `aria-live="polite"`; auto-hide after 5 s; error toasts stay until closed. Success = `bg` text on `text` fill; error = `surface` text on `danger` fill (6.35 dark / 6.57 light). Never `on-accent` on `danger`: 2.8:1 in light fails AA (found in the T6 light check) |
| **Dialog** | confirm (Delete Review) | open, focus trapped | the destructive button uses `danger`; Cancel is focused first |
| **Sheet** | filters (mobile), menu (mobile) | open, closed | from the bottom (filters) / side (menu) |
| **Header** | Guest, Member · mobile, desktop | search open / closed | Display Name menu: My Watchlist, My Watched, My Reviews, Sign out |
| **Footer** | — | — | TMDB logo + notice (`caption`), About link |
| **MovieRow** (Home) | — | default, scroll arrows (desktop), error ("Couldn't load this row" + Retry) | heading + "See all" |
| **TrailerEmbed** | — | thumbnail + play button, playing | iframe loads only after a click |

## 6. Hand-off checklist for T6

- [ ] Figma variables: one collection with modes **Dark** and **Light**, named as in §1
- [ ] Text styles named as in §2
- [ ] Every component in §5 is built only from variables (no hard-coded hex)
- [ ] Every interactive component has the focus-visible state
- [ ] Contrast re-checked for any colour changed from this doc
