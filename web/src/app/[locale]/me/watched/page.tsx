import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { asLocale } from "@/lib/locale";
import { LibraryPage } from "../library-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/me/watched">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "Library" });
  return { title: t("watchedTitle") };
}

export default function WatchedPage({ searchParams }: PageProps<"/[locale]/me/watched">) {
  return <LibraryPage list="watched" searchParams={searchParams} />;
}
