import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { CardTransitionLink } from "@/components/motion/card-transition-link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Poster } from "@/components/movie/poster";
import { Pagination } from "@/components/pagination";
import { isApiError } from "@/lib/api/errors";
import { getMyReviews } from "@/lib/data/me";
import { formatDate } from "@/lib/format";
import { asLocale } from "@/lib/locale";
import { movieTitle } from "@/lib/movie-text";
import { signInHref } from "@/lib/return-to";
import { getAccessToken } from "@/lib/session/server";
import { pageNumber } from "../library-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/me/reviews">): Promise<Metadata> {
  const t = await getTranslations({ locale: asLocale((await params).locale), namespace: "MyReviews" });
  return { title: t("title") };
}

/** SPEC-web-reviews: the Member's Reviews, newest first; editing happens on each Movie page. */
export default function MyReviewsPage({ searchParams }: PageProps<"/[locale]/me/reviews">) {
  const t = useTranslations("MyReviews");
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">{t("title")}</h1>
      <Suspense fallback={<RowsSkeleton />}>
        <MyReviews searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MyReviews({ searchParams }: Pick<PageProps<"/[locale]/me/reviews">, "searchParams">) {
  const t = await getTranslations("MyReviews");
  const tc = await getTranslations("Common");
  const ts = await getTranslations("ScorePicker");
  const tm = await getTranslations("MoviePage");
  const locale = asLocale(await getLocale());
  const page = pageNumber((await searchParams).page);
  const path = `/me/reviews${page > 1 ? `?page=${page}` : ""}`;
  const token = await getAccessToken();
  if (!token) return redirect({ href: signInHref(path), locale: await getLocale() });

  let reviews;
  try {
    reviews = await getMyReviews(token, page);
  } catch (error) {
    if (isApiError(error, "unauthorized"))
      return redirect({ href: signInHref(path), locale: await getLocale() });
    throw error;
  }

  if (reviews.meta.total === 0) {
    return (
      <EmptyState title={t("empty")} action={{ href: "/movies", label: tc("browseMovies") }}>
        {t("emptyHint")}
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {reviews.data.map((r) => (
          <li key={r.id} data-vt-card="" className="grid grid-cols-[64px_minmax(0,1fr)] gap-4 py-4">
            <Poster title={movieTitle(r.movie, locale)} posterUrl={r.movie.posterUrl} size="sm" />
            <div className="flex min-w-0 flex-col gap-1.5">
              <CardTransitionLink
                movieId={r.movie.id}
                data-vt-title=""
                href={`/movies/${r.movie.id}`}
                className="w-fit font-semibold hover:text-gold-text"
                prefetch={false}
              >
                {movieTitle(r.movie, locale)} ({r.movie.releaseYear})
              </CardTransitionLink>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full bg-primary px-2 text-sm font-semibold text-primary-foreground tabular-nums">
                  <span className="sr-only">{ts("option", { score: r.score })}</span>
                  <span aria-hidden="true">{r.score}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(r.createdAt, locale)}
                  {r.updatedAt !== r.createdAt && ` · ${tm("edited")}`}
                </span>
              </div>
              {r.comment && <p className="line-clamp-4 max-w-[65ch] whitespace-pre-line">{r.comment}</p>}
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        page={reviews.meta.page}
        limit={reviews.meta.limit}
        total={reviews.meta.total}
        hrefFor={(p) => `/me/reviews${p > 1 ? `?page=${p}` : ""}`}
      />
    </>
  );
}

function RowsSkeleton() {
  const t = useTranslations("MyReviews");
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("loading")}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid grid-cols-[64px_minmax(0,1fr)] gap-4">
          <div className="aspect-[2/3] motion-safe:animate-pulse rounded-sm bg-secondary" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-1/2 motion-safe:animate-pulse rounded-sm bg-secondary" />
            <div className="h-3 w-full motion-safe:animate-pulse rounded-sm bg-secondary" />
          </div>
        </div>
      ))}
    </div>
  );
}
