"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ReactNode } from "react";
import { MOTION_OK, whenMatches } from "@/lib/motion";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * The Movie page's backdrop band. While it scrolls out, the picture drifts down 18%, grows to 1.08,
 * and dims and blurs (scrubbed to the scroll) so the text below takes over. The picture sits in a
 * box taller than the band so the drift never shows an edge. Without motion it is a still picture.
 */
export function BackdropParallax({ children, className }: { children: ReactNode; className?: string }) {
  const band = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);

  useGSAP(
    () =>
      whenMatches(MOTION_OK, () => {
        gsap.to(picture.current, {
          yPercent: 18,
          scale: 1.08,
          filter: "brightness(0.55) blur(6px)",
          ease: "none",
          scrollTrigger: { trigger: band.current, start: "top top", end: "bottom top", scrub: true },
        });
      }),
    { scope: band },
  );

  return (
    <div ref={band} className={cn("relative overflow-hidden", className)} data-testid="backdrop-band">
      <div ref={picture} className="absolute inset-x-0 -top-1/4 bottom-0 will-change-transform">
        {children}
      </div>
    </div>
  );
}
