import "server-only";
import type { MovieCardData } from "@/lib/api/types";
import { getMyServices, getMyWatchlist } from "@/lib/data/me";
import { listMovies } from "@/lib/data/movies";
import { BROWSE_LIMIT } from "@/lib/movie-query";
import { getAccessToken } from "@/lib/session/server";

// Home → "Ready to watch tonight" (SPEC-where-to-watch → Web). The API has no "Watchlist ∩ My
// Services" call, so the web intersects two reads: Movies with an Included or Free link on the
// Member's services, and the first page of their Watchlist (the API's page size is at most 50).
// Reads the session, so it is called from behind <Suspense> only.

export const READY_ROW_SIZE = 12;
const WATCHLIST_PAGE = 50;

/** Watchlist Movies that are also in `ready`, in Watchlist order, at most `size`. */
export function readyFromWatchlist(
  watchlist: MovieCardData[],
  ready: { id: number }[],
  size = READY_ROW_SIZE,
): MovieCardData[] {
  const readyIds = new Set(ready.map((m) => m.id));
  return watchlist.filter((m) => readyIds.has(m.id)).slice(0, size);
}

/** Empty for a Guest, a Member with no My Services, or when nothing on the Watchlist is ready. */
export async function getReadyTonight(): Promise<MovieCardData[]> {
  const token = await getAccessToken();
  if (!token) return [];
  const serviceIds = (await getMyServices(token)).data.map((s) => s.id);
  if (serviceIds.length === 0) return [];
  const [available, watchlist] = await Promise.all([
    listMovies({ page: 1, sort: "newest", order: "desc" }, BROWSE_LIMIT, serviceIds),
    getMyWatchlist(token, 1, WATCHLIST_PAGE),
  ]);
  return readyFromWatchlist(
    watchlist.data.map((item) => item.movie),
    available.data,
  );
}
