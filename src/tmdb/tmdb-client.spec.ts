import {
  retryAfterMs,
  TmdbHttpClient,
  TmdbNotFoundError,
  TmdbRequestError,
} from './tmdb-client.js';

const TOKEN = 'test-token-not-real';

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) => new Response(JSON.stringify(body), { status, headers });

describe('TmdbHttpClient (fake fetch, never the real TMDB)', () => {
  it('sends the token as a Bearer header and asks for the appended data', async () => {
    const fetchFn = vi.fn(async () => json({ id: 27205, title: 'Inception' }));
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn as unknown as typeof fetch,
    });

    await client.movie(27205);

    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/27205?append_to_response=credits,keywords,videos,images,release_dates,translations,watch/providers',
      {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: 'application/json',
        },
      },
    );
  });

  it('on 429 waits for Retry-After and tries again, up to 3 times', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(json({}, 429, { 'Retry-After': '2' }))
      .mockResolvedValueOnce(json({}, 429, { 'Retry-After': '1' }))
      .mockResolvedValueOnce(json({ id: 1, name: 'Ok' }));
    const sleep = vi.fn(async () => {});
    const client = new TmdbHttpClient(TOKEN, { fetch: fetchFn, sleep });

    await expect(client.person(1)).resolves.toEqual({ id: 1, name: 'Ok' });
    expect(sleep.mock.calls).toEqual([[2000], [1000]]);
  });

  it('gives up after 3 retries with an error that never contains the token', async () => {
    const fetchFn = vi.fn(async () => json({}, 429, { 'Retry-After': '0' }));
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn,
      sleep: async () => {},
    });

    const error = (await client.person(9).catch((e: unknown) => e)) as Error;

    expect(fetchFn).toHaveBeenCalledTimes(4); // 1 try + 3 retries
    expect(error.message).toBe('TMDB 429 on /person/9');
    expect(error.message).not.toContain(TOKEN);
  });

  it('an error status is thrown without the query string', async () => {
    const client = new TmdbHttpClient(TOKEN, {
      fetch: async () => json({}, 404),
    });
    await expect(client.movie(1)).rejects.toThrow('TMDB 404 on /movie/1');
  });

  it('a 404 is a TmdbNotFoundError; other statuses are not', async () => {
    const missing = new TmdbHttpClient(TOKEN, {
      fetch: async () => json({}, 404),
    });
    const broken = new TmdbHttpClient(TOKEN, {
      fetch: async () => json({}, 500),
    });
    await expect(missing.movie(1)).rejects.toBeInstanceOf(TmdbNotFoundError);
    await expect(broken.movie(1)).rejects.not.toBeInstanceOf(TmdbNotFoundError);
  });

  it('keeps at most 4 requests in flight', async () => {
    let inFlight = 0;
    let peak = 0;
    const fetchFn = vi.fn(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return json({ id: 1, name: 'P' });
    });
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn as unknown as typeof fetch,
    });

    await Promise.all(Array.from({ length: 12 }, (_, i) => client.person(i)));

    expect(fetchFn).toHaveBeenCalledTimes(12);
    expect(peak).toBe(4);
  });

  describe('listMovieIds', () => {
    const page = (n: number) => ({
      page: n,
      total_pages: 10,
      results: Array.from({ length: 20 }, (_, i) => ({ id: n * 100 + i })),
    });
    // The client always passes the URL as a string.
    const clientWith = (fetchFn: ReturnType<typeof vi.fn>) =>
      new TmdbHttpClient(TOKEN, { fetch: fetchFn as unknown as typeof fetch });
    const paged = () =>
      vi.fn(async (url: string) =>
        json(page(Number(/page=(\d+)/.exec(url)?.[1]))),
      );

    it('pages through a list (20 per page) and stops at the limit', async () => {
      const fetchFn = paged();

      const ids = await clientWith(fetchFn).listMovieIds('top-rated', 25);

      expect(fetchFn).toHaveBeenCalledTimes(2);
      expect(ids).toHaveLength(25);
      expect(ids[0]).toBe(100);
      expect(ids[24]).toBe(204);
    });

    it.each([
      ['top-rated', '/movie/top_rated?page=1'],
      ['popular', '/movie/popular?page=1'],
      ['now-playing', '/movie/now_playing?region=TH&page=1'],
      [
        'thai',
        '/discover/movie?with_original_language=th&sort_by=vote_count.desc&page=1',
      ],
    ] as const)('%s calls %s', async (list, path) => {
      const fetchFn = paged();

      await clientWith(fetchFn).listMovieIds(list, 1);

      expect(fetchFn.mock.calls[0]?.[0]).toBe(
        `https://api.themoviedb.org/3${path}`,
      );
    });

    it('stops at the last page TMDB has', async () => {
      const fetchFn = vi.fn(async (_url: string) =>
        json({ page: 1, total_pages: 1, results: [{ id: 1 }, { id: 2 }] }),
      );

      const ids = await clientWith(fetchFn).listMovieIds('popular', 100);

      expect(ids).toEqual([1, 2]);
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });
  });

  describe('searchMovieId', () => {
    it('URL-encodes the title and returns the first result', async () => {
      const fetchFn = vi.fn(async (_url: string) =>
        json({ page: 1, total_pages: 1, results: [{ id: 27205 }, { id: 9 }] }),
      );
      const client = new TmdbHttpClient(TOKEN, {
        fetch: fetchFn as unknown as typeof fetch,
      });

      await expect(client.searchMovieId('Tom & Jerry')).resolves.toBe(27205);
      expect(fetchFn.mock.calls[0]?.[0]).toBe(
        'https://api.themoviedb.org/3/search/movie?query=Tom%20%26%20Jerry',
      );
    });

    it('no results → null', async () => {
      const client = new TmdbHttpClient(TOKEN, {
        fetch: async () => json({ page: 1, total_pages: 0, results: [] }),
      });
      await expect(client.searchMovieId('zzzz')).resolves.toBeNull();
    });
  });

  describe('searchMovies (the API)', () => {
    it('asks for one page with include_adult=false', async () => {
      const body = {
        page: 2,
        total_pages: 5,
        results: [{ id: 1, title: 'A' }],
      };
      const fetchFn = vi.fn(async (_url: string) => json(body));
      const client = new TmdbHttpClient(TOKEN, {
        fetch: fetchFn as unknown as typeof fetch,
      });

      await expect(client.searchMovies('Tom & Jerry', 2)).resolves.toEqual(
        body,
      );
      expect(fetchFn.mock.calls[0]?.[0]).toBe(
        'https://api.themoviedb.org/3/search/movie?query=Tom%20%26%20Jerry&include_adult=false&page=2',
      );
    });
  });

  it('baseUrl points the client at another server (the Playwright fake)', async () => {
    const fetchFn = vi.fn(async (_url: string) => json({ id: 1, name: 'Ok' }));
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn as unknown as typeof fetch,
      baseUrl: 'http://127.0.0.1:3199/3',
    });
    await client.person(1);
    expect(fetchFn.mock.calls[0]?.[0]).toBe('http://127.0.0.1:3199/3/person/1');
  });

  it('wraps a network failure in TmdbRequestError, without the token', async () => {
    const client = new TmdbHttpClient(TOKEN, {
      fetch: async () => {
        throw new TypeError('fetch failed');
      },
    });
    const error = (await client.person(3).catch((e: unknown) => e)) as Error;
    expect(error).toBeInstanceOf(TmdbRequestError);
    expect(error.message).toBe('TMDB unreachable on /person/3');
  });

  it('genreNamesTh asks for the Thai list and returns id → name', async () => {
    const fetchFn = vi.fn(async (_url: string) =>
      json({
        genres: [
          { id: 28, name: 'แอ็คชัน' },
          { id: 878, name: 'ไซไฟ' },
        ],
      }),
    );
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn as unknown as typeof fetch,
    });

    const names = await client.genreNamesTh();

    expect(fetchFn.mock.calls[0]?.[0]).toBe(
      'https://api.themoviedb.org/3/genre/movie/list?language=th',
    );
    expect(names.get(878)).toBe('ไซไฟ');
    expect(names.size).toBe(2);
  });

  it('retryAfterMs: seconds, else 1 s', () => {
    expect(retryAfterMs('3')).toBe(3000);
    expect(retryAfterMs(null)).toBe(1000);
    expect(retryAfterMs('garbage')).toBe(1000);
  });
});
