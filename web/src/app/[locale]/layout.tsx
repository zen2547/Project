import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Archivo, IBM_Plex_Sans_Thai, Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HeaderAccount } from "@/components/header-account";
import { BackCrossfade } from "@/components/motion/back-crossfade";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { routing } from "@/i18n/routing";
import { clientMessages } from "@/lib/client-messages";
import "../globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["600", "700"] });
// Thai letters only: Latin text keeps Inter/Archivo, Thai falls through to Plex (SPEC-web-i18n).
const plexThai = IBM_Plex_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai"],
  weight: ["400", "500", "600", "700"],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : "en",
    namespace: "Layout",
  });
  return {
    title: { default: "Lumen", template: "%s · Lumen" },
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "Layout" });

  return (
    // suppressHydrationWarning: next-themes sets the class before React hydrates.
    <html
      lang={locale}
      className={`${inter.variable} ${archivo.variable} ${plexThai.variable} dark`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider messages={clientMessages(await getMessages())}>
          <ThemeProvider>
            <a
              href="#main"
              className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
              {t("skipToContent")}
            </a>
            {/* Reads the pathname (a route change scrolls to the top), so it sits behind Suspense. */}
            <Suspense>
              <SmoothScroll />
              <BackCrossfade />
            </Suspense>
            <SiteHeader account={<HeaderAccount />} />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter />
            <Toaster position="bottom-center" />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
