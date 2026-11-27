import { defineRouting } from "next-intl/routing";

// docs/web/SPEC-web-i18n.md + ADR 0004: English keeps its URLs, Thai lives under /th. The first
// visit follows Accept-Language; NEXT_LOCALE (1 year) remembers a choice made with the switch.
export const routing = defineRouting({
  locales: ["en", "th"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];
