import { useLocale } from "next-intl";
import { CardTransitionLink } from "@/components/motion/card-transition-link";
import { asLocale } from "@/lib/locale";
import { movieTitle } from "@/lib/movie-text";
import { Poster } from "./poster";
import { RatingBadge, type CommunityRating } from "./rating-badge";

export type MovieCardData = {
  id: number;
  title: string;
  /** Thai title; shown instead of `title` on a Thai page when present. */
  titleTh?: string | null;
  releaseYear: number;
  posterUrl?: string | null;
  communityRating: CommunityRating;
};

/**
 * The whole card is one link to the Movie page (Figma: MovieCard, Layout=grid).
 * Hover (or keyboard focus) keeps the link still and moves only its poster: it lifts 4px with a
 * soft shadow and a thin gold rim, the image eases in 6%, and one beam of light sweeps across it
 * like a projector. The link itself never moves, so the pointer can't slip off the card's edge.
 */
export function MovieCard({ movie, eager }: { movie: MovieCardData; eager?: boolean }) {
  const title = movieTitle(movie, asLocale(useLocale()));
  return (
    <CardTransitionLink
      movieId={movie.id}
      href={`/movies/${movie.id}`}
      className="group relative flex min-w-0 flex-col gap-2 rounded-sm outline-offset-4"
      prefetch={false}
    >
      <div className="relative overflow-hidden rounded-sm shadow-none ring-1 ring-transparent transition-[translate,box-shadow] duration-300 ease-(--ease-out-expo) group-hover:shadow-[0_16px_32px_-12px_rgb(0_0_0/0.65)] group-hover:ring-gold/45 group-focus-visible:ring-gold/45 motion-safe:group-hover:-translate-y-1 motion-safe:group-focus-visible:-translate-y-1">
        <Poster
          title={title}
          posterUrl={movie.posterUrl}
          eager={eager}
          hideTitle
          className="rounded-none"
          innerClassName="duration-500 motion-safe:group-hover:scale-[1.06] motion-safe:group-focus-visible:scale-[1.06]"
        />
        <span className="poster-beam" aria-hidden="true" />
      </div>
      <span
        data-vt-title=""
        className="line-clamp-2 text-sm leading-5 font-semibold transition-colors duration-150 group-hover:text-gold-text"
      >
        {title}
      </span>
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {movie.releaseYear}
        <RatingBadge rating={movie.communityRating} />
      </span>
    </CardTransitionLink>
  );
}

export function MovieCardSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <div className="aspect-[2/3] w-full rounded-sm bg-secondary motion-safe:animate-pulse" />
      <div className="h-3 w-4/5 rounded-sm bg-secondary motion-safe:animate-pulse" />
      <div className="h-2.5 w-1/2 rounded-sm bg-secondary motion-safe:animate-pulse" />
    </div>
  );
}
