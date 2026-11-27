import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandIntro } from "@/components/home/brand-intro";
import { GenreChips, GenreChipsSkeleton } from "@/components/home/genre-chips";
import { HeroSection, HeroSkeleton } from "@/components/home/hero-section";
import { GenreRows, RecentlyAddedRow, TopRatedRow } from "@/components/home/home-rows";
import { MovieRowSkeleton } from "@/components/home/row-states";
import { SLOGAN } from "@/components/logo";
import { HOME_GENRES } from "@/lib/data/home";

export const metadata: Metadata = { title: { absolute: `Lumen · ${SLOGAN}` } };

// Home (docs/web/SPEC-web-home.md): the hero (the Member's Watchlist, or the highest rated Movies),
// Genre chips, then rows. Every part streams in behind its own <Suspense>. Only the hero reads the
// session; the chips and rows are cached for everyone.
export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-6 md:gap-10 md:px-6 md:py-8 xl:px-8">
      <h1 className="sr-only">Lumen home</h1>
      <BrandIntro />
      <Suspense fallback={<HeroSkeleton />}>
        <HeroSection />
      </Suspense>
      <Suspense fallback={<GenreChipsSkeleton />}>
        <GenreChips />
      </Suspense>
      <Suspense fallback={<MovieRowSkeleton title="Top rated" />}>
        <TopRatedRow />
      </Suspense>
      <Suspense fallback={<MovieRowSkeleton title="Recently added" />}>
        <RecentlyAddedRow />
      </Suspense>
      <Suspense
        fallback={HOME_GENRES.map((name) => (
          <MovieRowSkeleton key={name} title={name} />
        ))}
      >
        <GenreRows />
      </Suspense>
    </div>
  );
}
