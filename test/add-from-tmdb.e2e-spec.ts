import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signUpMember, SignedInMember } from './helpers/auth.js';
import { seedCatalogue } from '../prisma/seed/catalogue.js';
import { TMDB_CLIENT, TMDB_CLOCK } from '../src/tmdb/tmdb.constants.js';
import type { TmdbMovie } from '../src/tmdb/tmdb-types.js';
import {
  FakeTmdbClient,
  fixtureOne,
  fixtureTwo,
  inception,
  PEOPLE,
} from './fixtures/tmdb.js';

// SPEC-add-from-tmdb.md → API Success Criteria. A fake TMDB client serves
// fixture JSON; the real TMDB is never called. Tests build on each other.

/** A full Movie (Credits, Trailer, Photos, Where to watch) the seed lacks. */
const fullMovie = (): TmdbMovie => ({
  ...inception([PEOPLE.actor2, PEOPLE.hardy]),
  id: 990020,
  title: 'Oppenheimer Fixture',
  release_date: '2023-07-19',
});

const undated = (): TmdbMovie => ({
  id: 990030,
  title: 'Undated Fixture',
  release_date: '',
});

describe('Add a Movie from TMDB (e2e, fake TMDB client)', () => {
  let ctx: TestContext;
  let member: SignedInMember;
  let now = 1_000_000;
  const fake = new FakeTmdbClient([
    inception(),
    fixtureOne(),
    fixtureTwo(),
    fullMovie(),
    undated(),
  ]);

  beforeAll(async () => {
    ctx = await createTestApp({
      overrides: [
        { provide: TMDB_CLIENT, useValue: fake },
        { provide: TMDB_CLOCK, useValue: () => now },
      ],
    });
    await seedCatalogue(ctx.prisma);
    member = await signUpMember(ctx.http);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const search = (q: string, page?: number, token = member.token) =>
    request(ctx.http)
      .get('/tmdb/search')
      .query({ q, ...(page === undefined ? {} : { page }) })
      .set(bearer(token));
  const add = (tmdbId: number | string, token = member.token) =>
    request(ctx.http).post(`/tmdb/movies/${tmdbId}`).set(bearer(token));

  describe('who may call', () => {
    it('a Guest gets 401 on both endpoints', async () => {
      await request(ctx.http).get('/tmdb/search?q=a').expect(401);
      await request(ctx.http).post('/tmdb/movies/990001').expect(401);
      expect(fake.searchCalls).toHaveLength(0);
      expect(fake.movieCalls).toHaveLength(0);
    });

    it('rejects a bad q, page or tmdbId with 400', async () => {
      await search('').expect(400);
      await search('   ').expect(400);
      await search('x'.repeat(101)).expect(400);
      await search('a', 0).expect(400);
      await request(ctx.http)
        .get('/tmdb/search')
        .set(bearer(member.token))
        .expect(400);
      await add('abc').expect(400);
      await add(0).expect(400);
      expect(fake.searchCalls).toHaveLength(0);
    });
  });

  describe('GET /tmdb/search', () => {
    it('returns TMDB matches with movieId set only for films already in Lumen', async () => {
      const res = await search('Fixture').expect(200);
      expect(res.body.meta).toEqual({ page: 1, totalPages: 1 });
      expect(res.body.data).toEqual([
        {
          tmdbId: 990001,
          title: 'The Fixture',
          releaseYear: 2001,
          posterUrl: 'https://image.tmdb.org/t/p/w185/fixture.jpg',
          movieId: null,
        },
        {
          tmdbId: 990002,
          title: 'Second Fixture',
          releaseYear: 2015,
          posterUrl: null,
          movieId: null,
        },
        expect.objectContaining({ tmdbId: 990020, movieId: null }),
        // No release date on TMDB: still listed, with a null year.
        expect.objectContaining({ tmdbId: 990030, releaseYear: null }),
      ]);

      const known = await search('Inception').expect(200);
      const inceptionRow = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
      });
      expect(known.body.data).toEqual([
        expect.objectContaining({ tmdbId: 27205, movieId: inceptionRow.id }),
      ]);
    });

    it('caches a search for 10 minutes', async () => {
      fake.searchCalls.length = 0;
      await search('Second').expect(200);
      await search('second').expect(200);
      expect(fake.searchCalls).toHaveLength(1);
      now += 10 * 60_000;
      await search('Second').expect(200);
      expect(fake.searchCalls).toHaveLength(2);
    });

    it('answers 429 with Retry-After on the 31st search in a minute', async () => {
      const other = await signUpMember(ctx.http);
      for (let i = 0; i < 30; i += 1) await search(`q${i}`, 1, other.token);
      const res = await search('one more', 1, other.token).expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect(res.body).toEqual({
        message: 'Too many searches. Try again in a minute',
      });
      // The limit is per Member.
      await search('one more').expect(200);
    });
  });

  describe('POST /tmdb/movies/:tmdbId', () => {
    let movieId: number;

    it('creates the Movie with 201 and everything its page needs', async () => {
      const res = await add(990020).expect(201);
      movieId = res.body.movieId;
      expect(res.body).toEqual({ movieId: expect.any(Number) });

      const page = (
        await request(ctx.http).get(`/movies/${movieId}`).expect(200)
      ).body;
      expect(page.title).toBe('Oppenheimer Fixture');
      expect(page.titleTh).toBe('อินเซ็ปชัน');
      expect(page.releaseYear).toBe(2023);
      expect(page.directors.map((d: { name: string }) => d.name)).toEqual([
        'Christopher Nolan',
      ]);
      expect(page.stars.length).toBeGreaterThan(0);
      expect(page.trailers).toEqual([
        expect.objectContaining({
          youtubeUrl: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
        }),
      ]);
      expect(page.photos).toHaveLength(2);
      expect(page.streamingLinks.length).toBeGreaterThan(0);
      expect(JSON.stringify(page)).not.toContain('tmdbId');
    });

    it('sets Thai Genre names', async () => {
      const genre = await ctx.prisma.genre.findUniqueOrThrow({
        where: { name: 'Sci-Fi' },
      });
      expect(genre.nameTh).toBe('ไซไฟ');
    });

    it('adding again answers 200 with the same movieId and imports nothing', async () => {
      const before = fake.movieCalls.length;
      const res = await add(990020).expect(200);
      expect(res.body).toEqual({ movieId });
      expect(fake.movieCalls).toHaveLength(before);
    });

    it('a Movie already in the seed answers 200 and is not re-imported', async () => {
      const before = fake.movieCalls.length;
      const row = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
      });
      const res = await add(27205).expect(200);
      expect(res.body).toEqual({ movieId: row.id });
      expect(fake.movieCalls).toHaveLength(before);
    });

    it('searching again shows the new Movie with its movieId', async () => {
      const res = await search('Oppenheimer').expect(200);
      expect(res.body.data).toEqual([
        expect.objectContaining({ tmdbId: 990020, movieId }),
      ]);
    });

    it('two clicks at once import once', async () => {
      const [a, b] = await Promise.all([add(990001), add(990001)]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 201]);
      expect(a.body.movieId).toBe(b.body.movieId);
      expect(await ctx.prisma.movie.count({ where: { tmdbId: 990001 } })).toBe(
        1,
      );
    });

    it('answers 404 when TMDB has no such film', async () => {
      await add(123456789).expect(404);
    });

    it('answers 422 when the film has no release date, and saves nothing', async () => {
      const res = await add(990030).expect(422);
      expect(res.body).toEqual({
        message: 'This film has no release date on TMDB yet',
      });
      expect(await ctx.prisma.movie.count({ where: { tmdbId: 990030 } })).toBe(
        0,
      );
    });

    it('answers 429 with Retry-After on the 11th add in a minute', async () => {
      now += 60_000;
      const other = await signUpMember(ctx.http);
      // 404s count too: every attempt is one add.
      for (let i = 0; i < 10; i += 1) await add(880000 + i, other.token);
      const res = await add(990002, other.token).expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect(await ctx.prisma.movie.count({ where: { tmdbId: 990002 } })).toBe(
        0,
      );

      // A minute later it works again.
      now += 60_000;
      await add(990002, other.token).expect(201);
    });
  });
});

describe('Add a Movie from TMDB without TMDB_ACCESS_TOKEN (e2e)', () => {
  let ctx: TestContext;
  let member: SignedInMember;

  beforeAll(async () => {
    ctx = await createTestApp({
      overrides: [{ provide: TMDB_CLIENT, useValue: null }],
    });
    await seedCatalogue(ctx.prisma);
    member = await signUpMember(ctx.http);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('both endpoints answer 503 and the rest of the API works', async () => {
    const search = await request(ctx.http)
      .get('/tmdb/search?q=a')
      .set(bearer(member.token))
      .expect(503);
    expect(search.body).toEqual({
      message: "Adding from TMDB isn't set up on this server",
    });
    await request(ctx.http)
      .post('/tmdb/movies/990001')
      .set(bearer(member.token))
      .expect(503);
    await request(ctx.http).get('/movies').expect(200);
  });
});
