"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { prefersReducedMotion } from "@/lib/motion";

/** If the next page has not appeared by then, show whatever is there. */
const SETTLE_TIMEOUT_MS = 600;
/** A beat after the first change, so the new page has committed. (Rendering is paused meanwhile, so no rAF.) */
const SETTLE_MS = 80;

/** Resolves a moment after the page content next changes (or after SETTLE_TIMEOUT_MS). */
function nextContentChange() {
  return new Promise<void>((resolve) => {
    const main = document.getElementById("main") ?? document.body;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearTimeout(timer);
      setTimeout(resolve, SETTLE_MS);
    };
    const observer = new MutationObserver(finish);
    const timer = setTimeout(finish, SETTLE_TIMEOUT_MS);
    observer.observe(main, { childList: true, subtree: true });
  });
}

/**
 * Going back (or forward) to a different page crossfades instead of cutting (SPEC-web-motion, 5).
 * The browser's own back button gives the app no transition to hook, so on popstate this takes the
 * "before" snapshot and holds it until the next page's content arrives. Same-page back steps (a
 * #hash) are left alone. Renders nothing.
 */
export function BackCrossfade() {
  const pathname = usePathname();
  const shown = useRef("");

  useEffect(() => {
    shown.current = location.pathname;
  }, [pathname]);

  useEffect(() => {
    const onPop = () => {
      if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) return;
      if (location.pathname === shown.current) return;
      document.startViewTransition(nextContentChange);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}
