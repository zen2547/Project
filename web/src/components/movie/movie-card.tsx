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

/** The whole card is one link to the Movie page (Figma: MovieCard, Layout=grid). */
export function MovieCard({ movie }: { movie: MovieCardData }) {
  return (
    <Link
      href={`/movies/${movie.id}`}
      className="group relative flex min-w-0 flex-col gap-2 rounded-sm outline-offset-4"
      prefetch={false}
    >
      <Poster
        title={movie.title}
        posterUrl={movie.posterUrl}
        className="transition-[outline] outline-2 outline-transparent group-hover:outline-gold"
      />
      <span className="line-clamp-2 text-sm leading-5 font-semibold group-hover:text-gold-text">{movie.title}</span>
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
      <div className="aspect-[2/3] w-full animate-pulse rounded-sm bg-secondary" />
      <div className="h-3 w-4/5 animate-pulse rounded-sm bg-secondary" />
      <div className="h-2.5 w-1/2 animate-pulse rounded-sm bg-secondary" />
    </div>
  );
}
