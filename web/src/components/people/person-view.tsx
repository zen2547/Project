import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { CardTransitionLink } from "@/components/motion/card-transition-link";
import { Poster } from "@/components/movie/poster";
import type { FilmographyEntry, PersonPage } from "@/lib/api/types";
import { formatLongDate } from "@/lib/format";
import { asLocale } from "@/lib/locale";
import { movieTitle } from "@/lib/movie-text";
import { groupFilmography, initialsOf } from "@/lib/data/people";
import { PersonBio } from "./person-bio";

// The Person page body (docs/web/SPEC-web-people.md → Layout). Presentational: the route loads
// the data, this only renders it.

const ROLE_KEY = { DIRECTOR: "director", WRITER: "writer", CAST: "cast" } as const;

export function PersonView({ person }: { person: PersonPage }) {
  const t = useTranslations("Person");
  const locale = asLocale(useLocale());
  const sections = groupFilmography(person.filmography);
  return (
    <article className="flex flex-col gap-10">
      <header className="flex items-center gap-4 md:gap-6">
        <PersonPhoto name={person.name} photoUrl={person.photoUrl} />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">{person.name}</h1>
          {person.birthDate && (
            <p className="text-sm text-muted-foreground">
              {t("born", { date: formatLongDate(person.birthDate, locale) })}
            </p>
          )}
        </div>
      </header>

      {person.bio && (
        <section aria-labelledby="bio-heading" className="flex max-w-[70ch] flex-col gap-2">
          <h2 id="bio-heading" className="sr-only">
            {t("biography")}
          </h2>
          <PersonBio text={person.bio} />
        </section>
      )}

      {sections.length === 0 ? (
        <p role="status" className="text-muted-foreground">
          {t("noMovies")}
        </p>
      ) : (
        sections.map((section) => (
          <section
            key={section.role}
            aria-labelledby={`films-${section.role}`}
            className="flex flex-col gap-3"
          >
            <h2
              id={`films-${section.role}`}
              className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-[34px]"
            >
              {t(ROLE_KEY[section.role])}
            </h2>
            <ul className="flex flex-col">
              {section.entries.map((entry) => (
                <FilmographyItem key={entry.creditId} entry={entry} />
              ))}
            </ul>
          </section>
        ))
      )}
    </article>
  );
}

/** The photo, or the initials on a coloured disc. Decorative either way: the name is the h1 next to it. */
export function PersonPhoto({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const frame = "relative size-20 shrink-0 overflow-hidden rounded-full md:size-32";
  if (photoUrl) {
    return (
      <div className={`${frame} bg-secondary`}>
        <Image
          src={photoUrl}
          alt=""
          fill
          sizes="(min-width: 768px) 128px, 80px"
          className="object-cover"
          priority
        />
      </div>
    );
  }
  return (
    <div
      className={`${frame} flex items-center justify-center bg-secondary font-heading text-2xl font-bold text-muted-foreground md:text-4xl`}
      aria-hidden="true"
      data-testid="person-initials"
    >
      {initialsOf(name)}
    </div>
  );
}

/** FilmographyItem (design-tokens): poster thumbnail, title (link), year, "as …" for Cast. */
function FilmographyItem({ entry }: { entry: FilmographyEntry }) {
  const t = useTranslations("Person");
  const { movie } = entry;
  const title = movieTitle(movie, asLocale(useLocale()));
  return (
    <li className="border-b border-border last:border-b-0">
      <CardTransitionLink
        movieId={movie.id}
        href={`/movies/${movie.id}`}
        prefetch={false}
        className="group flex min-h-11 items-center gap-3 rounded-sm py-2 hover:bg-secondary/60"
      >
        <div className="w-12 shrink-0">
          <Poster title={title} posterUrl={movie.posterUrl} size="sm" />
        </div>
        <div className="flex min-w-0 flex-col">
          <span data-vt-title="" className="font-semibold group-hover:text-gold-text">
            {title}
          </span>
          <span className="text-sm text-muted-foreground">
            {movie.releaseYear}
            {entry.role === "CAST" && entry.character && <> · {t("as", { character: entry.character })}</>}
          </span>
        </div>
      </CardTransitionLink>
    </li>
  );
}

export function PersonSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-hidden="true" data-testid="person-skeleton">
      <div className="flex items-center gap-4 md:gap-6">
        <div className="size-20 motion-safe:animate-pulse rounded-full bg-secondary md:size-32" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-8 w-2/3 max-w-80 motion-safe:animate-pulse rounded-sm bg-secondary" />
          <div className="h-4 w-40 motion-safe:animate-pulse rounded-sm bg-secondary" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="h-7 w-32 motion-safe:animate-pulse rounded-sm bg-secondary" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <div className="aspect-[2/3] w-12 motion-safe:animate-pulse rounded-sm bg-secondary" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-1/2 motion-safe:animate-pulse rounded-sm bg-secondary" />
              <div className="h-3 w-24 motion-safe:animate-pulse rounded-sm bg-secondary" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
