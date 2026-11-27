import type { Locale } from "@/i18n/routing";

// Movie titles, synopses and Genre names are Thai when the page is Thai and TMDB had a Thai
// version; otherwise the English one (docs/web/SPEC-web-i18n.md → What is translated).

const pick = (en: string, th: string | null | undefined, locale: Locale) =>
  locale === "th" && th && th.trim() !== "" ? th : en;

export const movieTitle = (movie: { title: string; titleTh?: string | null }, locale: Locale) =>
  pick(movie.title, movie.titleTh, locale);

/** The synopsis in the page's language, or null when the Movie has none. */
export function movieSynopsis(
  movie: { synopsis: string | null; synopsisTh?: string | null },
  locale: Locale,
): string | null {
  if (locale === "th" && movie.synopsisTh && movie.synopsisTh.trim() !== "") return movie.synopsisTh;
  return movie.synopsis;
}

export const genreName = (genre: { name: string; nameTh?: string | null }, locale: Locale) =>
  pick(genre.name, genre.nameTh, locale);
