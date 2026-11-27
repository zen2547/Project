import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Props = {
  page: number;
  limit: number;
  total: number;
  /** Builds the URL for a page number, keeping every other URL param. */
  hrefFor: (page: number) => string;
  label?: string;
};

/** Page numbers to show around the current one, with null for a gap ("…"). */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

const box = "inline-flex size-10 items-center justify-center rounded-md border border-input text-sm font-semibold";

/** One component for every list (meta { page, limit, total }). Full ≥768px, compact on mobile. */
export function Pagination({ page, limit, total, hrefFor, label }: Props) {
  const t = useTranslations("Pagination");
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const prev = page > 1 ? hrefFor(page - 1) : null;
  const next = page < pages ? hrefFor(page + 1) : null;

  return (
    <nav aria-label={label ?? t("label")} className="mt-8 flex items-center justify-center gap-2">
      <Edge href={prev} label={t("previous")}>
        <ChevronLeftIcon className="size-4" />
      </Edge>
      <span className="px-2 text-sm text-muted-foreground md:hidden">
        {t("pageOf", { page: Math.min(page, pages), pages })}
      </span>
      <ul className="hidden items-center gap-2 md:flex">
        {pageWindow(page, pages).map((p, i) =>
          p === null ? (
            <li key={`gap-${i}`} className="text-muted-foreground" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={hrefFor(p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={t("page", { page: p })}
                className={cn(box, p === page ? "border-foreground bg-foreground text-background" : "hover:bg-secondary")}
              >
                {p}
              </Link>
            </li>
          ),
        )}
      </ul>
      <Edge href={next} label={t("next")}>
        <ChevronRightIcon className="size-4" />
      </Edge>
    </nav>
  );
}

function Edge({ href, label, children }: { href: string | null; label: string; children: React.ReactNode }) {
  if (!href) {
    return (
      <span className={cn(box, "opacity-50")} aria-disabled="true" aria-label={label} role="link">
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={cn(box, "hover:bg-secondary")}>
      {children}
    </Link>
  );
}
