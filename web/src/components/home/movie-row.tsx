"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MovieCard, type MovieCardData } from "@/components/movie/movie-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MoviePeek } from "./movie-peek";
import { useMoviePeek } from "./use-movie-peek";

// MovieRow (design-tokens): heading + "See all" + a horizontal, scroll-snapping row of MovieCards.
// Touch: swipe. Keyboard: Tab walks the cards (every card is a link) and the browser scrolls each
// focused card into view; scroll-padding keeps it clear of the edge. Desktop: arrow buttons too.
// The <section> is named by its heading.

// About 2.3 cards at 390 px, 3.3 at 640, 4.3 at 1024, 6 at 1280 (matches the Browse grid).
const ITEM =
  "w-[calc((100%-1rem)/2.3)] sm:w-[calc((100%-2rem)/3.3)] lg:w-[calc((100%-4rem)/4.3)] xl:w-[calc((100%-5rem)/6)]";

type Props = { title: string; seeAllHref: string; movies: MovieCardData[] };

export function MovieRow({ title, seeAllHref, movies }: Props) {
  const t = useTranslations("MovieRow");
  const headingId = useId();
  const scroller = useRef<HTMLUListElement>(null);
  const section = useRef<HTMLElement>(null);
  const peek = useMoviePeek(section);
  const peeked = peek.open ? movies.find((m) => m.id === peek.open?.id) : undefined;
  const [edges, setEdges] = useState({ start: true, end: false });

  const updateEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = scroller.current;
    if (!el) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    // The hover peek (SPEC-web-motion, 6) is wired here by delegation, from pointer and keyboard
    // events that bubble up from the cards and from the peek itself.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section ref={section} aria-labelledby={headingId} className="relative flex flex-col gap-3" {...peek.handlers}>
      <RowHeader id={headingId} title={title}>
        <div className="hidden items-center gap-1 md:flex">
          <Button
            variant="glass"
            size="icon-sm"
            aria-label={t("scrollBack", { title })}
            disabled={edges.start}
            onClick={() => scrollByPage(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="glass"
            size="icon-sm"
            aria-label={t("scrollForward", { title })}
            disabled={edges.end}
            onClick={() => scrollByPage(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
        <Link
          href={seeAllHref}
          aria-label={t("seeAllLabel", { title })}
          className="text-sm font-medium text-gold-text hover:underline"
          prefetch={false}
        >
          {t("seeAll")}
        </Link>
      </RowHeader>
      <ul
        ref={scroller}
        onScroll={() => {
          updateEdges();
          peek.onScroll();
        }}
        aria-label={t("rowLabel", { title })}
        data-testid="movie-row-scroller"
        className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 pb-2 motion-safe:scroll-smooth md:-mx-6 md:scroll-px-6 md:px-6 xl:mx-0 xl:scroll-px-0 xl:px-0"
      >
        {movies.map((movie) => (
          <li key={movie.id} data-peek-card="" data-movie-id={movie.id} className={cn("shrink-0 snap-start", ITEM)}>
            <MovieCard movie={movie} />
          </li>
        ))}
      </ul>
      {peek.open && peeked && (
        <MoviePeek
          key={peek.open.id}
          movie={peeked}
          placement={peek.open.placement}
          data={peek.data}
          closing={peek.open.phase === "closing"}
          onClosed={() => peek.finishClose(peeked.id)}
          onWatchlist={(on) => peek.setCached(peeked.id, { inWatchlist: on })}
        />
      )}
    </section>
  );
}

export function RowHeader({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 id={id} className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-[34px]">
        {title}
      </h2>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}

export { ITEM as ROW_ITEM_CLASS };
