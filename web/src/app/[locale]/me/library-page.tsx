import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { MovieCardSkeleton } from "@/components/movie/movie-card";
import { Pagination } from "@/components/pagination";
import { redirect } from "@/i18n/navigation";
import { isApiError } from "@/lib/api/errors";
import { getMyWatched, getMyWatchlist } from "@/lib/data/me";
import { signInHref } from "@/lib/return-to";
import { getAccessToken } from "@/lib/session/server";
import { LibraryGrid } from "./library-grid";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Message keys (namespace Library) for each list.
const COPY = {
  watchlist: { title: "watchlistTitle", empty: "watchlistEmpty", hint: "watchlistHint" },
  watched: { title: "watchedTitle", empty: "watchedEmpty", hint: "watchedHint" },
} as const;

export const pageNumber = (raw: string | string[] | undefined) =>
  Math.max(1, Number.parseInt(typeof raw === "string" ? raw : "1", 10) || 1);

/** /me/watchlist and /me/watched: Member-only, never cached (SPEC-web-library). */
export function LibraryPage({ list, searchParams }: { list: "watchlist" | "watched"; searchParams: SearchParams }) {
  const t = useTranslations("Library");
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-2 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">{t(COPY[list].title)}</h1>
      <Suspense fallback={<GridSkeleton />}>
        <LibraryContent list={list} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LibraryContent({ list, searchParams }: { list: "watchlist" | "watched"; searchParams: SearchParams }) {
  const t = await getTranslations("Library");
  const tc = await getTranslations("Common");
  const page = pageNumber((await searchParams).page);
  const path = `/me/${list}${page > 1 ? `?page=${page}` : ""}`;
  const token = await getAccessToken();
  if (!token) return redirect({ href: signInHref(path), locale: await getLocale() });

  let result;
  try {
    result = list === "watchlist" ? await getMyWatchlist(token, page) : await getMyWatched(token, page);
  } catch (error) {
    if (isApiError(error, "unauthorized")) return redirect({ href: signInHref(path), locale: await getLocale() });
    throw error;
  }
  const movies = result.data.map((item) => item.movie);
  const { total } = result.meta;

  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">{total > 0 && tc("movieCount", { count: total })}</p>
      {movies.length === 0 ? (
        <EmptyState title={t(COPY[list].empty)} action={{ href: "/movies", label: tc("browseMovies") }}>
          {t(COPY[list].hint)}
        </EmptyState>
      ) : (
        <>
          <LibraryGrid key={`${list}-${page}-${movies.map((m) => m.id).join(",")}`} list={list} movies={movies} page={page} />
          <Pagination page={result.meta.page} limit={result.meta.limit} total={total} hrefFor={(p) => `/me/${list}${p > 1 ? `?page=${p}` : ""}`} />
        </>
      )}
    </>
  );
}

function GridSkeleton() {
  const t = useTranslations("Common");
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" aria-busy="true" aria-label={t("loading")}>
      {Array.from({ length: 6 }, (_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  );
}
