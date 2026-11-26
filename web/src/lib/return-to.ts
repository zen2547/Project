// SPEC-web-session rule 3: returnTo is only ever a same-site path.
const AUTH_PAGES = ["/sign-in", "/sign-up"];

/** Returns a safe in-app path, or "/" for anything that could leave the site. */
export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2000) return "/";
  // Must be a path: starts with "/", but not "//" or "/\" (protocol-relative / backslash tricks).
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  // No control characters (e.g. a newline smuggled into a header).
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) return "/";
  }
  const path = value.split(/[?#]/, 1)[0];
  if (AUTH_PAGES.includes(path)) return "/";
  return value;
}

/** `/sign-in?returnTo=…` for a page, or plain `/sign-in` when the page is Home or an auth page. */
export function signInHref(currentPath: string | null | undefined, page: "/sign-in" | "/sign-up" = "/sign-in") {
  const target = safeReturnTo(currentPath ?? "/");
  return target === "/" ? page : `${page}?returnTo=${encodeURIComponent(target)}`;
}
