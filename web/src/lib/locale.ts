import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";

/** The `locale` route param as a Locale (an unknown value falls back to English). */
export const asLocale = (value: string): Locale => (hasLocale(routing.locales, value) ? value : routing.defaultLocale);
