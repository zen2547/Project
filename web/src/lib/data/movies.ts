import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicApi, unwrap } from "@/lib/api/client";
import type { MovieQuery } from "@/lib/movie-query";
import { BROWSE_LIMIT } from "@/lib/movie-query";

// Public catalogue reads. Cached on the server for a minute (cacheLife "minutes"); a Review write
// calls updateTag(movieTag(id)) so the Community Rating updates straight away (SPEC-web-reviews).
// Callers sit behind <Suspense> and run at request time, never during `next build`.

export const movieTag = (id: number) => `movie:${id}`;
export const MOVIES_TAG = "movies";

export async function listMovies(query: MovieQuery, limit = BROWSE_LIMIT) {
  "use cache";
  cacheLife("minutes");
  cacheTag(MOVIES_TAG);
  const { page, sort, order, q, genreId, keywordId, year } = query;
  return unwrap(
    publicApi.GET("/movies", { params: { query: { page, limit, sort, order, q, genreId, keywordId, year } } }),
  );
}

export async function listGenres() {
  "use cache";
  cacheLife("hours");
  cacheTag("genres");
  return unwrap(publicApi.GET("/genres"));
}

export async function listKeywords() {
  "use cache";
  cacheLife("hours");
  cacheTag("keywords");
  return unwrap(publicApi.GET("/keywords"));
}

export async function getMovie(id: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(movieTag(id), MOVIES_TAG);
  return unwrap(publicApi.GET("/movies/{id}", { params: { path: { id } } }));
}

export async function getCredits(id: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(movieTag(id));
  return unwrap(publicApi.GET("/movies/{movieId}/credits", { params: { path: { movieId: id } } }));
}

export async function getMovieReviews(id: number, page: number, limit = 10) {
  "use cache";
  cacheLife("minutes");
  cacheTag(movieTag(id));
  return unwrap(publicApi.GET("/movies/{movieId}/reviews", { params: { path: { movieId: id }, query: { page, limit } } }));
}
