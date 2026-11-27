"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { memberApi, unwrap } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import { movieTag } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";

// Every action re-reads the session itself (never trusts the client) and reports
// "signed-out" so the page can send the Member to Sign in with returnTo.

export type ActionResult = { ok: true } | { ok: false; reason: "signed-out" | "failed"; message?: string };

const movieId = z.number().int().positive();

async function asMember<T>(run: (api: ReturnType<typeof memberApi>) => Promise<T>): Promise<ActionResult> {
  const token = await getAccessToken();
  if (!token) return { ok: false, reason: "signed-out" };
  try {
    await run(memberApi(token));
    return { ok: true };
  } catch (error) {
    if (isApiError(error, "unauthorized")) return { ok: false, reason: "signed-out" };
    return { ok: false, reason: "failed", message: isApiError(error) ? error.messages[0] : undefined };
  }
}

/** PUT/DELETE /me/watchlist/:id. Idempotent at the API, so double clicks are harmless. */
export async function setInWatchlist(id: number, on: boolean): Promise<ActionResult> {
  const movie = movieId.parse(id);
  return asMember((api) => {
    const params = { params: { path: { movieId: movie } } };
    return unwrap(
      on ? api.PUT("/me/watchlist/{movieId}", params) : api.DELETE("/me/watchlist/{movieId}", params),
    );
  });
}

/** PUT/DELETE /me/watched/:id. */
export async function setWatched(id: number, on: boolean): Promise<ActionResult> {
  const movie = movieId.parse(id);
  return asMember((api) => {
    const params = { params: { path: { movieId: movie } } };
    return unwrap(
      on ? api.PUT("/me/watched/{movieId}", params) : api.DELETE("/me/watched/{movieId}", params),
    );
  });
}

export type ReviewFormState = {
  status?: "saved" | "deleted";
  signedOut?: boolean;
  /** The save failed; `message` is the API's own text (if any). The panel translates it (lib/api/messages). */
  error?: { message?: string };
  fieldErrors?: { score?: string; comment?: string };
};

// These messages are English on purpose: they are looked up in lib/api/messages and shown in the
// Member's language by the Review panel.
const reviewSchema = z.object({
  score: z.coerce.number({ error: "Pick a Score" }).int().min(1, "Pick a Score").max(10, "Pick a Score"),
  comment: z.string().trim().max(2000, "Keep the Comment under 2,000 characters").optional(),
});

/** PUT /movies/:id/review (create or replace), then refresh the cached Movie page (Community Rating). */
export async function saveReview(
  id: number,
  _prev: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const movie = movieId.parse(id);
  const parsed = reviewSchema.safeParse({
    score: formData.get("score") ?? undefined,
    comment: formData.get("comment") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: ReviewFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "score" | "comment";
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors };
  }
  const comment = parsed.data.comment || undefined;
  const result = await asMember((api) =>
    unwrap(
      api.PUT("/movies/{movieId}/review", {
        params: { path: { movieId: movie } },
        body: { score: parsed.data.score, comment },
      }),
    ),
  );
  if (!result.ok) {
    return result.reason === "signed-out"
      ? { signedOut: true }
      : { error: { message: result.message } };
  }
  updateTag(movieTag(movie));
  return { status: "saved" };
}

/** DELETE /movies/:id/review. The Movie stays Watched (V1 rule). */
export async function deleteReview(id: number): Promise<ActionResult> {
  const movie = movieId.parse(id);
  const result = await asMember((api) =>
    unwrap(api.DELETE("/movies/{movieId}/review", { params: { path: { movieId: movie } } })),
  );
  if (result.ok) updateTag(movieTag(movie));
  return result;
}
