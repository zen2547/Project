import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { asLocale } from "@/lib/locale";
import { LibraryPage } from "../library-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/me/watchlist">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "Library" });
  return { title: t("watchlistTitle") };
}

export default function WatchlistPage({ searchParams }: PageProps<"/[locale]/me/watchlist">) {
  return <LibraryPage list="watchlist" searchParams={searchParams} />;
}
