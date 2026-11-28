"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, type ReactNode } from "react";
import { FINE_POINTER, whenMatches } from "@/lib/motion";

gsap.registerPlugin(useGSAP);

const MAX_X = 8; // degrees, up and down
const MAX_Y = 7; // degrees, left and right
const LIFT = 8; // px

/**
 * The Movie page poster: on a mouse or trackpad it tilts in 3D toward the pointer, lifts 8px, and a
 * soft gold glint follows the pointer. On leave it settles back. Decorative only: no layout shift,
 * no effect on focus. Touch and reduced motion get the plain poster.
 */
export function TiltPoster({
  children,
  transitionName,
  movieId,
}: {
  children: ReactNode;
  /** The Movie page's poster is the landing spot of the card's flight: poster-<id>. */
  transitionName?: string;
  movieId?: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const glint = useRef<HTMLDivElement>(null);

  useGSAP(
    () =>
      whenMatches(FINE_POINTER, () => {
        const el = root.current;
        const card = tilt.current;
        const shine = glint.current;
        if (!el || !card || !shine) return;
        const opts = { duration: 0.6, ease: "power3.out" };
        const rx = gsap.quickTo(card, "rotationX", opts);
        const ry = gsap.quickTo(card, "rotationY", opts);
        const lift = gsap.quickTo(card, "y", opts);
        const glow = gsap.quickTo(shine, "opacity", { duration: 0.4, ease: "power3.out" });

        const onMove = (event: PointerEvent) => {
          const rect = el.getBoundingClientRect();
          const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
          const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
          rx((0.5 - py) * 2 * MAX_X);
          ry((px - 0.5) * 2 * MAX_Y);
          lift(-LIFT);
          glow(1);
          shine.style.setProperty("--glint-x", `${px * 100}%`);
          shine.style.setProperty("--glint-y", `${py * 100}%`);
        };
        const onLeave = () => {
          rx(0);
          ry(0);
          lift(0);
          glow(0);
        };
        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerleave", onLeave);
        return () => {
          el.removeEventListener("pointermove", onMove);
          el.removeEventListener("pointerleave", onLeave);
        };
      }),
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="[perspective:900px]"
      data-testid="tilt-poster"
      style={transitionName ? { viewTransitionName: transitionName } : undefined}
      data-vt-morph={transitionName ? "" : undefined}
      data-vt-arrived={movieId}
    >
      <div ref={tilt} className="relative will-change-transform [transform-style:preserve-3d]">
        {children}
        <div
          ref={glint}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-sm opacity-0 mix-blend-screen"
          style={{
            background:
              "radial-gradient(circle at var(--glint-x, 50%) var(--glint-y, 50%), color-mix(in oklab, var(--rr-accent) 38%, transparent), transparent 55%)",
          }}
        />
      </div>
    </div>
  );
}
