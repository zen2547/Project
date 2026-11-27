"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useId, useTransition } from "react";
import { MovieCardSkeleton } from "@/components/movie/movie-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ROW_ITEM_CLASS, RowHeader } from "./movie-row";

/** Loading: the row's heading + 6 Skeleton cards (flows.md → Screen states). */
export function MovieRowSkeleton({ title }: { title: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} aria-busy="true" className="flex flex-col gap-3">
      <RowHeader id={headingId} title={title} />
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn("shrink-0", ROW_ITEM_CLASS)}>
            <MovieCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * One row failed: "Couldn't load this row" + Retry. Retry re-renders the page on the server;
 * failed calls are never cached, so the row's data is fetched again.
 */
export function RowError({ title }: { title: string }) {
  const t = useTranslations("MovieRow");
  const headingId = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <RowHeader id={headingId} title={title} />
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-input p-6"
      >
        <p className="text-muted-foreground">{t("loadFailed")}</p>
        <Button
          variant="secondary"
          size="sm"
          pending={pending}
          onClick={() => startTransition(() => router.refresh())}
        >
          {t("retry")}
        </Button>
      </div>
    </section>
  );
}
