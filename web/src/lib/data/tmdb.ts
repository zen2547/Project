import "server-only";
import { unstable_rethrow } from "next/navigation";
import { memberApi, unwrap } from "@/lib/api/client";
import type { TmdbSearchItem } from "@/lib/api/types";

// SPEC-add-from-tmdb: the only reads that reach TMDB (through the API) while a page renders. Member
// only and never cached here: the answer depends on who asks (the API limits each Member) and on
// which films Lumen has right now. The API caches TMDB's search itself for 10 minutes.

/** How many TMDB matches the search page shows. */
export const TMDB_RESULT_LIMIT = 10;

/**
 * TMDB matches for a title, up to TMDB_RESULT_LIMIT. Empty when there are none or the API can't
 * answer (503 not set up, 429, TMDB down): the section then stays hidden instead of showing an error.
 */
export async function searchTmdb(token: string, q: string): Promise<TmdbSearchItem[]> {
  try {
    const result = await unwrap(memberApi(token).GET("/tmdb/search", { params: { query: { q } } }));
    return result.data.slice(0, TMDB_RESULT_LIMIT);
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}
