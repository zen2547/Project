"use client";

import { useRef, type ComponentProps, type MouseEvent } from "react";
import { Link } from "@/i18n/navigation";
import { prefersReducedMotion } from "@/lib/motion";

/** Long enough for the navigation to take its "before" snapshot; the names must not outlive it. */
const NAME_LIFETIME_MS = 1500;
/** How long the old page is held on screen while the Movie page arrives; then it swaps anyway. */
const ARRIVAL_TIMEOUT_MS = 1200;
/** A beat after the poster is ready, so React has committed its last state (the image fade-in). */
const SETTLE_MS = 50;

const named = (card: Element, selector: string) =>
  card.matches(selector) ? card : card.querySelector<HTMLElement>(selector);

/**
 * Resolves once the Movie page's poster is in the document and its image decoded (so the browser's
 * "after" snapshot shows the poster, not an empty frame), or after ARRIVAL_TIMEOUT_MS.
 */
function movieArrived(movieId: number) {
  return new Promise<void>((resolve) => {
    const selector = `[data-vt-arrived="${movieId}"]`;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearTimeout(timer);
      setTimeout(resolve, SETTLE_MS);
    };
    const check = () => {
      const poster = document.querySelector(selector);
      if (!poster) return;
      const img = poster.querySelector("img");
      if (!img) return finish();
      if (img.complete && img.naturalWidth > 0) img.decode().then(finish, finish);
      else img.addEventListener("load", () => img.decode().then(finish, finish), { once: true });
    };
    const observer = new MutationObserver(check);
    const timer = setTimeout(finish, ARRIVAL_TIMEOUT_MS);
    observer.observe(document.body, { childList: true, subtree: true });
    check();
  });
}

/**
 * A link to a Movie page that flies the card's poster into the Movie page (View Transitions API,
 * docs/web/SPEC-web-motion.md, 5). Just before navigating it lends the clicked card's poster and
 * title the names poster-<id> and title-<id>, which the Movie page's own poster and h1 carry; the
 * browser then morphs one into the other. Names go on the clicked card only (a Movie shown in
 * several rows would otherwise produce duplicate names, which make the browser skip the whole
 * transition), and come off again shortly after.
 *
 * Where the View Transitions API is missing, under reduced motion, or for a modified click (new
 * tab, etc.), it is a plain link. Otherwise the click is held for one frame (the browser takes its
 * "before" snapshot) and then replayed on the same link, so the Link navigates exactly as it
 * always does; the browser keeps the old frame on screen until the Movie page's poster is ready
 * (at most ARRIVAL_TIMEOUT_MS).
 *
 * The poster is the element marked data-vt-poster and the title the one marked data-vt-title,
 * inside the link or inside the nearest data-vt-card ancestor.
 */
export function CardTransitionLink({
  movieId,
  onClick,
  href,
  ...props
}: ComponentProps<typeof Link> & { movieId: number }) {
  const replaying = useRef(false);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (replaying.current) return;
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (typeof href !== "string" || props.target) return;
    if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) return;

    const link = event.currentTarget;
    const card = link.closest("[data-vt-card]") ?? link;
    const targets = [
      [named(card, "[data-vt-poster]"), `poster-${movieId}`],
      [named(card, "[data-vt-title]"), `title-${movieId}`],
    ] as const;
    const set: HTMLElement[] = [];
    for (const [el, name] of targets) {
      if (!(el instanceof HTMLElement)) continue;
      el.style.viewTransitionName = name;
      el.style.setProperty("view-transition-class", "vt-morph");
      set.push(el);
    }
    if (set.length === 0) return;
    setTimeout(() => {
      for (const el of set) {
        el.style.viewTransitionName = "";
        el.style.removeProperty("view-transition-class");
      }
    }, NAME_LIFETIME_MS);

    event.preventDefault();
    try {
      document.startViewTransition({
        types: ["movie-open"],
        update: () => {
          replaying.current = true;
          link.click();
          replaying.current = false;
          return movieArrived(movieId);
        },
      });
    } catch {
      // A browser that takes the callback form only: navigate without the transition.
      replaying.current = true;
      link.click();
      replaying.current = false;
    }
  };

  return <Link {...props} href={href} onClick={handleClick} />;
}
