import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { continueWithI18n } from "@/lib/session/continue-with-i18n";
import { handleSession } from "@/lib/session/handle-session";
import { refreshViaApi, singleFlight } from "@/lib/session/refresh";

// Next 16's name for middleware. Picks the language (ADR 0004), then keeps the Member's session
// fresh on every page and Server Action.
const handleI18n = createMiddleware(routing);
const refresh = singleFlight(refreshViaApi(process.env.API_URL ?? "http://localhost:3000"));

export function proxy(request: NextRequest) {
  const i18n = handleI18n(request);
  // A language redirect (`/movies` → `/th/movies`): the next request refreshes the session.
  if (i18n.headers.has("location")) return i18n;
  return handleSession(request, refresh, Date.now(), continueWithI18n(i18n));
}

export const config = {
  // Skip route handlers (/api), static files and images: they never need the session or a language.
  matcher: ["/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
