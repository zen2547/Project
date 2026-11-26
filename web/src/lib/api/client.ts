import "server-only";
import createClient from "openapi-fetch";
import { ApiError, messagesFrom } from "./errors";
import type { paths } from "./schema";

// Server-only: the browser never talks to the API (ADR 0002). Importing this module from a
// Client Component fails the build because of `server-only`.
const baseUrl = process.env.API_URL ?? "http://localhost:3000";

/** Calls that need no session: public reads, sign in, sign up, refresh, sign out. */
export const publicApi = createClient<paths>({ baseUrl });

/** Calls made for a signed-in Member, with their access token as a Bearer header. */
export function memberApi(accessToken: string) {
  return createClient<paths>({ baseUrl, headers: { Authorization: `Bearer ${accessToken}` } });
}

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/**
 * Turns an openapi-fetch result into its data, or throws an ApiError with the API's messages.
 * A fetch that never reached the API (API down) becomes ApiError(kind "network").
 */
export async function unwrap<T>(call: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await call;
  } catch {
    throw new ApiError(0, ["Can't reach the ReelRate API. Is it running?"], "network");
  }
  if (!result.response.ok) {
    throw new ApiError(result.response.status, messagesFrom(result.error, result.response.status));
  }
  return result.data as T;
}
