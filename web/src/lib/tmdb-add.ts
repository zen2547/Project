import { isApiError } from "@/lib/api/errors";
import type { ApiMessageKey } from "@/lib/api/messages";

// SPEC-add-from-tmdb: how "Add to Lumen" can fail, as codes. A Server Action file may only export
// async functions, so the types and the mapper live here.

/** A key of the `Errors` namespace: the Member reads it in their language, never English text. */
export type AddFromTmdbError = Extract<
  ApiMessageKey,
  "tmdbNotFound" | "tmdbNoReleaseDate" | "tmdbRateLimited" | "tmdbNotSetUp" | "tmdbUnreachable" | "generic"
>;

/** `signed-out`: the session ended, so the page sends the Member to Sign in instead of a toast. */
export type AddFromTmdbResult = { movieId: number } | { error: AddFromTmdbError | "signed-out" };

/** What the Member should read for each way POST /tmdb/movies/:tmdbId can fail. */
export function addErrorFor(error: unknown): AddFromTmdbError | "signed-out" {
  if (!isApiError(error)) return "generic";
  switch (error.status) {
    case 401:
      return "signed-out";
    case 404:
      return "tmdbNotFound";
    case 422:
      return "tmdbNoReleaseDate";
    case 429:
      return "tmdbRateLimited";
    case 503:
      return "tmdbNotSetUp";
    case 502:
      return "tmdbUnreachable";
    default:
      return error.kind === "network" ? "tmdbUnreachable" : "generic";
  }
}
