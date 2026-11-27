import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { Suspense, type ComponentProps, type ReactNode } from "react";
import { AmbientBackdrop, AmbientImage } from "@/components/ambient-backdrop";
import { BackdropParallax } from "@/components/motion/backdrop-parallax";
import { Reveal } from "@/components/motion/reveal";
import { TiltPoster } from "@/components/motion/tilt-poster";
import { Poster } from "@/components/movie/poster";
import { RatingBadge } from "@/components/movie/rating-badge";
import { Pagination } from "@/components/pagination";
import { isApiError } from "@/lib/api/errors";
import type { MoviePage } from "@/lib/api/types";
import { getMyMovieState, getMyServiceIds } from "@/lib/data/me";
import { getCredits, getMovie, getMovieReviews } from "@/lib/data/movies";
import { asLocale } from "@/lib/locale";
import { certificationLabel, formatDate, formatRuntime } from "@/lib/format";
import { browseHref } from "@/lib/movie-query";
import { genreName, movieSynopsis, movieTitle } from "@/lib/movie-text";
import { signInHref } from "@/lib/return-to";
import { cn } from "@/lib/utils";
import { MovieHeading } from "./movie-heading";
import { LibraryButtons, LibraryButtonsPlaceholder } from "./library-buttons";
import { CastList, TrailerPlayer } from "./media";
import { ReviewPanel } from "./review-panel";
import { WhereToWatch } from "./where-to-watch";

type Params = PageProps<"/[locale]/movies/[id]">["params"];
type Search = PageProps<"/[locale]/movies/[id]">["searchParams"];

const parseId = (raw: string) => (/^[1-9][0-9]{0,9}$/.test(raw) ? Number(raw) : null);

export async function generateMetadata({ params }: PageProps<"/[locale]/movies/[id]">): Promise<Metadata> {
  const { id: rawId, locale } = await params;
  const loc = asLocale(locale);
  const t = await getTranslations({ locale: loc, namespace: "MoviePage" });
  const id = parseId(rawId);
  if (!id) return { title: t("metaNotFound") };
  try {
    const movie = await getMovie(id);
    return {
      title: `${movieTitle(movie, loc)} (${movie.releaseYear})`,
      description: movieSynopsis(movie, loc) ?? undefined,
    };
  } catch {
    return { title: t("metaFallback") };
  }
}

