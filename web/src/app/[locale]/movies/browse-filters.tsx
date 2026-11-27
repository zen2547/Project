"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { asLocale } from "@/lib/locale";
import { browseHref, type MovieQuery, type Order, type Sort } from "@/lib/movie-query";
import { genreName } from "@/lib/movie-text";
import { cn } from "@/lib/utils";

type Genre = { id: number; name: string; nameTh?: string | null };
type Props = {
  query: MovieQuery;
  genres: Genre[];
  /** A signed-in Member with at least one My Service: the "Ready to watch on my apps" switch shows. */
  canBeReady?: boolean;
};

const SORT_OPTIONS = [
  { value: "newest:desc", label: "sortNewest", sort: "newest", order: "desc" },
  { value: "rating:desc", label: "sortRating", sort: "rating", order: "desc" },
  { value: "year:desc", label: "sortYearDesc", sort: "year", order: "desc" },
  { value: "year:asc", label: "sortYearAsc", sort: "year", order: "asc" },
] as const satisfies { value: string; label: string; sort: Sort; order: Order }[];

const control =
  "h-10 w-full rounded-sm border border-input bg-secondary px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";

/**
 * SPEC-web-browse: every change writes the URL (one Back step each) and resets the page to 1.
 * Without JavaScript the form still works as a plain GET to /movies.
 */
export function BrowseFilters({ query, genres, canBeReady = false }: Props) {
  const t = useTranslations("BrowseFilters");
  const locale = asLocale(useLocale());
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = useState(false);
  const go = (next: Partial<MovieQuery>) =>
    router.push(browseHref({ ...query, ...next, page: 1 }), { scroll: false });

  const readForm = (form: HTMLFormElement): Partial<MovieQuery> => {
    const data = new FormData(form);
    const year = Number(data.get("year"));
    const genreId = Number(data.get("genreId"));
    return {
      q: String(data.get("q") ?? "").trim() || undefined,
      genreId: genreId > 0 ? genreId : undefined,
      year: Number.isInteger(year) && year > 0 ? year : undefined,
    };
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    go(readForm(e.currentTarget));
    setSheetOpen(false);
  };
  const sortValue = `${query.sort}:${query.order}`;
  const onSort = (value: string) => {
    const option = SORT_OPTIONS.find((o) => o.value === value);
    if (option) go({ sort: option.sort, order: option.order });
  };

  // On mobile the label is visually hidden so the select lines up with the Filters button beside it.
  const sortSelect = (id: string, hideLabel = false) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-xs text-muted-foreground"}>
        {t("sort")}
      </label>
      <select
        id={id}
        name="sort"
        value={sortValue}
        onChange={(e) => onSort(e.target.value)}
        className={control}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {t(o.label)}
          </option>
        ))}
      </select>
    </div>
  );

  // A switch next to the Genre filter: one click, one URL change (?ready=1), page back to 1.
  const readySwitch = (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(query.ready)}
      onClick={() => go({ ready: query.ready ? undefined : true })}
      className="flex min-h-6 items-center gap-2 self-start rounded-sm text-left text-sm outline-offset-2"
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full border transition-colors duration-200",
          query.ready ? "border-gold bg-gold" : "border-input bg-secondary",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-3.5 rounded-full bg-foreground transition-transform duration-200",
            query.ready && "translate-x-4 bg-background",
          )}
        />
      </span>
      {t("readyOnMyApps")}
    </button>
  );

  const fields = (prefix: string) => (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${prefix}-genre`} className="text-xs text-muted-foreground">
          {t("genre")}
        </label>
        <select
          id={`${prefix}-genre`}
          name="genreId"
          defaultValue={query.genreId ?? ""}
          onChange={
            prefix === "bar" ? (e) => go({ genreId: Number(e.target.value) || undefined }) : undefined
          }
          className={control}
        >
          <option value="">{t("allGenres")}</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {genreName(g, locale)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${prefix}-year`} className="text-xs text-muted-foreground">
          {t("year")}
        </label>
        <input
          id={`${prefix}-year`}
          name="year"
          inputMode="numeric"
          pattern="[0-9]{4}"
          placeholder={t("yearAny")}
          defaultValue={query.year ?? ""}
          className={control}
        />
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Desktop bar */}
      <form
        key={`bar-${query.q ?? ""}-${query.genreId ?? ""}-${query.year ?? ""}`}
        action="/movies"
        onSubmit={onSubmit}
        className="hidden items-end gap-3 md:grid md:grid-cols-[2fr_1fr_110px_1.2fr_auto]"
        aria-label={t("filterForm")}
      >
        {query.ready && <input type="hidden" name="ready" value="1" />}
        <div className="flex flex-col gap-1">
          <label htmlFor="bar-q" className="text-xs text-muted-foreground">
            {t("title")}
          </label>
          <input
            id="bar-q"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={query.q ?? ""}
            placeholder={t("titlePlaceholder")}
            className={control}
          />
        </div>
        {fields("bar")}
        {sortSelect("bar-sort")}
        <Button type="submit" variant="secondary">
          {t("apply")}
        </Button>
        {/* Second grid row, right under the Genre filter. */}
        {canBeReady && <div className="md:col-start-2 md:col-span-2">{readySwitch}</div>}
      </form>

      {/* Mobile: search + Filters sheet + sort */}
      <div className="flex flex-col gap-2 md:hidden">
        <form
          key={`m-${query.q ?? ""}`}
          action="/movies"
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            go({ q: q || undefined });
          }}
          aria-label={t("searchForm")}
        >
          <label htmlFor="m-q" className="sr-only">
            {t("searchLabel")}
          </label>
          <input
            id="m-q"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={query.q ?? ""}
            placeholder={t("searchLabel")}
            className={control}
          />
        </form>
        <div className="grid grid-cols-2 items-end gap-2">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" className="w-full">
                <SlidersHorizontalIcon aria-hidden="true" />
                {query.genreId || query.year ? t("filtersOn") : t("filters")}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="rounded-t-lg p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            >
              <SheetHeader className="p-0">
                <SheetTitle>{t("filters")}</SheetTitle>
                <SheetDescription className="sr-only">{t("filtersDescription")}</SheetDescription>
              </SheetHeader>
              <form
                key={`sheet-${query.genreId ?? ""}-${query.year ?? ""}`}
                onSubmit={onSubmit}
                className="flex flex-col gap-3"
              >
                <input type="hidden" name="q" value={query.q ?? ""} />
                {fields("sheet")}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      go({ genreId: undefined, year: undefined });
                      setSheetOpen(false);
                    }}
                  >
                    {t("clear")}
                  </Button>
                  <Button type="submit">{t("show")}</Button>
                </div>
              </form>
            </SheetContent>
          </Sheet>
          {sortSelect("m-sort", true)}
        </div>
        {canBeReady && readySwitch}
      </div>
    </div>
  );
}
