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

export async function TopRatedRow() {
  await connection();
  const title = "Top rated";
  const result = await load(getTopRated);
  if (!result.ok) return <RowError title={title} />;
  // Skipped when no Movie has a Community Rating yet.
  if (result.data.length === 0) return null;
  return <MovieRow title={title} seeAllHref={seeAll.topRated} movies={result.data} />;
}

export async function RecentlyAddedRow() {
  await connection();
  const title = "Recently added";
  const result = await load(getRecentlyAdded);
  if (!result.ok) return <RowError title={title} />;
  if (result.data.catalogueEmpty) {
    return (
      <EmptyState title="No Movies yet">
        Run <code>pnpm prisma db seed</code> or <code>pnpm import:tmdb</code> in the API to fill the
        catalogue.
      </EmptyState>
    );
  }
  return <MovieRow title={title} seeAllHref={seeAll.recentlyAdded} movies={result.data.movies} />;
}

export async function GenreRows() {
  await connection();
  const result = await load(getGenres);
  // The Genre lookup failed: one error in place of the Genre rows; the other rows are unaffected.
  if (!result.ok) return <RowError title="Genres" />;
  return pickHomeGenres(result.data).map((genre) => (
    <Suspense key={genre.id} fallback={<MovieRowSkeleton title={genre.name} />}>
      <GenreRow genre={genre} />
    </Suspense>
  ));
}

export async function GenreRow({ genre }: { genre: Genre }) {
  const result = await load(() => getGenreRow(genre.id));
  if (!result.ok) return <RowError title={genre.name} />;
  // A Genre with no Movies is skipped.
  if (result.data.length === 0) return null;
  return <MovieRow title={genre.name} seeAllHref={seeAll.genre(genre.id)} movies={result.data} />;
}
