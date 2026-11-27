import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SLOGAN } from "@/components/logo";
import { asLocale } from "@/lib/locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "About" });
  return { title: t("metaTitle") };
}

export default function AboutPage() {
  const t = useTranslations("About");
  const tc = useTranslations("Common");
  return (
    <article className="mx-auto w-full max-w-[65ch] px-4 py-12 md:px-0">
      <h1 className="mb-2 text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">{t("title")}</h1>
      <p className="mb-6 font-heading text-lg text-gold-text">{SLOGAN}</p>
      <div className="space-y-4 text-base leading-6">
        <p>{t("intro")}</p>
        <p>{t("data")}</p>
        <p className="text-muted-foreground">{tc("tmdbNotice")}</p>
      </div>
    </article>
  );
}
