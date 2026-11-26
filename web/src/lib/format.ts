import type { Certification } from "@/lib/api/types";

/** 148 → "2h 28m"; 45 → "45m"; null → "" (missing data is left out, never "N/A"). */
export function formatRuntime(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** The enum as audiences know it; NOT_RATED is not shown. */
export function certificationLabel(c: Certification | null | undefined): string {
  if (!c || c === "NOT_RATED") return "";
  return c.replace("_", "-");
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const longDateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11-12T08:00:00Z" → "12 Nov 2026". */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));
/** "1970-07-30" → "30 July 1970" (birth dates). */
export const formatLongDate = (iso: string) => longDateFormat.format(new Date(iso));

/**
 * The YouTube video id from a watch / youtu.be / embed URL, or null (e.g. the seed's search links,
 * which can only be opened, not embedded).
 */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else if (u.pathname.startsWith("/embed/")) id = u.pathname.split("/")[2] ?? null;
    }
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
