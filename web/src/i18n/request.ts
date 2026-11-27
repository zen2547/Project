import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import * as rootParams from "next/root-params";
import { notFound } from "next/navigation";
import { routing } from "./routing";

// The language comes from the [locale] segment (a root param), never from a header or cookie, so
// pages stay prerendered (ADR 0004). Cached functions pass `locale` to getTranslations themselves.
export default getRequestConfig(async ({ locale }) => {
  let current = locale;
  if (!current) {
    const param = await rootParams.locale();
    if (!hasLocale(routing.locales, param)) notFound();
    current = param;
  }
  if (!hasLocale(routing.locales, current)) notFound();
  return {
    locale: current,
    messages: (await import(`../../messages/${current}.json`)).default,
    timeZone: "UTC",
  };
});
