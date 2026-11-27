import type { Metadata } from "next";
import { Link, redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Poster } from "@/components/movie/poster";
import { Pagination } from "@/components/pagination";
import { isApiError } from "@/lib/api/errors";
import { getMyReviews } from "@/lib/data/me";
import { formatDate } from "@/lib/format";
import { signInHref } from "@/lib/return-to";
import { getAccessToken } from "@/lib/session/server";
import { pageNumber } from "../library-page";

export const metadata: Metadata = { title: "My Reviews" };

/** SPEC-web-reviews: the Member's Reviews, newest first; editing happens on each Movie page. */
export default function MyReviewsPage({ searchParams }: PageProps<"/[locale]/me/reviews">) {
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] leading-8 font-bold md:text-[40px] md:leading-[44px]">My Reviews</h1>
      <Suspense fallback={<RowsSkeleton />}>
        <MyReviews searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MyReviews({ searchParams }: Pick<PageProps<"/[locale]/me/reviews">, "searchParams">) {
  const page = pageNumber((await searchParams).page);
  const path = `/me/reviews${page > 1 ? `?page=${page}` : ""}`;
  const token = await getAccessToken();
  if (!token) return redirect({ href: signInHref(path), locale: await getLocale() });

  let reviews;
  try {
    reviews = await getMyReviews(token, page);
  } catch (error) {
    if (isApiError(error, "unauthorized")) return redirect({ href: signInHref(path), locale: await getLocale() });
    throw error;
  }

  if (reviews.meta.total === 0) {
    return (
      <EmptyState
        title="You haven't written a Review yet"
        action={{ href: "/movies", label: "Browse Movies" }}
      >
        Pick a Score on any Movie page to write your first.
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {reviews.data.map((r) => (
          <li key={r.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-4 py-4">
            <Poster title={r.movie.title} posterUrl={r.movie.posterUrl} size="sm" />
            <div className="flex min-w-0 flex-col gap-1.5">
              <Link
                href={`/movies/${r.movie.id}`}
                className="w-fit font-semibold hover:text-gold-text"
                prefetch={false}
              >
                {r.movie.title} ({r.movie.releaseYear})
              </Link>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full bg-primary px-2 text-sm font-semibold text-primary-foreground tabular-nums">
                  <span className="sr-only">{`Score ${r.score} of 10`}</span>
                  <span aria-hidden="true">{r.score}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(r.createdAt)}
                  {r.updatedAt !== r.createdAt && " · edited"}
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
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading your Reviews">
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
