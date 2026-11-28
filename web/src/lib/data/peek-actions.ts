"use server";

import { z } from "zod";
import { getMyMovieState, getMyServiceIds } from "@/lib/data/me";
import { getMovie } from "@/lib/data/movies";
import { certificationLabel, formatRuntime } from "@/lib/format";
import { asLocale } from "@/lib/locale";
import { genreName } from "@/lib/movie-text";
import { pickReadyLink, type PeekData } from "@/lib/peek";

const input = z.object({ id: z.number().int().positive(), locale: z.string() });

/**
 * Home hover peek (SPEC-web-motion, 6): the details the row's card does not carry, read when a peek
 * opens. A Server Action, not a route handler: it is called from the client on demand, its POST
 * response is never cached by the browser or a CDN, and it reuses the cached `getMovie` (public,
 * one minute, shared by everyone) next to the two personal reads (session cookie: My Services and
 * Watchlist state), which are never cached. The result is built per request, so nothing personal
 * can leak between Members.
 */
export async function getMoviePeek(id: number, locale: string): Promise<PeekData> {
  const parsed = input.safeParse({ id, locale });
  if (!parsed.success) return { ok: false };
  const lang = asLocale(parsed.data.locale);
  try {
    const [movie, state, mineIds] = await Promise.all([
      getMovie(parsed.data.id),
      getMyMovieState(parsed.data.id).catch(() => null),
      getMyServiceIds(),
    ]);
    const member = state !== null;
    return {
      ok: true,
      backdropUrl: movie.photos[0]?.url ?? null,
      year: movie.releaseYear,
      certification: certificationLabel(movie.certification),
      runtime: formatRuntime(movie.runtimeMinutes, lang),
      genres: movie.genres.slice(0, 3).map((g) => genreName(g, lang)),
      rating: movie.communityRating,
      member,
      inWatchlist: state?.inWatchlist ?? false,
      ready: pickReadyLink(movie.streamingLinks, member, mineIds),
    };
  } catch {
    return { ok: false };
  }
}
