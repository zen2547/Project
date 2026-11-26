// SPEC-web-session + capability map "Session cookies". Both cookies are httpOnly (JS can't read them),
// SameSite=Lax and path=/ (decided at T2 so proxy.ts sees the refresh token on every request).

export const ACCESS_COOKIE = "rr_access";
export const REFRESH_COOKIE = "rr_refresh";
export const REFRESH_MAX_AGE = 30 * 24 * 60 * 60; // seconds; matches REFRESH_TOKEN_TTL_DAYS=30

export type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number };

type CookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  secure: boolean;
  maxAge: number;
};

// Secure needs https. Local dev runs on http://localhost, so it's opt-in until there is a deploy.
const secure = process.env.COOKIE_SECURE === "true";

export function accessCookie(token: TokenPair): [string, string, CookieOptions] {
  return [ACCESS_COOKIE, token.accessToken, { httpOnly: true, sameSite: "lax", path: "/", secure, maxAge: token.expiresIn }];
}

export function refreshCookie(token: TokenPair): [string, string, CookieOptions] {
  return [REFRESH_COOKIE, token.refreshToken, { httpOnly: true, sameSite: "lax", path: "/", secure, maxAge: REFRESH_MAX_AGE }];
}

/**
 * Seconds until a JWT expires, read from its payload without verifying it (the API verifies).
 * Used only to decide whether to refresh early. Returns 0 for anything unreadable.
 */
export function secondsUntilExpiry(jwt: string | undefined, nowMs = Date.now()): number {
  if (!jwt) return 0;
  const payload = jwt.split(".")[1];
  if (!payload) return 0;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" ? Math.max(0, Math.floor(json.exp - nowMs / 1000)) : 0;
  } catch {
    return 0;
  }
}
