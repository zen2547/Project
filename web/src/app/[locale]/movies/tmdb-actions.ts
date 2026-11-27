"use server";

import { hasLocale } from "next-intl";
import { updateTag } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { memberApi, unwrap } from "@/lib/api/client";
import { MOVIES_TAG } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";
import { addErrorFor, type AddFromTmdbResult } from "@/lib/tmdb-add";

const tmdbId = z.number().int().positive();

/**
 * "Add to Lumen": POST /tmdb/movies/:tmdbId, then the Movie page. The page binds its language as the
 * first argument, like the auth actions (Server Actions can't read the [locale] root param). Returns
 * only on failure, as a code; success ends in a redirect.
 */
export async function addFromTmdb(locale: string, id: number): Promise<AddFromTmdbResult> {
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

  // The new Movie belongs in Browse and in search results straight away.
  updateTag(MOVIES_TAG);
  return redirect({
    href: `/movies/${movieId}`,
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  });
}
