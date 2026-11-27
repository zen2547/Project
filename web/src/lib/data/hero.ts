import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { CommunityRating } from "@/components/movie/rating-badge";
import { getRecentlyAdded, getTopRated } from "@/lib/data/home";
import { getMyWatchlist } from "@/lib/data/me";
import { getMovie } from "@/lib/data/movies";
import type { Locale } from "@/i18n/routing";
import { genreName, movieTitle } from "@/lib/movie-text";
import { getAccessToken } from "@/lib/session/server";

// The Home hero (docs/web/SPEC-web-home.md → Hero). It reads the session cookie, so it is called
// from behind <Suspense> only. The Movie details come from the cached GET /movies/{id}.

export const HERO_SIZE = 5;

export type HeroMovie = {
  id: number;
  /** Already in the page's language (the Thai title when there is one). */
  title: string;
  releaseYear: number;
  posterUrl: string | null;
  /** The first Photo (a TMDB backdrop); null when the Movie has none. */
  backdropUrl: string | null;
  genre: string | null;
  communityRating: CommunityRating;
  hasTrailer: boolean;
};

export type Hero = { source: "watchlist" | "top-rated"; movies: HeroMovie[] };

type Basic = { id: number };

/** Runs a call; a failure (other than Next's own control flow) becomes null. */
async function attempt<T>(call: () => Promise<T>): Promise<T | null> {
  try {
    return await call();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function watchlistMovies(): Promise<Basic[]> {
  const token = await getAccessToken();
  if (!token) return [];
  const page = await attempt(() => getMyWatchlist(token, 1, HERO_SIZE));
  return page?.data.map((item) => item.movie) ?? [];
}

async function publicMovies(): Promise<Basic[]> {
  const rated = (await attempt(getTopRated)) ?? [];
  if (rated.length > 0) return rated.slice(0, HERO_SIZE);
  const recent = await attempt(getRecentlyAdded);
  return recent?.movies.slice(0, HERO_SIZE) ?? [];
}

/** One Movie's hero details; a Movie whose page can't be loaded is left out. */
async function toHeroMovie({ id }: Basic, locale: Locale): Promise<HeroMovie | null> {
  const movie = await attempt(() => getMovie(id));
  if (!movie) return null;
  return {
    id: movie.id,
    title: movieTitle(movie, locale),
    releaseYear: movie.releaseYear,
    posterUrl: movie.posterUrl,
    backdropUrl: movie.photos[0]?.url ?? null,
    genre: movie.genres[0] ? genreName(movie.genres[0], locale) : null,
    communityRating: movie.communityRating,
    hasTrailer: movie.trailers.length > 0,
  };
}

/**
 * A Member's newest Watchlist Movies; otherwise (Guest, empty Watchlist, or the call fails) the
 * Top rated ones, or Recently added when nothing is rated yet. Empty when the catalogue is.
 */
export async function getHero(locale: Locale = "en"): Promise<Hero> {
  const mine = await watchlistMovies();
  const source = mine.length > 0 ? "watchlist" : "top-rated";
  const picked = source === "watchlist" ? mine : await publicMovies();
  const movies = (await Promise.all(picked.map((m) => toHeroMovie(m, locale)))).filter((m) => m !== null);
  return { source, movies };
}
