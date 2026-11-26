import type { TmdbMovie, TmdbMoviePage, TmdbPerson } from './tmdb-types.js';

// The Import talks to TMDB only through this interface, so tests pass a fake
// client with fixture JSON and never call the real API.
export interface TmdbClient {
  topRatedMovieIds(limit: number): Promise<number[]>;
  movie(id: number): Promise<TmdbMovie>;
  person(id: number): Promise<TmdbPerson>;
}

export type TmdbHttpClientOptions = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxInFlight?: number;
  maxRetries?: number;
};

const BASE_URL = 'https://api.themoviedb.org/3';
const TOP_RATED_PAGE_SIZE = 20;
const APPEND = 'credits,keywords,videos,images,release_dates';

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
  }

  async topRatedMovieIds(limit: number): Promise<number[]> {
    const ids: number[] = [];
    const pages = Math.ceil(limit / TOP_RATED_PAGE_SIZE);
    for (let page = 1; page <= pages; page += 1) {
      const body = await this.get<TmdbMoviePage>(
        `/movie/top_rated?page=${page}`,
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
        const res = await this.fetchFn(`${BASE_URL}${path}`, {
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            Accept: 'application/json',
          },
        });
        if (res.status === 429 && attempt < this.maxRetries) {
          await this.sleep(retryAfterMs(res.headers.get('retry-after')));
          continue;
        }
        if (!res.ok) {
          // Path only (no query string, no token): safe to print.
          throw new Error(`TMDB ${res.status} on ${path.split('?')[0]}`);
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
