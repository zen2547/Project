import { NextResponse } from "next/server";
import type { Continue } from "./handle-session";

const OVERRIDES = "x-middleware-override-headers";
const REQUEST_HEADER = "x-middleware-request-";

/**
 * proxy.ts runs next-intl first, then the session refresh (ADR 0004). When next-intl doesn't
 * redirect, its response may rewrite `/movies` to `/en/movies`, set NEXT_LOCALE and pass request
 * headers; the session refresh may pass new cookies to this render. This builds one response
 * carrying both.
 */
export function continueWithI18n(i18n: NextResponse): Continue {
  return (init) => {
    const rewrite = i18n.headers.get("x-middleware-rewrite");
    const response = rewrite ? NextResponse.rewrite(rewrite, init) : NextResponse.next(init);

    for (const cookie of i18n.cookies.getAll()) response.cookies.set(cookie);

    const names = new Set(
      [response.headers.get(OVERRIDES), i18n.headers.get(OVERRIDES)]
        .flatMap((list) => list?.split(",") ?? [])
        .map((name) => name.trim())
        .filter(Boolean),
    );
    i18n.headers.forEach((value, key) => {
      if (key === "x-middleware-rewrite" || key === "x-middleware-next" || key === OVERRIDES) return;
      if (key === "set-cookie") return; // copied above
      // The session's request headers (fresh cookies) win over next-intl's copy of the old ones.
      if (!response.headers.has(key)) response.headers.set(key, value);
    });
    if (names.size > 0) response.headers.set(OVERRIDES, [...names].join(","));
    // Every overridden request header needs its value; fall back to the request's own via next-intl.
    for (const name of names) {
      if (!response.headers.has(REQUEST_HEADER + name)) {
        const value = i18n.headers.get(REQUEST_HEADER + name);
        if (value !== null) response.headers.set(REQUEST_HEADER + name, value);
      }
    }
    return response;
  };
}
