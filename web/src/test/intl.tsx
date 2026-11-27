import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import en from "../../messages/en.json";
import th from "../../messages/th.json";

/** A Testing Library wrapper for one language: render(ui, { wrapper: intlWrapper("th") }). */
export function intlWrapper(locale: "en" | "th") {
  return function IntlWrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale={locale} messages={locale === "th" ? th : en} timeZone="UTC">
        {children}
      </NextIntlClientProvider>
    );
  };
}