/** SPEC-web-movie. The Movie is cached and the same for everyone; personal parts stream in. */
export default function MoviePageRoute({ params, searchParams }: PageProps<"/[locale]/movies/[id]">) {
  return (
    <Suspense fallback={<MovieSkeleton />}>
      <Movie params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Movie({ params, searchParams }: { params: Params; searchParams: Search }) {
  // A non-number id never reaches the API.
  const t = await getTranslations("MoviePage");
  const locale = asLocale(await getLocale());
  const id = parseId((await params).id);
  if (!id) notFound();
  let movie: MoviePage;
  try {
    movie = await getMovie(id);
  } catch (error) {
    if (isApiError(error, "not-found")) notFound();
    throw error;
  }
  const credits = await getCredits(id).catch(() => null);
  const returnHere = signInHref(`/movies/${id}`);
  const meta = [
    movie.releaseYear,
    certificationLabel(movie.certification),
    formatRuntime(movie.runtimeMinutes, locale),
  ]
    .filter(Boolean)
    .join(" · ");
  const title = movieTitle(movie, locale);
  const synopsis = movieSynopsis(movie, locale);
  const firstGenre = movie.genres[0] ? genreName(movie.genres[0], locale) : undefined;

  const backdrop = movie.photos[0]?.url;
  const tint = backdrop ?? movie.posterUrl;
  const watch = { title, links: movie.streamingLinks, checkedAt: movie.streamingCheckedAt };

  return (
    <>
      {/* The film's backdrop opens behind the header (SPEC-web-motion, 2). Only Movies with a Photo get it. */}
      {backdrop && (
        <div className="relative" data-vt-backdrop="">
          <BackdropParallax className="h-[clamp(320px,56vh,520px)]">
            <Image src={backdrop} alt="" fill sizes="100vw" preload loading="eager" className="object-cover" />
          </BackdropParallax>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/80 via-background/25 to-transparent"
          />
        </div>
      )}
      <article
        className={cn("relative mx-auto w-full max-w-[1280px] px-4 md:px-8", backdrop && "-mt-36 md:-mt-52")}
      >
      {/* A faint page tint from this Movie's backdrop (or poster). */}
      {tint && (
        <AmbientBackdrop>
          <AmbientImage
            src={tint}
            className="opacity-30 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-1000 dark:opacity-50"
          />
        </AmbientBackdrop>
      )}
      {/* Hero */}
      <header className="grid grid-cols-[110px_minmax(0,1fr)] gap-4 py-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8 md:py-8">
        <TiltPoster transitionName={`poster-${id}`} movieId={id}>
          <Poster title={title} posterUrl={movie.posterUrl} genre={firstGenre} size="lg" preload={!backdrop} eager />
        </TiltPoster>
        <div className="flex min-w-0 flex-col gap-3">
          <MovieHeading movie={movie} transitionName={`title-${id}`} />
          {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
          {movie.genres.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={t("genres")}>
              {movie.genres.map((g) => (
                <li key={g.id}>
                  <Link
                    href={browseHref({ genreId: g.id })}
                    className="rounded-sm border border-border bg-secondary px-2.5 py-1 text-sm hover:border-input"
                  >
                    {genreName(g, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <RatingBadge rating={movie.communityRating} size="lg" />
          <Suspense fallback={<LibraryButtonsPlaceholder />}>
            <PersonalLibrary movieId={id} signIn={returnHere} />
          </Suspense>
        </div>
      </header>

      <div className="grid gap-x-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Section id="overview" title={t("overview")} hideTitle>
            {synopsis && <p className="max-w-[65ch] leading-7">{synopsis}</p>}
            <dl className="mt-4 grid gap-2 text-sm">
              <PeopleRow
                label={t("director", { count: movie.directors.length })}
                people={movie.directors}
              />
              <PeopleRow label={t("writer", { count: movie.writers.length })} people={movie.writers} />
              <PeopleRow label={t("stars")} people={movie.stars} />
            </dl>
          </Section>

          {movie.trailers.length > 0 && (
            <Section id="trailer" title={t("trailer")}>
              <TrailerPlayer trailer={movie.trailers[0]} movieTitle={title} />
              {movie.trailers.length > 1 && (
                <ul className="mt-3 flex flex-col gap-1 text-sm">
                  {movie.trailers.slice(1).map((t) => (
                    <li key={t.id}>
                      <a
                        href={t.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gold-text underline underline-offset-2"
                      >
                        {t.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {movie.photos.length > 0 && (
            <Section id="photos" title={t("photos")} items="ul > li">
              <ul className="grid auto-cols-[70%] grid-flow-col gap-3 overflow-x-auto pb-2 md:auto-cols-[calc((100%-36px)/4)]">
                {movie.photos.map((p) => (
                  <li key={p.id} className="relative aspect-video overflow-hidden rounded-md bg-secondary">
                    <Image
                      src={p.url}
                      alt={p.caption ?? t("stillFrom", { title })}
                      fill
                      sizes="(min-width: 768px) 25vw, 70vw"
                      className="object-cover"
                    />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {credits && credits.cast.length > 0 && (
            <Section id="cast" title={t("cast")} items="ul > li">
              <CastList cast={credits.cast} />
            </Section>
          )}

          {movie.keywords.length > 0 && (
            <Section id="keywords" title={t("keywords")}>
              <ul className="flex flex-wrap gap-2">
                {movie.keywords.map((k) => (
                  <li key={k.id}>
                    <Link
                      href={browseHref({ keywordId: k.id })}
                      className="rounded-sm border border-border bg-secondary px-2.5 py-1 text-sm hover:border-input"
                    >
                      {k.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section id="reviews" title={t("reviews")}>
            <div className="flex flex-col gap-6">
              <Suspense fallback={<div className="h-40 motion-safe:animate-pulse rounded-md bg-secondary" />}>
                <PersonalReview movieId={id} signIn={returnHere} />
              </Suspense>
              <Suspense fallback={<ReviewListSkeleton />}>
                <ReviewList movieId={id} searchParams={searchParams} />
              </Suspense>
            </div>
          </Section>
        </div>

        {movie.streamingLinks.length > 0 && (
          <aside className="min-w-0">
            <Section id="where-to-watch" title={t("whereToWatch")}>
              {/* The plain rows show at once; the Member's apps get their gold ring once the session is read. */}
              <Suspense fallback={<WhereToWatch {...watch} />}>
                <MyWhereToWatch {...watch} />
              </Suspense>
            </Section>
          </aside>
        )}
      </div>
    </article>
    </>
  );
}

/** Where to watch with the Member's My Services ringed (reads the session, so it streams in). */
async function MyWhereToWatch(props: ComponentProps<typeof WhereToWatch>) {
  const mineIds = await getMyServiceIds();
  return <WhereToWatch {...props} mineIds={mineIds} />;
}

/** Personal state: one GET /me/movies/:id per page view, shared by the buttons and "Your Review". */
async function PersonalLibrary({ movieId, signIn }: { movieId: number; signIn: string }) {
  const state = await getMyMovieState(movieId).catch(() => null);
  return (
    <LibraryButtons
      key={state ? `${state.inWatchlist}-${state.watched}` : "guest"}
      movieId={movieId}
      initial={state ? { inWatchlist: state.inWatchlist, watched: state.watched } : null}
      signInHref={signIn}
    />
  );
}

async function PersonalReview({ movieId, signIn }: { movieId: number; signIn: string }) {
  const state = await getMyMovieState(movieId).catch(() => null);
  return (
    <ReviewPanel
      movieId={movieId}
      member={state !== null}
      myReview={state?.myReview ?? null}
      signInHref={signIn}
    />
  );
}

async function ReviewList({ movieId, searchParams }: { movieId: number; searchParams: Search }) {
  const t = await getTranslations("MoviePage");
  const ts = await getTranslations("ScorePicker");
  const locale = asLocale(await getLocale());
  const raw = (await searchParams).reviewsPage;
  const page = Math.max(1, Number.parseInt(typeof raw === "string" ? raw : "1", 10) || 1);
  const reviews = await getMovieReviews(movieId, page);
  if (reviews.meta.total === 0) return <p className="text-muted-foreground">{t("noReviews")}</p>;
  return (
    <div>
      <ul className="divide-y divide-border">
        {reviews.data.map((r) => (
          <li key={r.id} className="flex flex-col gap-1.5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{r.author.displayName}</span>
              <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full bg-secondary px-2 text-sm font-semibold tabular-nums">
                <span className="sr-only">{ts("option", { score: r.score })}</span>
                <span aria-hidden="true">{r.score}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDate(r.createdAt, locale)}
                {r.updatedAt !== r.createdAt && ` · ${t("edited")}`}
              </span>
            </div>
            {r.comment && <p className="line-clamp-6 max-w-[65ch] whitespace-pre-line">{r.comment}</p>}
          </li>
        ))}
      </ul>
      <Pagination
        page={reviews.meta.page}
        limit={reviews.meta.limit}
        total={reviews.meta.total}
        hrefFor={(p) => `/movies/${movieId}${p > 1 ? `?reviewsPage=${p}` : ""}#reviews`}
        label={t("reviewsPages")}
      />
    </div>
  );
}

function Section({
  id,
  title,
  hideTitle,
  items,
  children,
}: {
  id: string;
  title: string;
  hideTitle?: boolean;
  /** Which elements rise after the heading (see Reveal); default: the section's direct children. */
  items?: string;
  children: ReactNode;
}) {
  return (
    <Reveal aria-labelledby={id} items={items} className="border-t border-border py-6 first:border-t-0 first:pt-0">
      {/* scroll-mt: html has scroll-padding-top for the 56px sticky header; this adds a little air. */}
      <h2
        id={id}
        className={
          hideTitle ? "sr-only" : "mb-4 scroll-mt-4 text-xl font-semibold md:text-[28px] md:leading-[34px]"
        }
      >
        {title}
      </h2>
      {/* One wrapper React owns: Reveal moves this, never the content of a Suspense boundary that may
          not have hydrated yet (that would trip a hydration mismatch). */}
      <div>{children}</div>
    </Reveal>
  );
}

function PeopleRow({ label, people }: { label: string; people: { personId: number; name: string }[] }) {
  if (people.length === 0) return null;
  return (
    <div className="grid grid-cols-[90px_minmax(0,1fr)] gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        {people.map((p, i) => (
          <span key={`${p.personId}-${i}`}>
            {i > 0 && ", "}
            <Link
              href={`/people/${p.personId}`}
              className="text-gold-text underline underline-offset-2"
              prefetch={false}
            >
              {p.name}
            </Link>
          </span>
        ))}
      </dd>
    </div>
  );
}

function ReviewListSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="h-3 w-40 motion-safe:animate-pulse rounded-sm bg-secondary" />
          <div className="h-3 w-full motion-safe:animate-pulse rounded-sm bg-secondary" />
        </div>
      ))}
    </div>
  );
}

function MovieSkeleton() {
  const t = useTranslations("MoviePage");
  return (
    <div
      className="mx-auto grid w-full max-w-[1280px] grid-cols-[110px_minmax(0,1fr)] gap-4 px-4 py-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8 md:px-8 md:py-8"
      aria-busy="true"
      aria-label={t("loading")}
    >
      <div className="aspect-[2/3] motion-safe:animate-pulse rounded-sm bg-secondary" />
      <div className="flex flex-col gap-3">
        <div className="h-9 w-4/5 motion-safe:animate-pulse rounded-sm bg-secondary" />
        <div className="h-4 w-1/2 motion-safe:animate-pulse rounded-sm bg-secondary" />
        <div className="h-6 w-2/5 motion-safe:animate-pulse rounded-sm bg-secondary" />
        <LibraryButtonsPlaceholder />
      </div>
    </div>
  );
}
