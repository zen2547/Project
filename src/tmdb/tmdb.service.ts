import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { isUniqueViolation } from '../prisma/prisma-errors.js';
import { MemberRateLimiter } from './member-rate-limiter.js';
import { TMDB_CLIENT, TMDB_CLOCK, type Clock } from './tmdb.constants.js';
import {
  TmdbNotFoundError,
  TmdbRequestError,
  type TmdbClient,
} from './tmdb-client.js';
import { imageUrl, releaseYearOf } from './tmdb-mappers.js';
import type { TmdbSearchPage } from './tmdb-types.js';
import { importMovie } from './run-import.js';
import { TtlCache } from './ttl-cache.js';

// SPEC-add-from-tmdb.md. The only code that calls TMDB during a request.

const MINUTE_MS = 60_000;
export const SEARCHES_PER_MINUTE = 30;
export const ADDS_PER_MINUTE = 10;
const SEARCH_CACHE_MS = 10 * MINUTE_MS;
const GENRE_CACHE_MS = 24 * 60 * MINUTE_MS;

export type TmdbSearchItem = {
  tmdbId: number;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  /** Our Movie's id when this tmdbId is already in the catalogue. */
  movieId: number | null;
};

export type TmdbSearchResult = {
  data: TmdbSearchItem[];
  meta: { page: number; totalPages: number };
};

export type AddResult = { movieId: number; created: boolean };

@Injectable()
export class TmdbService {
  private readonly logger = new Logger(TmdbService.name);
  private readonly searchLimiter: MemberRateLimiter;
  private readonly addLimiter: MemberRateLimiter;
  private readonly searches: TtlCache<string, TmdbSearchPage>;
  private readonly genreNames: TtlCache<'th', Map<number, string>>;
  // tmdbId → the add already running, so a double click imports once.
  private readonly adding = new Map<number, Promise<AddResult>>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(TMDB_CLIENT) private readonly client: TmdbClient | null,
    @Inject(TMDB_CLOCK) now: Clock,
  ) {
    this.searchLimiter = new MemberRateLimiter(
      SEARCHES_PER_MINUTE,
      MINUTE_MS,
      now,
      'Too many searches. Try again in a minute',
    );
    this.addLimiter = new MemberRateLimiter(
      ADDS_PER_MINUTE,
      MINUTE_MS,
      now,
      'Too many films added. Try again in a minute',
    );
    this.searches = new TtlCache(SEARCH_CACHE_MS, now);
    this.genreNames = new TtlCache(GENRE_CACHE_MS, now, 1);
  }

  async search(
    memberId: number,
    q: string,
    page: number,
  ): Promise<TmdbSearchResult> {
    const client = this.requireClient();
    this.searchLimiter.consume(memberId);

    const key = `${page}:${q.toLowerCase()}`;
    let result = this.searches.get(key);
    if (!result) {
      result = await this.fromTmdb(() => client.searchMovies(q, page));
      this.searches.set(key, result);
    }

    // Looked up on every call (not cached): a Movie added a minute ago must
    // show as "in Lumen".
    const known = await this.prisma.movie.findMany({
      where: { tmdbId: { in: result.results.map((r) => r.id) } },
      select: { id: true, tmdbId: true },
    });
    const movieIds = new Map(known.map((m) => [m.tmdbId, m.id]));

    return {
      data: result.results.map((r) => ({
        tmdbId: r.id,
        title: r.title,
        releaseYear: releaseYearOf(r.release_date),
        posterUrl: imageUrl('w185', r.poster_path),
        movieId: movieIds.get(r.id) ?? null,
      })),
      meta: { page: result.page, totalPages: result.total_pages },
    };
  }

  async add(memberId: number, tmdbId: number): Promise<AddResult> {
    const client = this.requireClient();
    this.addLimiter.consume(memberId);

    const result = await this.addMovie(client, tmdbId);
    this.logger.log(
      `Member ${memberId} added TMDB ${tmdbId}: ${result.created ? 'created' : 'existing'} (Movie ${result.movieId})`,
    );
    return result;
  }

  private addMovie(client: TmdbClient, tmdbId: number): Promise<AddResult> {
    const running = this.adding.get(tmdbId);
    // The second click of a double click: same Movie, nothing imported twice.
    if (running) return running.then((r) => ({ ...r, created: false }));

    const task = this.importOnce(client, tmdbId).finally(() =>
      this.adding.delete(tmdbId),
    );
    this.adding.set(tmdbId, task);
    return task;
  }

  // Rule 1: never re-import a Movie we already have.
  private async importOnce(
    client: TmdbClient,
    tmdbId: number,
  ): Promise<AddResult> {
    const existing = await this.movieIdOf(tmdbId);
    if (existing !== null) return { movieId: existing, created: false };

    try {
      const imported = await this.fromTmdb(async () =>
        importMovie(
          this.prisma,
          client,
          tmdbId,
          new Map(),
          await this.genreNamesTh(client),
        ),
      );
      if (!imported) {
        throw new UnprocessableEntityException(
          'This film has no release date on TMDB yet',
        );
      }
    } catch (error) {
      // Another request committed the same Movie first: that one wins.
      if (isUniqueViolation(error)) {
        const winner = await this.movieIdOf(tmdbId);
        if (winner !== null) return { movieId: winner, created: false };
      }
      throw error;
    }
    const movieId = await this.movieIdOf(tmdbId);
    if (movieId === null)
      throw new Error(`TMDB ${tmdbId} vanished after import`);
    return { movieId, created: true };
  }

  private async movieIdOf(tmdbId: number): Promise<number | null> {
    const row = await this.prisma.movie.findUnique({
      where: { tmdbId },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  // A failure only costs the Thai Genre names, never the add (same as the CLI).
  private async genreNamesTh(client: TmdbClient): Promise<Map<number, string>> {
    const cached = this.genreNames.get('th');
    if (cached) return cached;
    try {
      const names = await client.genreNamesTh();
      this.genreNames.set('th', names);
      return names;
    } catch (error) {
      this.logger.warn(
        `no Thai Genre names: ${error instanceof Error ? error.message : String(error)}`,
      );
      return new Map();
    }
  }

  private requireClient(): TmdbClient {
    if (!this.client) {
      throw new ServiceUnavailableException(
        "Adding from TMDB isn't set up on this server",
      );
    }
    return this.client;
  }

  // TMDB's answers become ours: 404 → 404, anything else → 502. Our own
  // errors (database, validation) pass through untouched.
  private async fromTmdb<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof TmdbNotFoundError) {
        throw new NotFoundException('TMDB has no film with that id');
      }
      if (error instanceof TmdbRequestError) {
        this.logger.warn(error.message);
        throw new BadGatewayException(
          "TMDB isn't answering right now. Try again in a moment",
        );
      }
      throw error;
    }
  }
}
