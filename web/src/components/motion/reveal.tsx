"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ComponentProps } from "react";
import { MOTION_OK, whenMatches } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const MAX_STAGGERED = 8;

type Props = ComponentProps<"section"> & {
  /** What rises after the heading. Default: the section's direct children except the h2. */
  items?: string;
};

/**
 * A page section that rises in once as it reaches the viewport: its heading first, then its items
 * in a short stagger. Rendered visible (no opacity in the markup); the hidden start state is only
 * set by GSAP after hydration, and only for sections still below the first screen, so without
 * JavaScript, before hydration, under reduced motion, or for anything already on screen, nothing
 * is ever hidden.
 */
export function Reveal({ items, children, ...props }: Props) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () =>
      whenMatches(MOTION_OK, () => {
        const section = root.current;
        if (!section) return;
        // Already (partly) on screen or above it (a #hash landing): leave it alone.
        if (section.getBoundingClientRect().top < window.innerHeight * 0.92) return;
        const heading = section.querySelector(":scope > h2");
        const rest = items
          ? Array.from(section.querySelectorAll(items))
          : Array.from(section.children).filter((child) => child !== heading);
        const targets = [...(heading ? [heading] : []), ...rest];
        if (targets.length === 0) return;
        const from = { y: 28, opacity: 0, duration: 0.9, ease: "expo.out" } as const;
        const timeline = gsap.timeline({
          scrollTrigger: { trigger: section, start: "top 88%", once: true },
        });
        if (heading) timeline.from(heading, from, 0);
        rest.forEach((item, i) => timeline.from(item, from, 0.1 + Math.min(i, MAX_STAGGERED - 1) * 0.06));
      }),
    { scope: root, dependencies: [items] },
  );

  return (
    <section ref={root} data-reveal="" {...props}>
      {children}
    </section>
  );
}
