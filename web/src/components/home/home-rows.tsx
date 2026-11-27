import { getLocale, getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import type { Genre } from "@/lib/api/types";
import {
  getGenreRow,
  getGenres,
  getRecentlyAdded,
  getTopRated,
  pickHomeGenres,
  seeAll,
} from "@/lib/data/home";
import { asLocale } from "@/lib/locale";
import { genreName } from "@/lib/movie-text";
import { getReadyTonight } from "@/lib/data/ready-tonight";
import { MovieRow } from "./movie-row";
import { MovieRowSkeleton, RowError } from "./row-states";

// The Home rows (docs/web/SPEC-web-home.md). Each one sits in its own <Suspense> on the page and
// catches its own failed API call (rule 1), so one failing call shows that row's error and nothing
// else. `connection()` keeps them out of `next build`: the API is only called at request time, and
// the fetchers' "use cache" shares the result between visitors.

type Loaded<T> = { ok: true; data: T } | { ok: false };

/** Runs a row's API call; a failure becomes `{ ok: false }` (Next's own control-flow errors still pass). */
async function load<T>(call: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await call() };
  } catch (error) {
    unstable_rethrow(error);
    return { ok: false };
  }
}

/**
 * "Ready to watch tonight": the Member's Watchlist Movies that are Included or Free on their My
 * Services. Reads the session, so it has its own <Suspense> (no skeleton: most visitors are Guests).
 * Hidden for a Guest, with no My Services, or when nothing qualifies; a failed call shows an error.
 */
export async function ReadyTonightRow() {
  await connection();
  const t = await getTranslations("Home");
  const result = await load(getReadyTonight);
  if (!result.ok) return <RowError title={t("readyTonight")} />;
  if (result.data.length === 0) return null;
  return <MovieRow title={t("readyTonight")} seeAllHref="/me/watchlist" movies={result.data} />;
}

export async function TopRatedRow() {
  await connection();
  const t = await getTranslations("Home");
  const title = t("topRated");
  const result = await load(getTopRated);
  if (!result.ok) return <RowError title={title} />;
  // Skipped when no Movie has a Community Rating yet.
  if (result.data.length === 0) return null;
  return <MovieRow title={title} seeAllHref={seeAll.topRated} movies={result.data} />;
}

export async function RecentlyAddedRow() {
  await connection();
  const t = await getTranslations("Home");
  const title = t("recentlyAdded");
  const result = await load(getRecentlyAdded);
  if (!result.ok) return <RowError title={title} />;
  if (result.data.catalogueEmpty) {
    return (
      <EmptyState title={t("noMovies")}>{t.rich("noMoviesHint", { code: (chunks) => <code>{chunks}</code> })}</EmptyState>
    );
  }
  return <MovieRow title={title} seeAllHref={seeAll.recentlyAdded} movies={result.data.movies} />;
}

export async function GenreRows() {
  await connection();
  const result = await load(getGenres);
  const t = await getTranslations("Home");
  const locale = asLocale(await getLocale());
  // The Genre lookup failed: one error in place of the Genre rows; the other rows are unaffected.
  if (!result.ok) return <RowError title={t("genres")} />;
  return pickHomeGenres(result.data).map((genre) => (
    <Suspense key={genre.id} fallback={<MovieRowSkeleton title={genreName(genre, locale)} />}>
      <GenreRow genre={genre} />
    </Suspense>
  ));
}

export async function GenreRow({ genre }: { genre: Genre }) {
  const title = genreName(genre, asLocale(await getLocale()));
  const result = await load(() => getGenreRow(genre.id));
  if (!result.ok) return <RowError title={title} />;
  // A Genre with no Movies is skipped.
  if (result.data.length === 0) return null;
  return <MovieRow title={title} seeAllHref={seeAll.genre(genre.id)} movies={result.data} />;
}
