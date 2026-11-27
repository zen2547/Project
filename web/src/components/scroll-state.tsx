"use client";

import { useEffect } from "react";

/** Marks <html data-scrolled> once the page has scrolled, for the header's glass (globals.css). */
export function ScrollState() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => root.toggleAttribute("data-scrolled", window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return null;
}
