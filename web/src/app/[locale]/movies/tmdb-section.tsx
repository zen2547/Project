import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Poster } from "@/components/movie/poster";
import { Link } from "@/i18n/navigation";
import type { TmdbSearchItem } from "@/lib/api/types";
import { searchTmdb } from "@/lib/data/tmdb";
import { browseHref, type MovieQuery } from "@/lib/movie-query";
import { signInHref } from "@/lib/return-to";
import { getAccessToken } from "@/lib/session/server";
import { AddToLumenButton } from "./add-to-lumen-button";

const GRID = "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6";

type Props = {
  /** The Browse query; `q` is what TMDB is asked for. */
  query: MovieQuery & { q: string };
  /**
   * Lumen found nothing for `q`. The section then leads with "Not in Lumen yet…" in place of the
   * empty state, which `emptyState` still shows when TMDB has nothing to offer (or for a Guest).
   */
  emptyState?: ReactNode;
};

/**
 * SPEC-add-from-tmdb → Web: "More from TMDB" under the Lumen results. It reads the session and
 * calls TMDB through the API, so the page streams it in behind its own <Suspense>.
 * Member: up to 10 matches, each a link (already in Lumen) or an "Add to Lumen" button.
 * Guest: one line that leads to Sign in. Hidden when TMDB has nothing or the API can't ask.
 */
export async function TmdbSection({ query, emptyState }: Props) {
  const t = await getTranslations("TmdbSection");
  const tc = await getTranslations("Common");
  const returnHref = signInHref(browseHref(query));
  const token = await getAccessToken();

  if (!token) {
    return (
      <>
        {emptyState}
        <p className="flex flex-wrap items-center gap-3 rounded-md border border-border px-4 py-3 text-sm text-muted-foreground">
          {t("signInPrompt")}
          <Link href={returnHref} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {tc("signIn")}
          </Link>
        </p>
      </>
    );
  }

  const items = await searchTmdb(token, query.q);
  if (items.length === 0) return emptyState ?? null;

  return (
    <section aria-labelledby="tmdb-heading" className="flex flex-col gap-4">
      <h2 id="tmdb-heading" className="text-xl font-semibold">
        {emptyState ? t("notInLumen") : t("title")}
      </h2>
      <ul aria-label={t("list")} className={GRID}>
        {items.map((item) => (
          <li key={item.tmdbId}>
            <TmdbCard item={item} signInHref={returnHref} inLumenLabel={t("inLumen")} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function TmdbCard({
  item,
  signInHref: returnHref,
  inLumenLabel,
}: {
  item: TmdbSearchItem;
  signInHref: string;
  inLumenLabel: string;
}) {
  const poster = <Poster title={item.title} posterUrl={item.posterUrl} hideTitle />;
  const text = (
    <>
      <span className="line-clamp-2 text-sm leading-5 font-semibold">{item.title}</span>
      {item.releaseYear !== null && <span className="text-xs text-muted-foreground">{item.releaseYear}</span>}
    </>
  );

  // Already in Lumen: the whole card opens its Movie page, like a Browse card.
  if (item.movieId !== null) {
    return (
      <Link
        href={`/movies/${item.movieId}`}
        prefetch={false}
        className="group flex min-w-0 flex-col gap-2 rounded-sm outline-offset-4"
      >
        {poster}
        {text}
        <span className="text-xs font-medium text-gold-text group-hover:underline">{inLumenLabel}</span>
      </Link>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {poster}
      {text}
      <AddToLumenButton tmdbId={item.tmdbId} title={item.title} signInHref={returnHref} />
    </div>
  );
}

/** Same grid as the real section while TMDB answers: no layout jump. */
export function TmdbSectionSkeleton() {
  const t = useTranslations("TmdbSection");
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("loading")}>
      <div className="h-7 w-48 motion-safe:animate-pulse rounded-sm bg-secondary" />
      <div className={GRID}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2" aria-hidden="true">
            <div className="aspect-[2/3] w-full rounded-sm bg-secondary motion-safe:animate-pulse" />
            <div className="h-3 w-4/5 rounded-sm bg-secondary motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
