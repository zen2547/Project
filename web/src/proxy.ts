import type { NextRequest } from "next/server";
import { handleSession } from "@/lib/session/handle-session";
import { refreshViaApi, singleFlight } from "@/lib/session/refresh";

// Next 16's name for middleware. Keeps the Member's session fresh on every page and Server Action.
const refresh = singleFlight(refreshViaApi(process.env.API_URL ?? "http://localhost:3000"));

export function proxy(request: NextRequest) {
  return handleSession(request, refresh);
}

export const config = {
  // Skip static files and images: they never need the session.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
