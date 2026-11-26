import { retryAfterMs, TmdbHttpClient } from './tmdb-client.js';

const TOKEN = 'test-token-not-real';

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) => new Response(JSON.stringify(body), { status, headers });

describe('TmdbHttpClient (fake fetch, never the real TMDB)', () => {
  it('sends the token as a Bearer header and asks for the appended data', async () => {
    const fetchFn = vi.fn(async () => json({ id: 27205, title: 'Inception' }));
    const client = new TmdbHttpClient(TOKEN, { fetch: fetchFn });

    await client.movie(27205);

    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/27205?append_to_response=credits,keywords,videos,images,release_dates',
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
    const client = new TmdbHttpClient(TOKEN, { fetch: fetchFn });

    await Promise.all(Array.from({ length: 12 }, (_, i) => client.person(i)));

    expect(fetchFn).toHaveBeenCalledTimes(12);
    expect(peak).toBe(4);
  });

  it('topRatedMovieIds pages through Top Rated (20 per page) and stops at the limit', async () => {
    const page = (n: number) => ({
      page: n,
      total_pages: 10,
      results: Array.from({ length: 20 }, (_, i) => ({ id: n * 100 + i })),
    });
    // The client always passes the URL as a string.
    const fetchFn = vi.fn(async (url: string) =>
      json(page(Number(/page=(\d+)/.exec(url)?.[1]))),
    );
    const client = new TmdbHttpClient(TOKEN, {
      fetch: fetchFn as unknown as typeof fetch,
    });

    const ids = await client.topRatedMovieIds(25);

    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(ids).toHaveLength(25);
    expect(ids[0]).toBe(100);
    expect(ids[24]).toBe(204);
  });

  it('retryAfterMs: seconds, else 1 s', () => {
    expect(retryAfterMs('3')).toBe(3000);
    expect(retryAfterMs(null)).toBe(1000);
    expect(retryAfterMs('garbage')).toBe(1000);
  });
});
