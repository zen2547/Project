# Spec: Motion for the Movie page (V3.2)

Agreed with Palm on 2026-11-28 after the preview "Lumen Movie Page Motion" (claude.ai artifact). Libraries Palm installed and approved: `lenis`, `gsap`, `@gsap/react` (GSAP 3.13+, all plugins free, incl. SplitText; ScrollTrigger is the one used here).

## Objective

Opening a film should feel like walking into it: the poster you clicked flies into the Movie page, the film's backdrop opens behind it, and the page scrolls with weight. Everything stays readable and usable without motion, and nothing moves for a visitor who asked for reduced motion.

## 1. Smooth scrolling (whole site)

- A client `SmoothScroll` provider in `app/[locale]/layout.tsx` runs **Lenis** (`duration ≈ 1.15`, exponential ease, `smoothWheel: true`, touch left native) driven by `gsap.ticker`, and calls `ScrollTrigger.update` on Lenis scroll, so ScrollTrigger and Lenis read one position.
- Off when `prefers-reduced-motion: reduce` (and it reacts if that setting changes).
- **Stops** while a Radix dialog, sheet or the mobile menu is open (body scroll lock), and resumes after. Inner scroll areas (sheet content, dropdowns, horizontal rows) get `data-lenis-prevent` where they scroll.
- In-page anchors (`#trailer`, `#reviews`, `#where-to-watch`) scroll through Lenis with an offset for the sticky header (56 px).
- A route change lands at the top immediately (no smooth scroll across pages); back/forward keeps the browser's restored position.

## 2. Movie page backdrop band with parallax

- When the Movie has a Photo (`photos[0]`, TMDB w1280), the page opens with a full-width **backdrop band** (`clamp(320px, 56vh, 520px)` tall) behind the header, fading into the page background at the bottom. The poster and title block overlap its lower edge (as in the preview). Without a Photo the page keeps today's layout. The faint AmbientBackdrop tint stays.
- The backdrop image is `next/image` with `priority` sizing for the band, `alt=""` (decorative).
- **Parallax** (GSAP ScrollTrigger, `scrub`): while the band scrolls out, the image moves down 18% and scales to 1.08, and its brightness drops to 0.55 with a 6 px blur, so the text below takes over.

## 3. Poster tilt

- On devices with a fine pointer (`(hover: hover) and (pointer: fine)`), the Movie page poster tilts in 3D toward the pointer (max ±8° on X, ±7° on Y), lifts 8 px, and a soft gold glint follows the pointer. On leave it settles back. `gsap.quickTo` with `power3.out` ~0.6 s.
- Decorative only: no layout shift, no effect on focus or links. Off with reduced motion.

## 4. Sections rise in

- Movie page sections below the first screen (Overview, Trailer, Cast, Where to watch, Reviews, Photos) rise in once as they reach the viewport: heading, then their items in a short stagger (`y: 28 → 0`, `opacity 0 → 1`, ~0.9 s `expo.out`, stagger 0.06 s, max 8 items staggered).
- **Visible at rest:** without JavaScript, or before hydration, everything is visible. Only elements not yet in the viewport when the page mounts are animated; anything already on screen is left alone.
- Off with reduced motion.

## 5. Poster flies from the card into the Movie page (View Transitions)

- Uses React 19's `<ViewTransition>` (works in the Next 16 App Router with no configuration) and the browser View Transitions API.
- Clicking a Movie card (Home rows, hero list, Browse, Watchlist, Watched, Person filmography, search results) gives **that** card's poster the name `poster-<id>` (and its title `title-<id>`) just before navigating; the Movie page poster and h1 carry the same names. The poster morphs into place (~0.75 s, `cubic-bezier(.22,1,.36,1)`), the backdrop band enters from a 1.12 scale and a 10 px blur, and the rest of the page fades up 24 px.
- Names are set only on the clicked card, so a Movie shown in several rows on Home never produces duplicate names.
- Back to the previous page is a plain crossfade (the card that was clicked may no longer be on screen).
- Browsers without View Transitions, and reduced motion, navigate normally with no animation.

