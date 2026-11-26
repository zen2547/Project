import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { memberApi, unwrap } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";
import type { Profile } from "@/lib/api/types";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookie, refreshCookie, type TokenPair } from "./cookies";

// Reading cookies is request-time data: with Cache Components every caller must sit behind <Suspense>.

export async function getAccessToken(): Promise<string | null> {
  return (await cookies()).get(ACCESS_COOKIE)?.value ?? null;
}

export async function getRefreshToken(): Promise<string | null> {
  return (await cookies()).get(REFRESH_COOKIE)?.value ?? null;
}

/** Server Actions only: write both httpOnly cookies after Sign in / Sign up. */
export async function setSession(tokens: TokenPair) {
  const jar = await cookies();
  jar.set(...accessCookie(tokens));
  jar.set(...refreshCookie(tokens));
}

/** Server Actions only. */
export async function clearSession() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

/**
 * The signed-in Member (GET /auth/me), or null for a Guest or a session the API no longer accepts.
 * Memoised per request, so the header and the page share one call.
 */
export const getCurrentMember = cache(async (): Promise<Profile | null> => {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    return await unwrap(memberApi(token).GET("/auth/me"));
  } catch (error) {
    if (isApiError(error, "unauthorized")) return null;
    throw error;
  }
});
