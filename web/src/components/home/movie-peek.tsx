"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { CheckIcon, PlusIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { setInWatchlist } from "@/app/[locale]/movies/[id]/actions";
import { CardTransitionLink } from "@/components/motion/card-transition-link";
import type { MovieCardData } from "@/components/movie/movie-card";
import { RatingBadge } from "@/components/movie/rating-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { asLocale } from "@/lib/locale";
import { MOTION_OK, whenMatches } from "@/lib/motion";
import { movieTitle } from "@/lib/movie-text";
import type { PeekData, PeekPlacement } from "@/lib/peek";
import { signInHref } from "@/lib/return-to";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

type Props = {
  movie: MovieCardData;
  placement: PeekPlacement;
  /** The details; null while they load (the peek is open already, with a skeleton). */
  data: PeekData | null;
  closing: boolean;
  /** The exit has finished (at once under reduced motion). */
  onClosed: () => void;
  /** The Watchlist toggle succeeded: the row remembers it for the next open. */
  onWatchlist: (on: boolean) => void;
};

const OPEN_SECONDS = 0.55;
const ROW_STAGGER = 0.04;
const CLOSE_SECONDS = 0.18;

/**
 * The Home row peek (SPEC-web-motion, 6): a larger card floating over the row. The header image is
 * the element that flies into the Movie page poster (CardTransitionLink); the whole peek is one
 * click target through the Open link's stretched ::after, with the Watchlist button above it.
 * Positioned by the row (absolute, outside the scroller), so it is never clipped.
 */
