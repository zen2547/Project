import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicApi, unwrap } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";
import type { Genre, MovieList, MovieListItem } from "@/lib/api/types";

// Home rows (docs/web/SPEC-web-home.md). Public, cached for everyone, never reads cookies.

/** The Genre rows, in this order, looked up by name in GET /genres. */
export const HOME_GENRES = ["Drama", "Sci-Fi", "Animation"] as const;

export const ROW_SIZE = 12;

type MoviesQuery = NonNullable<paths["/movies"]["get"]["parameters"]["query"]>;

async function listMovies(query: MoviesQuery): Promise<MovieList> {
  "use cache";
  cacheLife("minutes");
  cacheTag("movies");
  return unwrap(publicApi.GET("/movies", { params: { query } }));
}

/** Only Movies with a Community Rating: the API sorts unrated ones last, so they are dropped. */
export function keepRated(movies: MovieListItem[]): MovieListItem[] {
  return movies.filter((movie) => movie.communityRating !== null);
}

export async function getTopRated(): Promise<MovieListItem[]> {
  const list = await listMovies({ sort: "rating", order: "desc", limit: ROW_SIZE });
  return keepRated(list.data);
}

/** The newest Movies, plus whether the whole catalogue is empty (one EmptyState instead of rows). */
export async function getRecentlyAdded(): Promise<{ movies: MovieListItem[]; catalogueEmpty: boolean }> {
  const list = await listMovies({ sort: "newest", limit: ROW_SIZE });
  return { movies: list.data, catalogueEmpty: list.meta.total === 0 };
}

export async function getGenreRow(genreId: number): Promise<MovieListItem[]> {
  const list = await listMovies({ genreId, sort: "rating", order: "desc", limit: ROW_SIZE });
  return list.data;
}

export async function getGenres(): Promise<Genre[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("genres");
  return unwrap(publicApi.GET("/genres"));
}

/** HOME_GENRES found in the catalogue, in HOME_GENRES order. A missing name is skipped. */
export function pickHomeGenres(genres: Genre[]): Genre[] {
  return HOME_GENRES.flatMap((name) => genres.find((genre) => genre.name === name) ?? []);
}

export const seeAll = {
  topRated: "/movies?sort=rating",
  recentlyAdded: "/movies?sort=newest",
  genre: (genreId: number) => `/movies?genreId=${genreId}&sort=rating`,
};
