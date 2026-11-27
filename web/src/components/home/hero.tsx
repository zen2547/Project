"use client";

import { ChevronLeftIcon, ChevronRightIcon, PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { CardTransitionLink } from "@/components/motion/card-transition-link";
import { useId, useState, type KeyboardEvent } from "react";
import { AmbientBackdrop, AmbientImage } from "@/components/ambient-backdrop";
import { RatingBadge } from "@/components/movie/rating-badge";
import type { HeroMovie } from "@/lib/data/hero";
import { cn } from "@/lib/utils";
import { HeroList } from "./hero-list";
import { heroImage, ON_IMAGE_GLASS } from "./hero-shared";

// The Home hero (docs/web/SPEC-web-home.md → Hero): a backdrop carousel that never moves by
// itself, the same Movies as a list beside it, and the page background tinted by the current one.

export function HomeHero({ heading, movies }: { heading: string; movies: HeroMovie[] }) {
  const t = useTranslations("Hero");
  const [index, setIndex] = useState(0);
  const headingId = useId();
  const carouselId = useId();
  const count = movies.length;
  const go = (next: number) => setIndex((next + count) % count);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") go(index - 1);
    else if (event.key === "ArrowRight") go(index + 1);
    else return;
    event.preventDefault();
  };

  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr] lg:gap-x-6"
    >
      <Ambient movies={movies} index={index} />
      <h2 id={headingId} className="text-[22px] leading-7 font-semibold lg:col-start-2 lg:row-start-1">
        {heading}
      </h2>
      {/* The arrow keys bubble up from the links and buttons inside (APG carousel); the region
          itself is never focused or clicked. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        id={carouselId}
        role="region"
        aria-roledescription="carousel"
        aria-label={t("featured")}
        onKeyDown={onKeyDown}
        className="relative aspect-[4/5] overflow-hidden rounded-xl lg:col-start-1 lg:row-span-2 lg:row-start-1 bg-secondary shadow-[0_24px_60px_-24px_rgb(0_0_0/0.7)] sm:aspect-video lg:aspect-auto lg:h-[440px]"
      >
        {movies.map((movie, i) => (
          <Slide
            key={movie.id}
            movie={movie}
            active={i === index}
            first={i === 0}
            label={t("slide", { index: i + 1, count })}
          />
        ))}
        {count > 1 && (
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 md:p-5">
            <div className="flex items-center">
              {movies.map((movie, i) => (
                <button
                  key={movie.id}
                  type="button"
                  aria-label={t("showMovie", { title: movie.title })}
                  aria-current={i === index ? "true" : undefined}
                  onClick={() => setIndex(i)}
                  className="group/dot grid size-6 place-items-center rounded-full"
                >
                  <span
                    className={cn(
                      "h-1.5 rounded-full transition-[width,background-color] duration-300 ease-(--ease-out-expo) motion-reduce:transition-none",
                      i === index ? "w-5 bg-gold" : "w-1.5 bg-white/55 group-hover/dot:bg-white/85",
                    )}
                  />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t("previous")}
                onClick={() => go(index - 1)}
                className={cn("grid size-9 place-items-center rounded-full", ON_IMAGE_GLASS)}
              >
                <ChevronLeftIcon className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("next")}
                onClick={() => go(index + 1)}
                className={cn("grid size-9 place-items-center rounded-full", ON_IMAGE_GLASS)}
              >
                <ChevronRightIcon className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
      <HeroList controls={carouselId} movies={movies} index={index} onSelect={setIndex} />
    </section>
  );
}

function Slide({
  movie,
  active,
  first,
  label,
}: {
  movie: HeroMovie;
  active: boolean;
  first: boolean;
  label: string;
}) {
  const t = useTranslations("Hero");
  const src = heroImage(movie);
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={label}
      inert={!active}
      className={cn(
        "absolute inset-0 transition-opacity duration-700 ease-(--ease-out-expo) motion-reduce:transition-none",
        active ? "opacity-100" : "opacity-0",
      )}
    >
      {src && (
        <Image
          src={src}
          alt=""
          fill
          sizes="(min-width: 1280px) 900px, (min-width: 1024px) 70vw, 100vw"
          preload={first}
          loading={first ? "eager" : undefined}
          className={cn(
            "object-cover transition-[scale] duration-[6000ms] ease-out",
            !movie.backdropUrl && "object-top",
            active ? "scale-100" : "motion-safe:scale-105",
          )}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10" />
      <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-black/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 md:p-8">
        <div className="flex max-w-[34rem] min-w-0 flex-col gap-2 text-white">
          <p className="flex gap-3 text-sm text-white/75 tabular-nums">
            <span>{movie.releaseYear}</span>
            {movie.genre && <span>{movie.genre}</span>}
          </p>
          <h3 className="font-heading text-[32px] leading-9 font-bold text-balance md:text-[48px] md:leading-[52px]">
            <CardTransitionLink
              movieId={movie.id}
              data-vt-title=""
              href={`/movies/${movie.id}`}
              className="rounded-sm hover:underline hover:decoration-2 hover:underline-offset-4"
              prefetch={false}
            >
              {movie.title}
            </CardTransitionLink>
          </h3>
          <RatingBadge rating={movie.communityRating} size="lg" onImage className="text-white" />
        </div>
        {movie.hasTrailer && (
          <Link
            href={`/movies/${movie.id}#trailer`}
            aria-label={t("playTrailer", { title: movie.title })}
            className={cn("grid size-16 shrink-0 place-items-center rounded-full md:size-20", ON_IMAGE_GLASS)}
            prefetch={false}
          >
            <PlayIcon className="ml-1 size-7 fill-current md:size-8" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

/** The page tint: every hero image stacked, only the current one showing, so it crossfades. */
function Ambient({ movies, index }: { movies: HeroMovie[]; index: number }) {
  return (
    <AmbientBackdrop>
      {movies.map((movie, i) => {
        const src = heroImage(movie);
        if (!src) return null;
        return (
          <AmbientImage
            key={movie.id}
            src={src}
            className={cn(
              "transition-opacity duration-1000 motion-reduce:transition-none",
              i === index ? "opacity-35 dark:opacity-50" : "opacity-0",
            )}
          />
        );
      })}
    </AmbientBackdrop>
  );
}
