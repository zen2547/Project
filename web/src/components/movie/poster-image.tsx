"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  sizes: string;
  /** Above the fold: load at once (the grid's first row). */
  eager?: boolean;
  /** The single LCP image of a page (the Movie hero): preload it in <head>. */
  preload?: boolean;
  className?: string;
};

/** A TMDB poster that fades in once decoded instead of popping in line by line. */
export function PosterImage({ src, sizes, eager, preload, className }: Props) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      preload={preload}
      loading={preload ? undefined : eager ? "eager" : "lazy"}
      onLoad={() => setLoaded(true)}
      // A cached image can finish before hydration, so also check `complete` on mount.
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) setLoaded(true);
      }}
      className={cn(
        "object-cover transition-[opacity,transform] duration-300 ease-(--ease-out-expo)",
        loaded ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  );
}