## 6. Hover peek on Home rows (added 2026-11-28, from the approved preview)

On Home's Movie rows (Top rated, Recently added, Genre rows, Ready to watch tonight), a card opens a larger **peek** over the row.

- **Opens** after the pointer rests 400 ms on a card (fine pointer only); moving to a neighbour while a peek is open switches after 120 ms; sweeping across the row never opens one. Keyboard focus on a card opens it at once; Tab continues into the peek's buttons; Escape closes it and returns focus to the card without reopening.
- **Placement:** floats over the row (portal/absolute, `z-index` above the row), never moves neighbours; ~1.75× the card width (280–340 px), centred on the card and clamped inside the row so first and last cards open inward. Not clipped by the row's horizontal scroll container.
- **Content:** the backdrop (`photos[0]`, else the poster) as a 16:9 header with the title over it; ★ Community Rating · year · Certification · runtime; up to 3 Genres; the Member's best "ready" line ("Ready on Netflix · Included" in gold when a My Services link is Included or Free, otherwise "Not on your apps"; Guests see the first Included or Free service, or nothing); **+ Watchlist** toggle (Members; Guests get it as a Sign in link) and **Open**.
- **Data:** the row's list item has only title, year and rating, so the peek loads the rest on open from one cached read (a route handler or server function over the existing cached `getMovie`, plus the Member's My Services / Watchlist state, `private, no-store` when personal). While it loads, the peek is already open with its header and a short skeleton; data fills in.
- **Motion:** opens from the card's size (scale from card/peek width) with `expo.out` ~0.55 s; its rows fade up in a 0.04 s stagger; closes in 0.18 s. Reduced motion: appears and disappears with no animation.
- **Open / click anywhere on the peek** (not a button) navigates to the Movie page, and the peek's header image is the element that morphs into the Movie page poster (section 5).
- Touch devices: no peek; a tap opens the Movie page as today.
- All text through next-intl (EN + TH).

## 7. Theme switch (added 2026-11-28)

- The toggle's icon is one drawing that morphs: a sun on dark (offering light), a moon on light. The rays turn away and shrink while a "bite" slides over the growing core (~550 ms, slight overshoot).
- The new theme opens like a lens: a circle grows from the toggle to the farthest corner (View Transitions, type `theme`, ~700 ms). The page takes part as one picture during it, so the circle has a single origin.
- Without View Transitions, or with reduced motion, the theme switches at once and the icon swaps without moving.

## Rules

1. Motion never blocks input: links and buttons work during every animation; nothing waits for an animation to finish before navigating.
2. Every effect has a reduced-motion path (none of these effects run), checked with `matchMedia` on the client and `@media (prefers-reduced-motion)` in CSS.
3. GSAP code lives in client components using `useGSAP` (cleanup on unmount and on Activity hide); no global ScrollTriggers leak between pages.
4. Server components stay server components; only the small wrappers (`SmoothScroll`, `BackdropParallax`, `TiltPoster`, `Reveal`, `CardTransitionLink`) are client.

## Success Criteria

- [ ] Wheel scrolling is smooth on desktop; touch scrolling is native; reduced motion gives plain scrolling
- [ ] Opening the mobile menu or a dialog stops page scrolling; closing resumes it
- [ ] `#trailer` from the Home hero lands on the trailer below the sticky header
- [ ] A Movie with a Photo shows the backdrop band; one without shows today's layout
- [ ] The backdrop moves, dims and blurs while scrolling; the poster tilts toward the pointer on desktop only
- [ ] Sections below the fold rise in once; with JavaScript disabled every section is visible
- [ ] Clicking a poster on Home or Browse morphs it into the Movie page poster in Chromium; Firefox/Safari without support still navigate
- [ ] Reduced motion: no smooth scroll, parallax, tilt, reveals or view-transition animation
- [ ] axe finds no serious or critical violations; all existing unit and Playwright tests stay green

## Out of Scope

Scroll-driven motion on other pages, SplitText title effects, a custom cursor, sound, page-wide horizontal scroll sections.
