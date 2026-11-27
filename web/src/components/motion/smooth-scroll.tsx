"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";

const bodyIsLocked = () =>
  document.body.hasAttribute("data-scroll-locked") || document.body.style.overflow === "hidden";

const hashTarget = (hash: string) => {
  if (hash.length < 2) return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
};

/**
 * Smooth wheel scrolling for the whole site (Lenis driven by gsap.ticker so ScrollTrigger reads the
 * same position). Renders nothing. Not started under prefers-reduced-motion (and follows changes to
 * it); stopped while Radix locks the body (dialogs, the mobile menu sheet) so those scroll normally.
 * Touch stays native. Inner scroll areas opt out with data-lenis-prevent.
 */
export function SmoothScroll() {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const popped = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tick: ((time: number) => void) | null = null;

    const start = () => {
      if (lenisRef.current) return;
      const lenis = new Lenis({
        autoRaf: false,
        smoothWheel: true,
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
      });
      lenis.on("scroll", ScrollTrigger.update);
      tick = (time) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      lenisRef.current = lenis;
    };
    const destroy = () => {
      if (tick) gsap.ticker.remove(tick);
      tick = null;
      lenisRef.current?.destroy();
      lenisRef.current = null;
    };
    /** One place decides the state: reduced motion is off; a locked body is paused; else running. */
    const sync = () => {
      if (reduced.matches) return destroy();
      start();
      if (bodyIsLocked()) lenisRef.current?.stop();
      else lenisRef.current?.start();
    };
    sync();
    reduced.addEventListener("change", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-scroll-locked", "style", "class"],
    });

    // Same-page #links go through Lenis. Lenis honours the html scroll-padding-top (globals.css),
    // so they land below the 56px sticky header without a JS offset.
    const onClick = (event: MouseEvent) => {
      const lenis = lenisRef.current;
      if (!lenis || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target) return;
      const url = new URL(link.href, location.href);
      if (
        url.origin !== location.origin ||
        url.pathname !== location.pathname ||
        url.search !== location.search
      ) {
        return;
      }
      const target = hashTarget(url.hash);
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      history.pushState(history.state, "", url.hash);
      lenis.scrollTo(target);
    };
    document.addEventListener("click", onClick, true);
    const onPop = () => {
      popped.current = true;
    };
    window.addEventListener("popstate", onPop);

    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      reduced.removeEventListener("change", sync);
      observer.disconnect();
      destroy();
    };
  }, []);

  // A route change lands at the top at once, or on its #hash; back/forward keeps the browser's
  // restored position. The first run (page load) only honours a #hash.
  useEffect(() => {
    const firstRun = !mounted.current;
    mounted.current = true;
    if (popped.current) {
      popped.current = false;
      return;
    }
    const hash = location.hash;
    if (!hash) {
      // Without Lenis (reduced motion) Next's own scroll-to-top applies.
      if (!firstRun) lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      return;
    }
    // The target may still be streaming in (the browser's own anchor scroll misses it): wait for
    // it, up to 8s, then go there at once.
    const giveUp = Date.now() + 8000;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seek = () => {
      const target = hashTarget(hash);
      if (!target) {
        if (Date.now() < giveUp) timer = setTimeout(seek, 50);
        return;
      }
      if (lenisRef.current) lenisRef.current.scrollTo(target, { immediate: true, force: true });
      else target.scrollIntoView();
    };
    seek();
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
