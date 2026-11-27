import { useLocale } from "next-intl";
import { asLocale } from "@/lib/locale";
import { movieTitle } from "@/lib/movie-text";

/**
 * The Movie page's h1. On a Thai page with a Thai title it is the h1 and the English title sits
 * right under it, smaller and muted (people search apps in English), marked lang="en".
 */
export function MovieHeading({
  movie,
  transitionName,
}: {
  movie: { title: string; titleTh?: string | null };
  /** The view-transition name a clicked card's title carries (title-<id>). */
  transitionName?: string;
}) {
  const title = movieTitle(movie, asLocale(useLocale()));
  const englishTitle = title !== movie.title ? movie.title : null;
  return (
    <div className="flex flex-col gap-1">
      <h1
        className="w-fit max-w-full text-[26px] leading-tight font-bold md:text-[56px] md:leading-[60px]"
        style={transitionName ? { viewTransitionName: transitionName } : undefined}
        data-vt-morph={transitionName ? "" : undefined}
      >
        {title}
      </h1>
      {englishTitle && (
        <p lang="en" className="text-sm text-muted-foreground md:text-xl">
          {englishTitle}
        </p>
      )}
    </div>
  );
}
