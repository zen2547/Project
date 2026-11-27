import { NextResponse, type NextRequest } from "next/server";
import { signInHref } from "@/lib/return-to";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookie, refreshCookie, secondsUntilExpiry } from "./cookies";
import type { RefreshCall } from "./refresh";

/** Refresh this many seconds before the access token expires, so a render never starts with a dying token. */
export const REFRESH_EARLY_SECONDS = 60;

/** The page's path without a language prefix (`/th/me` → `/me`), and that prefix (`/th` or ""). */
function splitLocale(pathname: string): { prefix: string; path: string } {
  const match = /^\/th(?=\/|$)/.exec(pathname);
  return match ? { prefix: "/th", path: pathname.slice(3) || "/" } : { prefix: "", path: pathname };
}

const isMemberPage = (pathname: string) => {
  const { path } = splitLocale(pathname);
  return path === "/me" || path.startsWith("/me/");
};

/** How to continue the request. proxy.ts passes one that keeps next-intl's rewrite and cookie. */
export type Continue = (init?: { request: { headers: Headers } }) => NextResponse;

/**
 * SPEC-web-session rules 4–5, run by proxy.ts on every page request and Server Action:
 * - access token fine → continue
 * - access token missing or expiring and a refresh token exists → refresh once, then write the new
 *   cookies on the response AND on the request, so this very render already sees the new token
 * - refresh rejected → clear both cookies, continue as a Guest (or go to Sign in for /me/*)
 * - API unreachable → leave everything alone; the page shows its own error
 */
export async function handleSession(
  request: NextRequest,
  refresh: RefreshCall,
  nowMs = Date.now(),
  next: Continue = (init) => NextResponse.next(init),
) {
  const { pathname, search } = request.nextUrl;
  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (access && secondsUntilExpiry(access, nowMs) > REFRESH_EARLY_SECONDS) return next();

  if (!refreshToken) {
    return isMemberPage(pathname) && !access ? toSignIn(request, pathname + search) : next();
  }

  const outcome = await refresh(refreshToken);

  if (outcome.kind === "ok") {
    const [aName, aValue, aOpts] = accessCookie(outcome.tokens);
    const [rName, rValue, rOpts] = refreshCookie(outcome.tokens);
    request.cookies.set(aName, aValue);
    request.cookies.set(rName, rValue);
    const response = next({ request: { headers: request.headers } });
    response.cookies.set(aName, aValue, aOpts);
    response.cookies.set(rName, rValue, rOpts);
    return response;
  }

  if (outcome.kind === "rejected") {
    if (isMemberPage(pathname)) return toSignIn(request, pathname + search);
    request.cookies.delete(ACCESS_COOKIE);
    request.cookies.delete(REFRESH_COOKIE);
    const response = next({ request: { headers: request.headers } });
    clear(response);
    return response;
  }

  return next();
}

function toSignIn(request: NextRequest, current: string) {
  // Sign in in the page's own language, coming back to the page (without its prefix: the action
  // adds the language again when it redirects).
  const { prefix, path } = splitLocale(current);
  const response = NextResponse.redirect(new URL(prefix + signInHref(path), request.url));
  clear(response);
  return response;
}

function clear(response: NextResponse) {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
}
