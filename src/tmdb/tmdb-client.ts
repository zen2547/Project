import type {
  TmdbGenreList,
  TmdbMovie,
  TmdbMoviePage,
  TmdbPerson,
  TmdbSearchPage,
} from './tmdb-types.js';

export const IMPORT_LISTS = [
  'top-rated',
  'popular',
  'now-playing',
  'thai',
] as const;
export type ImportList = (typeof IMPORT_LISTS)[number];

// Where each list comes from (SPEC-tmdb-import.md, V3 delta).
const LIST_PATHS: Record<ImportList, string> = {
  'top-rated': '/movie/top_rated',
  popular: '/movie/popular',
  'now-playing': '/movie/now_playing?region=TH',
  thai: '/discover/movie?with_original_language=th&sort_by=vote_count.desc',
};

/** TMDB could not be asked or did not answer well (HTTP error or unreachable). */
export class TmdbRequestError extends Error {}

/** TMDB answered 404: what was asked for does not exist. */
export class TmdbNotFoundError extends TmdbRequestError {}

// The Import talks to TMDB only through this interface, so tests pass a fake
// client with fixture JSON and never call the real API.
export interface TmdbClient {
  /** The first `limit` Movie ids of a TMDB list. */
  listMovieIds(list: ImportList, limit: number): Promise<number[]>;
  /** The first search result for a title, or null when there is none. */
  searchMovieId(query: string): Promise<number | null>;
  /** One page of TMDB search results (`include_adult=false`), for the API. */
  searchMovies(query: string, page: number): Promise<TmdbSearchPage>;
  /** TMDB genre id → Thai name (`/genre/movie/list?language=th`). */
  genreNamesTh(): Promise<Map<number, string>>;
  movie(id: number): Promise<TmdbMovie>;
  person(id: number): Promise<TmdbPerson>;
}

export type TmdbHttpClientOptions = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxInFlight?: number;
  maxRetries?: number;
  /** Where TMDB lives; only a local fake server (Playwright) changes it. */
  baseUrl?: string;
};

export const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const LIST_PAGE_SIZE = 20;
const APPEND =
  'credits,keywords,videos,images,release_dates,translations,watch/providers';

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * TMDB v3 over the global fetch (no extra dependency).
 * SPEC-tmdb-import.md rule 7: at most 4 requests in flight; on a 429, wait
 * for Retry-After and try again, up to 3 times.
 * The token goes only into the Authorization header, never into an error.
 */
export class TmdbHttpClient implements TmdbClient {
  private readonly fetchFn: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxInFlight: number;
  private readonly maxRetries: number;
  private readonly baseUrl: string;
  private inFlight = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(
    private readonly accessToken: string,
    options: TmdbHttpClientOptions = {},
  ) {
    this.fetchFn = options.fetch ?? fetch;
    this.sleep = options.sleep ?? defaultSleep;
    this.maxInFlight = options.maxInFlight ?? 4;
    this.maxRetries = options.maxRetries ?? 3;
    this.baseUrl = options.baseUrl ?? TMDB_BASE_URL;
  }

  async searchMovieId(query: string): Promise<number | null> {
    const body = await this.get<TmdbMoviePage>(
      `/search/movie?query=${encodeURIComponent(query)}`,
    );
    return body.results[0]?.id ?? null;
  }

  searchMovies(query: string, page: number): Promise<TmdbSearchPage> {
    return this.get<TmdbSearchPage>(
      `/search/movie?query=${encodeURIComponent(query)}&include_adult=false&page=${page}`,
    );
  }

  async genreNamesTh(): Promise<Map<number, string>> {
    const body = await this.get<TmdbGenreList>('/genre/movie/list?language=th');
    return new Map(body.genres.map((g) => [g.id, g.name]));
  }

  async listMovieIds(list: ImportList, limit: number): Promise<number[]> {
    const path = LIST_PATHS[list];
    const joiner = path.includes('?') ? '&' : '?';
    const ids: number[] = [];
    const pages = Math.ceil(limit / LIST_PAGE_SIZE);
    for (let page = 1; page <= pages; page += 1) {
      const body = await this.get<TmdbMoviePage>(
        `${path}${joiner}page=${page}`,
      );
      for (const { id } of body.results) {
        if (!ids.includes(id)) ids.push(id);
      }
      if (page >= body.total_pages) break;
    }
    return ids.slice(0, limit);
  }

  movie(id: number): Promise<TmdbMovie> {
    return this.get<TmdbMovie>(`/movie/${id}?append_to_response=${APPEND}`);
  }

  person(id: number): Promise<TmdbPerson> {
    return this.get<TmdbPerson>(`/person/${id}`);
  }

  private async get<T>(path: string): Promise<T> {
    await this.acquire();
    try {
      for (let attempt = 0; ; attempt += 1) {
        let res: Response;
        try {
          res = await this.fetchFn(`${this.baseUrl}${path}`, {
            headers: {
              Authorization: `Bearer ${this.accessToken}`,
              Accept: 'application/json',
            },
          });
        } catch (cause) {
          // DNS, refused connection, timeout…
          throw new TmdbRequestError(
            `TMDB unreachable on ${path.split('?')[0]}`,
            { cause },
          );
        }
        if (res.status === 429 && attempt < this.maxRetries) {
          await this.sleep(retryAfterMs(res.headers.get('retry-after')));
          continue;
        }
        if (!res.ok) {
          // Path only (no query string, no token): safe to print.
          const Failure =
            res.status === 404 ? TmdbNotFoundError : TmdbRequestError;
          throw new Failure(`TMDB ${res.status} on ${path.split('?')[0]}`);
        }
        return (await res.json()) as T;
      }
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.inFlight < this.maxInFlight) {
      this.inFlight += 1;
      return;
    }
    // release() hands its slot straight to the next waiter.
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.inFlight -= 1;
  }
}

// Retry-After is in seconds (or an HTTP date); fall back to 1 s.
export function retryAfterMs(header: string | null): number {
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
    const date = Date.parse(header);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  return 1000;
}
