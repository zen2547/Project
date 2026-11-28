"use server";

import { revalidateTag } from "next/cache";
import { z } from "zod";
import { memberApi, unwrap } from "@/lib/api/client";
import { MOVIES_TAG } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";
import { addErrorFor, type AddFromTmdbResult } from "@/lib/tmdb-add";

const tmdbId = z.number().int().positive();

/**
 * "Add to Lumen": POST /tmdb/movies/:tmdbId. The Member stays on the search, so they can add several
 * films in a row; the result is the new Movie's id, or a failure code.
 */
export async function addFromTmdb(id: number): Promise<AddFromTmdbResult> {
  const token = await getAccessToken();
  if (!token) return { error: "signed-out" };

  let movieId: number;
  try {
    ({ movieId } = await unwrap(
      memberApi(token).POST("/tmdb/movies/{tmdbId}", { params: { path: { tmdbId: tmdbId.parse(id) } } }),
    ));
  } catch (error) {
    return { error: addErrorFor(error) };
  }

  // Browse and search pick the new Movie up on the next visit (stale-while-revalidate). Not
  // updateTag: that re-renders this search at once, and the film would jump from the TMDB section
  // into the Lumen results while the Member is still adding others.
  revalidateTag(MOVIES_TAG, "max");
  return { movieId };
}
