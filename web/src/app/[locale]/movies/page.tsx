import { XIcon } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { MovieCard, MovieCardSkeleton } from "@/components/movie/movie-card";
import { Pagination } from "@/components/pagination";
import { currentYear } from "@/lib/current-year";
import { listGenres, listKeywords, listMovies } from "@/lib/data/movies";
import { browseHref, hasFilters, parseMovieQuery, type MovieQuery } from "@/lib/movie-query";
import { BrowseFilters } from "./browse-filters";

export const metadata: Metadata = { title: "Browse Movies" };

const GRID = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";

/** SPEC-web-browse. The heading prerenders; filters and results need the URL, so they stream in. */
export default function BrowsePage({ searchParams }: PageProps<"/[locale]/movies">) {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">Browse Movies</h1>
      <Suspense fallback={<BrowseSkeleton />}>
        <Browse searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Browse({ searchParams }: Pick<PageProps<"/[locale]/movies">, "searchParams">) {
  await connection();
  const query = parseMovieQuery(await searchParams, await currentYear());
  const [genres, keywords, result] = await Promise.all([
    listGenres().catch(() => []),
    query.keywordId ? listKeywords().catch(() => []) : Promise.resolve([]),
    listMovies(query),
  ]);
  const chips = activeFilterChips(query, genres, keywords);
  const lastPage = Math.max(1, Math.ceil(result.meta.total / result.meta.limit));

  return (
    <>
      <BrowseFilters query={query} genres={genres} />
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Active filters">
          {chips.map((chip) => (
            <li key={chip.label}>
              <Link
                href={chip.removeHref}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-secondary px-2.5 py-1 text-sm hover:border-input"
                aria-label={`Remove filter ${chip.label}`}
              >
                {chip.label}
                <XIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {result.meta.total} {result.meta.total === 1 ? "Movie" : "Movies"}
      </p>

      {result.data.length === 0 ? (
        query.page > lastPage && result.meta.total > 0 ? (
          <EmptyState
            title="There's no page that far"
            action={{ href: browseHref({ ...query, page: 1 }), label: "Go to page 1" }}
          />
        ) : hasFilters(query) ? (
          <EmptyState
            title="No Movies match these filters"
            action={{ href: "/movies", label: "Clear filters" }}
          >
            Try another title or remove a filter.
          </EmptyState>
        ) : (
          <EmptyState title="The catalogue is empty">
            Run <code>pnpm prisma db seed</code> or <code>pnpm import:tmdb</code> to add Movies.
          </EmptyState>
        )
      ) : (
        <>
          <ul className={GRID}>
            {result.data.map((movie, i) => (
              // The first 12 cards come in one after another (40ms apart) when a page of results
              // arrives, so a new filter or page reads as a change; the rest are below the fold.
              <li
                key={movie.id}
                className={
                  i < 12
                    ? "fill-mode-backwards motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-500 motion-safe:ease-(--ease-out-expo)"
                    : undefined
                }
                style={i < 12 ? { animationDelay: `${i * 40}ms` } : undefined}
              >
                <MovieCard movie={movie} eager={i < 6} />
              </li>
            ))}
          </ul>
          <Pagination
            page={result.meta.page}
            limit={result.meta.limit}
            total={result.meta.total}
            hrefFor={(page) => browseHref({ ...query, page })}
          />
        </>
      )}
    </>
  );
}

type Chip = { label: string; removeHref: string };

function activeFilterChips(
  query: MovieQuery,
  genres: { id: number; name: string }[],
  keywords: { id: number; name: string }[],
): Chip[] {
  const without = (patch: Partial<MovieQuery>) => browseHref({ ...query, ...patch, page: 1 });
  const chips: Chip[] = [];
  if (query.q) chips.push({ label: `“${query.q}”`, removeHref: without({ q: undefined }) });
  if (query.genreId) {
    const name = genres.find((g) => g.id === query.genreId)?.name ?? "Genre";
    chips.push({ label: name, removeHref: without({ genreId: undefined }) });
  }
  if (query.keywordId) {
    const name = keywords.find((k) => k.id === query.keywordId)?.name ?? "Keyword";
    chips.push({ label: name, removeHref: without({ keywordId: undefined }) });
  }
  if (query.year) chips.push({ label: String(query.year), removeHref: without({ year: undefined }) });
  return chips;
}

function BrowseSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading Movies">
      <div className="h-10 motion-safe:animate-pulse rounded-sm bg-secondary" />
      <div className={GRID}>
        {Array.from({ length: 12 }, (_, i) => (
          <MovieCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
