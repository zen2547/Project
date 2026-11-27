import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { getHero } from "@/lib/data/hero";
import { asLocale } from "@/lib/locale";
import { HomeHero } from "./hero";

// Reads the session (the Watchlist), so the page renders it behind its own <Suspense>.
export async function HeroSection() {
  const hero = await getHero(asLocale(await getLocale()));
  if (hero.movies.length === 0) return null;
  const t = await getTranslations("Home");
  return <HomeHero heading={hero.source === "watchlist" ? t("heroWatchlist") : t("heroTopRated")} movies={hero.movies} />;
}

export function HeroSkeleton() {
  const t = useTranslations("Hero");
  return (
    <div
      aria-busy="true"
      aria-label={t("loading")}
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr] lg:gap-x-6"
    >
      <div className="h-7 w-48 rounded-sm bg-secondary motion-safe:animate-pulse lg:col-start-2" />
      <div className="aspect-[4/5] rounded-xl bg-secondary motion-safe:animate-pulse sm:aspect-video lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:aspect-auto lg:h-[440px]" />
      <div className="hidden flex-col gap-2 lg:col-start-2 lg:row-start-2 lg:flex">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 p-2">
            <div className="aspect-video w-28 rounded-md bg-secondary motion-safe:animate-pulse" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-3 w-4/5 rounded-sm bg-secondary motion-safe:animate-pulse" />
              <div className="h-2.5 w-1/2 rounded-sm bg-secondary motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
