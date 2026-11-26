import { Suspense } from "react";
import { GenreRows, RecentlyAddedRow, TopRatedRow } from "@/components/home/home-rows";
import { MovieRowSkeleton } from "@/components/home/row-states";
import { SiteSearch } from "@/components/site-search";
import { HOME_GENRES } from "@/lib/data/home";

// Home (docs/web/SPEC-web-home.md): a hero with search, then rows that each load on their own.
// The hero is static (prerendered); the rows stream in. No cookies are read, so it's the same for everyone.
export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-10 px-4 py-8 md:gap-12 md:px-6 md:py-12 xl:px-8">
      <div className="flex flex-col gap-5">
        <h1 className="max-w-[22ch] text-[32px] leading-9 font-bold md:text-[56px] md:leading-[60px]">
          See how Members rate every Movie, then add your own Score.
        </h1>
        <SiteSearch id="home-search" className="w-full max-w-xl" />
      </div>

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
