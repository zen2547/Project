import { NextResponse, type NextRequest } from "next/server";
import { signInHref } from "@/lib/return-to";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookie, refreshCookie, secondsUntilExpiry } from "./cookies";
import type { RefreshCall } from "./refresh";

/** Refresh this many seconds before the access token expires, so a render never starts with a dying token. */
export const REFRESH_EARLY_SECONDS = 60;

const isMemberPage = (pathname: string) => pathname === "/me" || pathname.startsWith("/me/");

/**
 * SPEC-web-session rules 4–5, run by proxy.ts on every page request and Server Action:
 * - access token fine → continue
 * - access token missing or expiring and a refresh token exists → refresh once, then write the new
 *   cookies on the response AND on the request, so this very render already sees the new token
 * - refresh rejected → clear both cookies, continue as a Guest (or go to Sign in for /me/*)
 * - API unreachable → leave everything alone; the page shows its own error
 */
export async function handleSession(request: NextRequest, refresh: RefreshCall, nowMs = Date.now()) {
  const { pathname, search } = request.nextUrl;
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (access && secondsUntilExpiry(access, nowMs) > REFRESH_EARLY_SECONDS) return NextResponse.next();

  if (!refreshToken) {
    return isMemberPage(pathname) && !access ? toSignIn(request, pathname + search) : NextResponse.next();
  }

  const outcome = await refresh(refreshToken);

  if (outcome.kind === "ok") {
    const [aName, aValue, aOpts] = accessCookie(outcome.tokens);
    const [rName, rValue, rOpts] = refreshCookie(outcome.tokens);
    request.cookies.set(aName, aValue);
    request.cookies.set(rName, rValue);
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.cookies.set(aName, aValue, aOpts);
    response.cookies.set(rName, rValue, rOpts);
    return response;
  }

  if (outcome.kind === "rejected") {
    if (isMemberPage(pathname)) return toSignIn(request, pathname + search);
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    clear(response);
    return response;
  }

  return NextResponse.next();
}

function toSignIn(request: NextRequest, returnTo: string) {
  const response = NextResponse.redirect(new URL(signInHref(returnTo), request.url));
  clear(response);
  return response;
}

function clear(response: NextResponse) {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
}
