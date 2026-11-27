import { z } from "zod";

// SPEC-web-browse "URL ↔ API": every filter lives in the URL. Invalid values are dropped (or
// defaulted) instead of being sent to the API, so a hand-edited URL never shows an error page.

export const BROWSE_LIMIT = 48; // fills rows of 2, 3, 4 and 6 cards (API max is 50)
export const SORTS = ["newest", "rating", "year"] as const;
export type Sort = (typeof SORTS)[number];
export type Order = "asc" | "desc";

export type MovieQuery = {
  q?: string;
  genreId?: number;
  keywordId?: number;
  year?: number;
  /** "Ready to watch on my apps" (?ready=1). Only a Member with My Services gets it applied (the page decides). */
  ready?: boolean;
  sort: Sort;
  order: Order;
  page: number;
};

const positiveInt = z.coerce.number().int().positive();
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const pick = <T>(schema: z.ZodType<T>, value: unknown): T | undefined => {
  const r = schema.safeParse(first(value));
  return r.success ? r.data : undefined;
};

export function parseMovieQuery(params: Record<string, string | string[] | undefined>, nowYear: number): MovieQuery {
  const q = pick(z.string().trim().min(1).max(100), params.q);
  return {
    q,
    genreId: pick(positiveInt, params.genreId),
    keywordId: pick(positiveInt, params.keywordId),
    year: pick(z.coerce.number().int().min(1888).max(nowYear + 5), params.year),
    ready: first(params.ready) === "1" ? true : undefined,
    sort: pick(z.enum(SORTS), params.sort) ?? "newest",
    order: pick(z.enum(["asc", "desc"]), params.order) ?? "desc",
    page: pick(positiveInt, params.page) ?? 1,
  };
}

/** The query string for a Browse URL. Defaults are left out so URLs stay short. */
export function toSearchString(query: Partial<MovieQuery>): string {
  const p = new URLSearchParams();
  if (query.q) p.set("q", query.q);
  if (query.genreId) p.set("genreId", String(query.genreId));
  if (query.keywordId) p.set("keywordId", String(query.keywordId));
  if (query.year) p.set("year", String(query.year));
  if (query.ready) p.set("ready", "1");
  if (query.sort && query.sort !== "newest") p.set("sort", query.sort);
  if (query.order && query.order !== "desc") p.set("order", query.order);
  if (query.page && query.page > 1) p.set("page", String(query.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const browseHref = (query: Partial<MovieQuery>) => `/movies${toSearchString(query)}`;

/** True when any filter (not sort or page) is set. */
export const hasFilters = (q: MovieQuery) => Boolean(q.q || q.genreId || q.keywordId || q.year || q.ready);
