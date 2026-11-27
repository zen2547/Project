import type { Locale } from "@/i18n/routing";
import type { Certification } from "@/lib/api/types";

/** 148 → "2h 28m" / "2 ชม. 28 นาที"; 45 → "45m" / "45 นาที"; null → "" (missing data is left out, never "N/A"). */
export function formatRuntime(minutes: number | null | undefined, locale: Locale): string {
  if (!minutes || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (locale === "th") return h ? `${h} ชม. ${m} นาที` : `${m} นาที`;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** The enum as audiences know it; NOT_RATED is not shown. */
export function certificationLabel(c: Certification | null | undefined): string {
  if (!c || c === "NOT_RATED") return "";
  return c.replace("_", "-");
}

// Film years are always Christian-era, so Thai uses the Gregorian calendar ("27 พ.ย. 2026", never
// 2569). Digits stay Western (SPEC-web-i18n → Dates).
const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", th: "th-TH-u-ca-gregory" };

const formats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(locale: Locale, month: "short" | "long") {
  const key = `${locale}:${month}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month, year: "numeric", timeZone: "UTC" });
    formats.set(key, format);
  }
  return format;
}

/** "2026-11-12T08:00:00Z" → "12 Nov 2026" (en) / "12 พ.ย. 2026" (th). */
export const formatDate = (iso: string, locale: Locale) => dateFormat(locale, "short").format(new Date(iso));
/** "1970-07-30" → "30 July 1970" / "30 กรกฎาคม 1970" (birth dates). */
export const formatLongDate = (iso: string, locale: Locale) => dateFormat(locale, "long").format(new Date(iso));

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