export function MoviePeek({ movie, placement, data, closing, onClosed, onWatchlist }: Props) {
  const t = useTranslations("MoviePeek");
  const locale = asLocale(useLocale());
  const title = movieTitle(movie, locale);
  const root = useRef<HTMLDivElement>(null);
  const details = data?.ok ? data : null;
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });
  const image = details?.backdropUrl ?? movie.posterUrl;

  // Opens from the card's size, rows rising one after another.
  useGSAP(
    () =>
      whenMatches(MOTION_OK, () => {
        const el = root.current;
        if (!el) return;
        gsap.from(el, {
          scale: placement.fromScale,
          opacity: 0,
          transformOrigin: `${placement.originX}px 0px`,
          duration: OPEN_SECONDS,
          ease: "expo.out",
        });
        gsap.from(el.querySelectorAll("[data-peek-row]"), {
          y: 14,
          opacity: 0,
          duration: 0.45,
          delay: 0.1,
          ease: "expo.out",
          stagger: ROW_STAGGER,
          // A leftover transform would become the containing block of the Open link's stretched ::after.
          clearProps: "transform,opacity",
        });
      }),
    { scope: root },
  );

  // Closes in 0.18s; without motion it is simply gone.
  useEffect(() => {
    if (!closing) return;
    const el = root.current;
    const animate = typeof window.matchMedia === "function" && window.matchMedia(MOTION_OK).matches;
    if (!el || !animate) return closed.current();
    const tween = gsap.to(el, {
      scale: 0.97,
      opacity: 0,
      duration: CLOSE_SECONDS,
      ease: "power2.in",
      overwrite: true,
      onComplete: () => closed.current(),
    });
    return () => {
      tween.kill();
    };
  }, [closing]);

  return (
    <div
      ref={root}
      role="group"
      aria-label={t("label", { title })}
      data-peek-root=""
      data-vt-card=""
      style={{ left: placement.left, top: placement.top, width: placement.width }}
      className={cn(
        "absolute z-30 overflow-hidden rounded-xl border border-foreground/10 bg-popover text-popover-foreground shadow-[0_24px_60px_-16px_rgb(0_0_0/0.75)]",
        closing && "pointer-events-none",
      )}
    >
      <div data-vt-poster="" className="relative aspect-video w-full bg-secondary">
        {image && (
          <Image
            key={image}
            src={image}
            alt=""
            fill
            sizes="340px"
            className="animate-in object-cover fade-in duration-300"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
        <h3
          data-vt-title=""
          className="absolute inset-x-3 bottom-2 line-clamp-2 font-heading text-lg leading-6 font-bold text-white"
        >
          {title}
        </h3>
      </div>
      <div className="flex flex-col gap-2.5 p-3">
        <div data-peek-row="" className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {details ? (
            <>
              <RatingBadge rating={details.rating} />
              <span className="tabular-nums">
                {[details.year, details.certification, details.runtime].filter(Boolean).join(" · ")}
              </span>
            </>
          ) : data ? null : (
            <>
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-4 w-28" />
            </>
          )}
        </div>
        {(details ? details.genres.length > 0 : !data) && (
          <ul data-peek-row="" className="flex min-h-6 flex-wrap gap-1.5" aria-label={t("genres")}>
            {details ? (
              details.genres.map((genre) => (
                <li key={genre} className="rounded-sm border border-border bg-secondary px-2 py-0.5 text-xs">
                  {genre}
                </li>
              ))
            ) : (
              <>
                <Skeleton className="h-6 w-14" />
                <Skeleton className="h-6 w-16" />
              </>
            )}
          </ul>
        )}
        <div data-peek-row="" className="min-h-4 text-xs">
          {details ? <ReadyLine data={details} /> : data ? null : <Skeleton className="h-4 w-40" />}
        </div>
        <div data-peek-row="" className="flex items-center gap-2">
          <WatchlistToggle
            movieId={movie.id}
            title={title}
            member={data === null ? null : details ? details.member : undefined}
            initial={details ? details.inWatchlist : false}
            onChange={onWatchlist}
          />
          <CardTransitionLink
            movieId={movie.id}
            href={`/movies/${movie.id}`}
            prefetch={false}
            aria-label={t("openLabel", { title })}
            className={cn(
              buttonVariants({ size: "sm" }),
              // No press-scale on this one: a transform would make the link the containing block of
              // its stretched ::after for as long as the button is held, and the click would miss.
              "ml-auto after:absolute after:inset-0 after:content-[''] motion-safe:active:scale-none",
            )}
          >
            {t("open")}
          </CardTransitionLink>
        </div>
      </div>
    </div>
  );
}

/** "Ready on Netflix · Included" in gold for a Member's own app; a Guest sees where it streams. */
function ReadyLine({ data }: { data: Extract<PeekData, { ok: true }> }) {
  const t = useTranslations("MoviePeek");
  if (!data.ready) return data.member ? <span className="text-muted-foreground">{t("notOnMine")}</span> : null;
  const access = data.ready.access === "INCLUDED" ? t("included") : t("free");
  const values = { service: data.ready.service, access };
  return data.member ? (
    <span className="font-medium text-gold-text">{t("readyOn", values)}</span>
  ) : (
    <span className="text-muted-foreground">{t("availableOn", values)}</span>
  );
}

/**
 * Members: an optimistic toggle on the existing Watchlist action (flips at once, reverts with a
 * toast on failure). Guests: a Sign in link that comes back to this page. While the details load
 * (`member` null) it is a disabled placeholder of the same size.
 */
function WatchlistToggle({
  movieId,
  title,
  member,
  initial,
  onChange,
}: {
  movieId: number;
  title: string;
  /** null: still loading; undefined: the details failed to load (nothing to offer). */
  member: boolean | null | undefined;
  initial: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTranslations("MoviePeek");
  const router = useRouter();
  const pathname = usePathname();
  const [override, setOverride] = useState<boolean | null>(null);
  const on = override ?? initial;
  const label = on ? t("inWatchlist") : t("watchlist");
  const icon = on ? <CheckIcon aria-hidden="true" /> : <PlusIcon aria-hidden="true" />;
  const layer = "relative z-10";

  if (member === undefined) return null;
  if (member === null) {
    return (
      <Button size="sm" variant="secondary" disabled className={layer}>
        <PlusIcon aria-hidden="true" />
        {t("watchlist")}
      </Button>
    );
  }
  if (!member) {
    return (
      <Link
        href={signInHref(pathname)}
        aria-label={t("signInToAdd", { title })}
        className={cn(buttonVariants({ size: "sm", variant: "secondary" }), layer)}
        prefetch={false}
      >
        <PlusIcon aria-hidden="true" />
        {t("watchlist")}
      </Link>
    );
  }
  const toggle = async () => {
    const next = !on;
    setOverride(next);
    const result = await setInWatchlist(movieId, next);
    if (result.ok) return onChange(next);
    setOverride(!next);
    if (result.reason === "signed-out") router.push(signInHref(pathname));
    else toast.error(t("watchlistFailed"));
  };
  return (
    <Button size="sm" variant={on ? "default" : "secondary"} aria-pressed={on} className={layer} onClick={toggle}>
      {icon}
      {label}
    </Button>
  );
}
