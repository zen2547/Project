import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { getGenres } from "@/lib/data/home";
import { asLocale } from "@/lib/locale";
import { genreName } from "@/lib/movie-text";

/** Frosted glass on whatever is behind it; reads in both themes. */
export const GLASS = "border border-foreground/10 bg-background/45 backdrop-blur-md backdrop-saturate-150";

/**
 * "Find by genre": one glass chip per Genre, each opening Browse filtered by it. A failed
 * GET /genres leaves the chips out; the rows below have their own error states.
 */
export async function GenreChips() {
  await connection();
  let genres;
  try {
    genres = await getGenres();
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
  if (genres.length === 0) return null;
  const t = await getTranslations("GenreChips");
  const locale = asLocale(await getLocale());
  return (
    <nav aria-label={t("label")} className="flex items-center gap-4">
      <p
        className="hidden shrink-0 text-sm leading-4 font-medium text-muted-foreground sm:block"
        aria-hidden="true"
      >
        {t.rich("findBy", { br: () => <br /> })}
      </p>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0 sm:[mask-image:linear-gradient(to_right,black_90%,transparent)] sm:pr-12 [&::-webkit-scrollbar]:hidden">
        {genres.map((genre) => (
          <li key={genre.id} className="shrink-0">
            <Link
              href={`/movies?genreId=${genre.id}`}
              prefetch={false}
              className={`${GLASS} inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-[background-color,border-color,scale] duration-200 ease-(--ease-out-expo) hover:border-gold/50 hover:bg-background/70 motion-safe:active:scale-95`}
            >
              {genreName(genre, locale)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function GenreChipsSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-9 w-24 shrink-0 rounded-full bg-secondary motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
