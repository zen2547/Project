"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MovieCard } from "@/components/movie/movie-card";
import { Button } from "@/components/ui/button";
import { setInWatchlist, setWatched } from "@/app/[locale]/movies/[id]/actions";
import type { MovieCardData } from "@/lib/api/types";
import { asLocale } from "@/lib/locale";
import { movieTitle } from "@/lib/movie-text";

type Props = {
  list: "watchlist" | "watched";
  movies: MovieCardData[];
  page: number;
};

/**
 * SPEC-web-library list pages: Remove is optimistic (the card goes at once and comes back with a
 * toast if the call fails). Removing the last card on a page past page 1 goes to the previous page.
 */
export function LibraryGrid({ list, movies, page }: Props) {
  const t = useTranslations("Library");
  const locale = asLocale(useLocale());
  const router = useRouter();
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [, startTransition] = useTransition();
  const action = list === "watchlist" ? setInWatchlist : setWatched;
  const shown = movies.filter((m) => !removed.has(m.id));

  const remove = (movie: MovieCardData) => {
    const title = movieTitle(movie, locale);
    setRemoved((s) => new Set(s).add(movie.id));
    startTransition(async () => {
      const result = await action(movie.id, false);
      if (!result.ok) {
        setRemoved((s) => {
          const next = new Set(s);
          next.delete(movie.id);
          return next;
        });
        toast.error(
          t(list === "watchlist" ? "removeFailedWatchlist" : "removeFailedWatched", { title }),
        );
        return;
      }
      toast.success(t(list === "watchlist" ? "removedWatchlist" : "removedWatched", { title }));
      if (shown.length === 1 && page > 1) router.push(`/me/${list}?page=${page - 1}`);
      else router.refresh();
    });
  };

  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {shown.map((movie) => (
        <li key={movie.id} className="flex flex-col gap-2">
          <MovieCard movie={movie} />
          <Button variant="ghost" size="sm" className="w-fit" aria-label={t("removeLabel", { title: movieTitle(movie, locale) })} onClick={() => remove(movie)}>
            {t("remove")}
          </Button>
        </li>
      ))}
    </ul>
  );
}
