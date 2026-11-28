import {
  BadGatewayException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TooManyRequestsException } from '../common/too-many-requests.exception.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TmdbService } from './tmdb.service.js';
import {
  TmdbNotFoundError,
  TmdbRequestError,
  type TmdbClient,
} from './tmdb-client.js';
import type { TmdbSearchPage } from './tmdb-types.js';

const page: TmdbSearchPage = {
  page: 1,
  total_pages: 3,
  results: [
    {
      id: 11,
      title: 'Known',
      release_date: '2001-02-03',
      poster_path: '/k.jpg',
    },
    { id: 22, title: 'Unknown', release_date: '', poster_path: null },
  ],
};

function setup(overrides: Partial<Record<keyof TmdbClient, unknown>> = {}) {
  let now = 0;
  const client = {
    searchMovies: vi.fn().mockResolvedValue(page),
    genreNamesTh: vi.fn().mockResolvedValue(new Map()),
    movie: vi.fn(),
    person: vi.fn(),
    ...overrides,
  };
  const movie = {
    findMany: vi.fn().mockResolvedValue([{ id: 5, tmdbId: 11 }]),
    findUnique: vi.fn().mockResolvedValue({ id: 5 }),
  };
  const prisma = { movie };
  const service = new TmdbService(
    prisma as unknown as PrismaService,
    client as unknown as TmdbClient,
    () => now,
  );
  return {
    service,
    client,
    movie,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('TmdbService.search', () => {
  it('maps results and fills movieId from our catalogue', async () => {
    const { service, movie } = setup();
    const result = await service.search(1, 'k', 1);
    expect(result).toEqual({
      data: [
        {
          tmdbId: 11,
          title: 'Known',
          releaseYear: 2001,
          posterUrl: 'https://image.tmdb.org/t/p/w185/k.jpg',
          movieId: 5,
        },
        {
          tmdbId: 22,
          title: 'Unknown',
          releaseYear: null,
          posterUrl: null,
          movieId: null,
        },
      ],
      meta: { page: 1, totalPages: 3 },
    });
    expect(movie.findMany).toHaveBeenCalledWith({
      where: { tmdbId: { in: [11, 22] } },
      select: { id: true, tmdbId: true },
    });
  });

  it('asks TMDB once per (q, page) for 10 minutes, but looks up movieId every time', async () => {
    const { service, client, movie, advance } = setup();
    await service.search(1, 'Alien', 1);
    await service.search(2, 'alien', 1);
    expect(client.searchMovies).toHaveBeenCalledTimes(1);
    expect(movie.findMany).toHaveBeenCalledTimes(2);

    await service.search(1, 'alien', 2);
    expect(client.searchMovies).toHaveBeenCalledTimes(2);

    advance(10 * 60_000);
    await service.search(1, 'alien', 1);
    expect(client.searchMovies).toHaveBeenCalledTimes(3);
  });

  it('answers 503 without a TMDB client', async () => {
    const service = new TmdbService({} as PrismaService, null, () => 0);
    await expect(service.search(1, 'x', 1)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('answers 429 on the 31st search in a minute', async () => {
    const { service } = setup();
    for (let i = 0; i < 30; i += 1) await service.search(1, `q${i}`, 1);
    await expect(service.search(1, 'one more', 1)).rejects.toBeInstanceOf(
      TooManyRequestsException,
    );
    // Another Member is unaffected.
    await expect(service.search(2, 'one more', 1)).resolves.toBeDefined();
  });

  it('turns a TMDB failure into 502', async () => {
    const { service } = setup({
      searchMovies: vi.fn().mockRejectedValue(new TmdbRequestError('boom')),
    });
    await expect(service.search(1, 'x', 1)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});

describe('TmdbService.add', () => {
  it('returns the existing Movie without calling TMDB (never re-imports)', async () => {
    const { service, client, movie } = setup();
    await expect(service.add(1, 11)).resolves.toEqual({
      movieId: 5,
      created: false,
    });
    expect(movie.findUnique).toHaveBeenCalledWith({
      where: { tmdbId: 11 },
      select: { id: true },
    });
    expect(client.movie).not.toHaveBeenCalled();
    expect(client.genreNamesTh).not.toHaveBeenCalled();
  });

  it('answers 404 when TMDB has no such film', async () => {
    const { service, movie } = setup({
      movie: vi.fn().mockRejectedValue(new TmdbNotFoundError('TMDB 404')),
    });
    movie.findUnique.mockResolvedValue(null);
    await expect(service.add(1, 999)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 429 on the 11th add in a minute', async () => {
    const { service } = setup();
    for (let i = 0; i < 10; i += 1) await service.add(1, 11);
    await expect(service.add(1, 11)).rejects.toBeInstanceOf(
      TooManyRequestsException,
    );
  });

  it('answers 503 without a TMDB client', async () => {
    const service = new TmdbService({} as PrismaService, null, () => 0);
    await expect(service.add(1, 11)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
