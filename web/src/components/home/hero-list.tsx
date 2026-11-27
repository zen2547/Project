"use client";

import { PlayIcon } from "lucide-react";
import Image from "next/image";
import { RatingBadge } from "@/components/movie/rating-badge";
import type { HeroMovie } from "@/lib/data/hero";
import { cn } from "@/lib/utils";
import { heroImage } from "./hero-shared";

type Props = {
  /** The carousel these buttons drive. */
  controls: string;
  movies: HeroMovie[];
  index: number;
  onSelect: (index: number) => void;
};

/**
 * The hero Movies as small cards (beside the hero on desktop, a sideways row under it on mobile).
 * Each card is a button that shows that Movie in the hero; the hero's title is the link to the
 * Movie page, so a card never navigates by surprise.
 */
export function HeroList({ controls, movies, index, onSelect }: Props) {
  return (
    <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-6 md:scroll-px-6 md:px-6 lg:col-start-2 lg:row-start-2 lg:mx-0 lg:flex-col lg:gap-2 lg:overflow-visible lg:px-0 lg:pb-0">
      {movies.map((movie, i) => {
        const src = heroImage(movie);
        const current = i === index;
        return (
          <li key={movie.id} className="w-[260px] shrink-0 snap-start lg:w-auto">
            <button
              type="button"
              aria-controls={controls}
              aria-current={current ? "true" : undefined}
              onClick={() => onSelect(i)}
              className={cn(
                "group/card flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-[background-color,border-color] duration-200 ease-(--ease-out-expo)",
                current
                  ? "border-gold/50 bg-background/55 backdrop-blur-md"
                  : "border-transparent hover:border-foreground/10 hover:bg-background/40 hover:backdrop-blur-md",
              )}
            >
              <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-secondary">
                {src && (
                  <Image
                    src={src}
                    alt=""
                    fill
                    sizes="112px"
                    className="object-cover transition-[scale] duration-500 ease-(--ease-out-expo) motion-safe:group-hover/card:scale-105"
                  />
                )}
                <span className="absolute inset-0 grid place-items-center bg-black/20" aria-hidden="true">
                  <span className="grid size-8 place-items-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-sm">
                    <PlayIcon className="ml-0.5 size-3.5 fill-current" />
                  </span>
                </span>
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span
                  className={cn(
                    "line-clamp-2 text-sm leading-5 font-semibold transition-colors",
                    current && "text-gold-text",
                  )}
                >
                  {movie.title}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                  {movie.releaseYear}
                  <RatingBadge rating={movie.communityRating} />
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
