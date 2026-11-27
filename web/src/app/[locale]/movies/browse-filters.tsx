"use client";

import { SlidersHorizontalIcon } from "lucide-react";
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
import { browseHref, type MovieQuery, type Order, type Sort } from "@/lib/movie-query";

type Genre = { id: number; name: string };
type Props = { query: MovieQuery; genres: Genre[] };

const SORT_OPTIONS: { value: string; label: string; sort: Sort; order: Order }[] = [
  { value: "newest:desc", label: "Newest added", sort: "newest", order: "desc" },
  { value: "rating:desc", label: "Top rated", sort: "rating", order: "desc" },
  { value: "year:desc", label: "Release year, newest first", sort: "year", order: "desc" },
  { value: "year:asc", label: "Release year, oldest first", sort: "year", order: "asc" },
];

const control =
  "h-10 w-full rounded-sm border border-input bg-secondary px-3 text-base focus-visible:outline-2 focus-visible:outline-ring";

/**
 * SPEC-web-browse: every change writes the URL (one Back step each) and resets the page to 1.
 * Without JavaScript the form still works as a plain GET to /movies.
 */
export function BrowseFilters({ query, genres }: Props) {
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
        Sort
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
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  const fields = (prefix: string) => (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${prefix}-genre`} className="text-xs text-muted-foreground">
          Genre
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
          <option value="">All Genres</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${prefix}-year`} className="text-xs text-muted-foreground">
          Year
        </label>
        <input
          id={`${prefix}-year`}
          name="year"
          inputMode="numeric"
          pattern="[0-9]{4}"
          placeholder="Any"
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
        aria-label="Filter Movies"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="bar-q" className="text-xs text-muted-foreground">
            Title
          </label>
          <input
            id="bar-q"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={query.q ?? ""}
            placeholder="e.g. dark"
            className={control}
          />
        </div>
        {fields("bar")}
        {sortSelect("bar-sort")}
        <Button type="submit" variant="secondary">
          Apply
        </Button>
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
          aria-label="Search Movies"
        >
          <label htmlFor="m-q" className="sr-only">
            Search Movies by title
          </label>
          <input
            id="m-q"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={query.q ?? ""}
            placeholder="Search Movies by title"
            className={control}
          />
        </form>
        <div className="grid grid-cols-2 items-end gap-2">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" className="w-full">
                <SlidersHorizontalIcon aria-hidden="true" />
                Filters{query.genreId || query.year ? " (on)" : ""}
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="rounded-t-lg p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            >
              <SheetHeader className="p-0">
                <SheetTitle>Filters</SheetTitle>
                <SheetDescription className="sr-only">Narrow the Movies by Genre and year</SheetDescription>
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
                    Clear
                  </Button>
                  <Button type="submit">Show Movies</Button>
                </div>
              </form>
            </SheetContent>
          </Sheet>
          {sortSelect("m-sort", true)}
        </div>
      </div>
    </div>
  );
}
