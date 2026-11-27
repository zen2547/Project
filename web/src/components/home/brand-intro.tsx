"use client";

import { useEffect, useRef, useState } from "react";
import { SLOGAN } from "@/components/logo";

/**
 * The Lumen intro on Home (docs/web/SPEC-web-home.md → Brand intro): the lens ring draws itself,
 * the glint catches the light, "lumen" is lit from left to right, then the lockup pulls out of
 * focus and the page shows through. About 1.4s, pure CSS (globals.css → brand-intro), so it ends
 * by itself even if JavaScript never runs.
 *
 * - It plays on every visit to Home: a fresh load, or coming back. Next keeps a visited page in
 *   the DOM with display:none, and showing it again restarts CSS animations, so no JS is needed.
 * - Any key, click, tap or wheel skips it.
 * - It never takes the pointer (pointer-events: none) and is aria-hidden, so the page under it is
 *   usable and readable from the first frame. Reduced motion: no intro at all.
 */
export function BrandIntro() {
  // "done" once the cover has lifted: it leaves the layout and later clicks no longer "skip" it
  // (restarting the skip fade would flash the cover back).
  const [phase, setPhase] = useState<"playing" | "skipped" | "done">("playing");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase !== "playing") return;
    const skip = () => setPhase("skipped");
    const events = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    for (const name of events) window.addEventListener(name, skip, { passive: true });
    return () => {
      for (const name of events) window.removeEventListener(name, skip);
    };
  }, [phase]);

  useEffect(() => {
    const cover = ref.current;
    if (!cover) return;
    // Only the cover's own animation; the parts inside end earlier and bubble up.
    const end = (event: Event) => {
      if (event.target === cover) setPhase("done");
    };
    cover.addEventListener("animationend", end);
    return () => {
      cover.removeEventListener("animationend", end);
      // Coming back to Home (the page is shown again) plays the intro again.
      setPhase("playing");
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-skipped={phase === "skipped" || undefined}
      hidden={phase === "done"}
      ref={ref}
      className="brand-intro"
    >
      <div data-part="lockup" className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-3 md:gap-4">
          <svg viewBox="0 0 32 32" className="size-12 shrink-0 md:size-16">
            <circle
              data-part="ring"
              cx="16"
              cy="16"
              r="11.5"
              fill="none"
              pathLength={1}
              className="stroke-gold"
              strokeWidth="3.2"
            />
            <circle
              data-part="inner"
              cx="16"
              cy="16"
              r="6"
              fill="none"
              className="stroke-gold"
              strokeWidth="1.6"
            />
            <path
              data-part="glint"
              className="fill-foreground"
              d="M21.5 5.2Q21.5 10.5 26.8 10.5Q21.5 10.5 21.5 15.8Q21.5 10.5 16.2 10.5Q21.5 10.5 21.5 5.2Z"
            />
          </svg>
          <span
            data-part="word"
            className="font-heading text-[44px] leading-none font-bold tracking-[-0.035em] md:text-[64px]"
          >
            lumen
          </span>
        </div>
        <p data-part="slogan" className="text-sm text-muted-foreground md:text-base">
          {SLOGAN}
        </p>
      </div>
    </div>
  );
}
