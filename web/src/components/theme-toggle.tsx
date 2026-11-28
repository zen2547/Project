"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useId, useRef, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/motion";

// The theme is only known in the browser, so render a neutral button until hydrated.
const subscribe = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

type Theme = "light" | "dark";

/**
 * Light/dark switch. The icon morphs between a sun (on dark, offering light) and a moon (on light):
 * the rays turn away while a "bite" slides over the core. The theme itself changes with a lens
 * reveal: the new theme opens as a circle from the button out to the far corner (View Transitions,
 * type "theme"; CSS in globals.css). Without the API, or with reduced motion, it switches at once.
 */
export function ThemeToggle() {
  const t = useTranslations("ThemeToggle");
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const button = useRef<HTMLButtonElement>(null);
  const isDark = !hydrated || resolvedTheme !== "light";
  const next: Theme = isDark ? "light" : "dark";

  const toggle = () => {
    if (typeof document.startViewTransition !== "function" || prefersReducedMotion() || !button.current) {
      setTheme(next);
      return;
    }
    const root = document.documentElement;
    const r = button.current.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--vt-lens-x", `${x}px`);
    root.style.setProperty("--vt-lens-y", `${y}px`);
    root.style.setProperty("--vt-lens-r", `${radius}px`);
    // Only the whole page takes part, so the circle is measured from one origin.
    root.classList.add("vt-theme");
    const transition = document.startViewTransition({
      types: ["theme"],
      update: () => {
        // next-themes applies the class in an effect; set it now so the "after" snapshot has it.
        root.classList.remove(isDark ? "dark" : "light");
        root.classList.add(next);
        root.style.colorScheme = next;
        setTheme(next);
      },
    });
    transition.finished.finally(() => root.classList.remove("vt-theme"));
  };

  return (
    <Button
      ref={button}
      variant="outline"
      size="icon"
      aria-label={t(next === "light" ? "toLight" : "toDark")}
      onClick={toggle}
    >
      <SunMoon moon={!isDark} />
    </Button>
  );
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** One drawing for both states, so the change between them can animate. Decorative. */
function SunMoon({ moon }: { moon: boolean }) {
  const mask = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      data-state={moon ? "moon" : "sun"}
      className="sun-moon size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        <circle className="sun-moon-bite" cx="17" cy="7" r="6.5" fill="black" />
      </mask>
      <circle className="sun-moon-core" cx="12" cy="12" r="5" fill="currentColor" stroke="none" mask={`url(#${mask})`} />
      <g className="sun-moon-rays">
        {RAYS.map((deg) => (
          <line key={deg} x1="12" y1="2.5" x2="12" y2="4.5" transform={`rotate(${deg} 12 12)`} />
        ))}
      </g>
    </svg>
  );
}
