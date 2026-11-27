import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A page tint taken from a Movie: its picture, tiny and heavily blurred, fixed behind the page and
 * faded into the theme background further down. Decorative. Used by the Home hero (one image per
 * slide, crossfading) and the Movie page (one image, fainter).
 */
export function AmbientBackdrop({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {children}
      <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/65 to-background" />
    </div>
  );
}

/** One blurred image inside AmbientBackdrop; `className` sets its opacity (and any transition). */
export function AmbientImage({ src, className }: { src: string; className?: string }) {
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes="160px"
      className={cn("scale-125 object-cover blur-3xl saturate-150", className)}
    />
  );
}
