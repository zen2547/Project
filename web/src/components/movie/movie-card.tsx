import Link from "next/link";
import { Poster } from "./poster";
import { RatingBadge, type CommunityRating } from "./rating-badge";

export type MovieCardData = {
  id: number;
  title: string;
  releaseYear: number;
  posterUrl?: string | null;
  communityRating: CommunityRating;
};

/**
 * The whole card is one link to the Movie page (Figma: MovieCard, Layout=grid).
 * Hover keeps the link still and moves only its poster (a 2px lift with a soft shadow, the image
 * easing in 3%), so the pointer never slips off the card's edge.
 */
export function MovieCard({ movie, eager }: { movie: MovieCardData; eager?: boolean }) {
  return (
    <Link
      href={`/movies/${movie.id}`}
      className="group relative flex min-w-0 flex-col gap-2 rounded-sm outline-offset-4"
      prefetch={false}
    >
      <Poster
        title={movie.title}
        posterUrl={movie.posterUrl}
        eager={eager}
        hideTitle
        className="shadow-none transition-[transform,box-shadow] duration-200 ease-(--ease-out-expo) group-hover:shadow-[0_10px_24px_-8px_rgb(0_0_0/0.55)] motion-safe:group-hover:-translate-y-0.5"
        innerClassName="motion-safe:group-hover:scale-[1.03]"
      />
      <span className="line-clamp-2 text-sm leading-5 font-semibold transition-colors duration-150 group-hover:text-gold-text">
        {movie.title}
      </span>
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {movie.releaseYear}
        <RatingBadge rating={movie.communityRating} />
      </span>
    </Link>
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
