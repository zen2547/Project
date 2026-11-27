import "server-only";
import { unstable_rethrow } from "next/navigation";
import { memberApi, unwrap } from "@/lib/api/client";
import { getAccessToken } from "@/lib/session/server";

// Personal reads: never cached, always behind <Suspense> (they read the session cookie).

/** The Member's state for one Movie, or null for a Guest. */
export async function getMyMovieState(movieId: number) {
  const token = await getAccessToken();
  if (!token) return null;
  return unwrap(memberApi(token).GET("/me/movies/{movieId}", { params: { path: { movieId } } }));
}

export async function getMyWatchlist(token: string, page: number, limit = 24) {
  return unwrap(memberApi(token).GET("/me/watchlist", { params: { query: { page, limit } } }));
}

export async function getMyWatched(token: string, page: number, limit = 24) {
  return unwrap(memberApi(token).GET("/me/watched", { params: { query: { page, limit } } }));
}

export async function getMyReviews(token: string, page: number, limit = 20) {
  return unwrap(memberApi(token).GET("/me/reviews", { params: { query: { page, limit } } }));
}

/** The Member's My Services (SPEC-where-to-watch), sorted by name by the API. */
export async function getMyServices(token: string) {
  return unwrap(memberApi(token).GET("/me/services"));
}

/** My Services ids for whoever is signed in; empty for a Guest or when the call fails. */
export async function getMyServiceIds(): Promise<number[]> {
  const token = await getAccessToken();
  if (!token) return [];
  try {
    return (await getMyServices(token)).data.map((s) => s.id);
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}
