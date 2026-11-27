import { XIcon } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { MovieCard, MovieCardSkeleton } from "@/components/movie/movie-card";
import { Pagination } from "@/components/pagination";
import { currentYear } from "@/lib/current-year";
import { getMyServiceIds } from "@/lib/data/me";
import { listGenres, listKeywords, listMovies } from "@/lib/data/movies";
import type { Locale } from "@/i18n/routing";
import { asLocale } from "@/lib/locale";
import { browseHref, hasFilters, parseMovieQuery, type MovieQuery } from "@/lib/movie-query";
import { genreName } from "@/lib/movie-text";
import { BrowseFilters } from "./browse-filters";
import { TmdbSection, TmdbSectionSkeleton } from "./tmdb-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/movies">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "Browse" });
  return { title: t("title") };
}

const GRID = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";

/** SPEC-web-browse. The heading prerenders; filters and results need the URL, so they stream in. */
export default function BrowsePage({ searchParams }: PageProps<"/[locale]/movies">) {
  const t = useTranslations("Browse");
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">{t("title")}</h1>
      <Suspense fallback={<BrowseSkeleton />}>
        <Browse searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Browse({ searchParams }: Pick<PageProps<"/[locale]/movies">, "searchParams">) {
  await connection();
  const t = await getTranslations("Browse");
  const tc = await getTranslations("Common");
  const locale = asLocale(await getLocale());
  const parsed = parseMovieQuery(await searchParams, await currentYear());
  // "Ready to watch on my apps" needs a Member with at least one My Service; for anyone else
  // ?ready=1 is ignored (and the switch is not shown).
  const myServiceIds = await getMyServiceIds();
  const canBeReady = myServiceIds.length > 0;
  const query: MovieQuery = { ...parsed, ready: parsed.ready && canBeReady ? true : undefined };
  const [genres, keywords, result] = await Promise.all([
    listGenres().catch(() => []),
    query.keywordId ? listKeywords().catch(() => []) : Promise.resolve([]),
    listMovies(query, undefined, query.ready ? myServiceIds : []),
  ]);
  const chips = activeFilterChips(query, genres, keywords, locale, {
    genre: t("genreFallback"),
    keyword: t("keywordFallback"),
    ready: t("readyChip"),
  });
  const lastPage = Math.max(1, Math.ceil(result.meta.total / result.meta.limit));
  // "More from TMDB" answers a title search only: TMDB can't apply the other filters, so with any of
  // them on (or past page 1) the section stays out.
  const tmdbQuery =
    query.q && !query.genreId && !query.keywordId && !query.year && !query.ready && query.page === 1
      ? { ...query, q: query.q }
      : null;
  const noMatch = (
    <EmptyState title={t("noMatch")} action={{ href: "/movies", label: t("clearFilters") }}>
      {t("noMatchHint")}
    </EmptyState>
  );

  return (
    <>
      <BrowseFilters query={query} genres={genres} canBeReady={canBeReady} />
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={t("activeFilters")}>
          {chips.map((chip) => (
            <li key={chip.label}>
              <Link
                href={chip.removeHref}
                className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-secondary px-2.5 py-1 text-sm hover:border-input"
                aria-label={t("removeFilter", { label: chip.label })}
              >
                {chip.label}
                <XIcon className="size-3.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {tc("movieCount", { count: result.meta.total })}
      </p>

      {result.data.length === 0 ? (
        query.page > lastPage && result.meta.total > 0 ? (
          <EmptyState
            title={t("noPage")}
            action={{ href: browseHref({ ...query, page: 1 }), label: t("goToFirst") }}
          />
        ) : hasFilters(query) ? (
          tmdbQuery ? (
            // Lumen has nothing for this title: TMDB's matches come first, in the empty state's place.
            <Suspense fallback={<TmdbSectionSkeleton />}>
              <TmdbSection query={tmdbQuery} emptyState={noMatch} />
            </Suspense>
          ) : (
            noMatch
          )
        ) : (
          <EmptyState title={t("emptyCatalogue")}>
            {t.rich("emptyCatalogueHint", { code: (chunks) => <code>{chunks}</code> })}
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
          {tmdbQuery && (
            <Suspense fallback={<TmdbSectionSkeleton />}>
              <TmdbSection query={tmdbQuery} />
            </Suspense>
          )}
        </>
      )}
    </>
  );
}

type Chip = { label: string; removeHref: string };

function activeFilterChips(
  query: MovieQuery,
  genres: { id: number; name: string; nameTh?: string | null }[],
  keywords: { id: number; name: string }[],
  locale: Locale,
  fallback: { genre: string; keyword: string; ready: string },
): Chip[] {
  const without = (patch: Partial<MovieQuery>) => browseHref({ ...query, ...patch, page: 1 });
  const chips: Chip[] = [];
  if (query.q) chips.push({ label: `“${query.q}”`, removeHref: without({ q: undefined }) });
  if (query.genreId) {
    const genre = genres.find((g) => g.id === query.genreId);
    const name = genre ? genreName(genre, locale) : fallback.genre;
    chips.push({ label: name, removeHref: without({ genreId: undefined }) });
  }
  if (query.keywordId) {
    const name = keywords.find((k) => k.id === query.keywordId)?.name ?? fallback.keyword;
    chips.push({ label: name, removeHref: without({ keywordId: undefined }) });
  }
  if (query.year) chips.push({ label: String(query.year), removeHref: without({ year: undefined }) });
  if (query.ready) chips.push({ label: fallback.ready, removeHref: without({ ready: undefined }) });
  return chips;
}

function BrowseSkeleton() {
  const t = useTranslations("Browse");
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("loading")}>
      <div className="h-10 motion-safe:animate-pulse rounded-sm bg-secondary" />
      <div className={GRID}>
        {Array.from({ length: 12 }, (_, i) => (
          <MovieCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
