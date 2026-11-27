import { spawnSync } from 'node:child_process';
import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signUpMember } from './helpers/auth.js';
import { seedCatalogue } from '../prisma/seed/catalogue.js';
import { importFromTmdb } from '../prisma/import/run-import.js';
import {
  brokenMovie,
  FakeTmdbClient,
  fixtureOne,
  fixtureTwo,
  inception,
  PEOPLE,
} from './fixtures/tmdb.js';

// SPEC-tmdb-import.md → Success Criteria. A fake TMDB client serves fixture
// JSON; the real TMDB is never called. Tests run in order and build on each other.
describe('TMDB Import (e2e, fake TMDB client)', () => {
  let ctx: TestContext;
  let savedToken: string | undefined;
  let inceptionId: number;
  let before: {
    ratingAvg: string | null;
    reviewCount: number;
    streamingLinks: number;
  };
  const seedPersonId: Record<string, number> = {};

  const fixtures = () => [inception(), fixtureOne(), fixtureTwo()];

  const counts = async () => ({
    movies: await ctx.prisma.movie.count(),
    people: await ctx.prisma.person.count(),
    credits: await ctx.prisma.credit.count(),
    genres: await ctx.prisma.genre.count(),
    keywords: await ctx.prisma.keyword.count(),
    trailers: await ctx.prisma.trailer.count(),
    photos: await ctx.prisma.photo.count(),
    reviews: await ctx.prisma.review.count(),
    watchlist: await ctx.prisma.watchlistItem.count(),
    streamingLinks: await ctx.prisma.streamingLink.count(),
  });

  beforeAll(async () => {
    // [criterion 9] the API must boot without the TMDB token.
    savedToken = process.env['TMDB_ACCESS_TOKEN'];
    delete process.env['TMDB_ACCESS_TOKEN'];
    ctx = await createTestApp();

    await seedCatalogue(ctx.prisma);
    for (const name of [PEOPLE.dicaprio.name, PEOPLE.gordonLevitt.name]) {
      seedPersonId[name] = (
        await ctx.prisma.person.findFirstOrThrow({ where: { name } })
      ).id;
    }
    // A second "Joseph Gordon-Levitt": two Persons share that name now.
    await ctx.prisma.person.create({
      data: { name: PEOPLE.gordonLevitt.name },
    });

    inceptionId = (
      await ctx.prisma.movie.findUniqueOrThrow({ where: { tmdbId: 27205 } })
    ).id;
    const member = await signUpMember(ctx.http);
    await request(ctx.http)
      .put(`/movies/${inceptionId}/review`)
      .set(bearer(member.token))
      .send({ score: 8, comment: 'Dreams within dreams.' })
      .expect((r) => expect(r.status).toBeLessThan(300));
    await request(ctx.http)
      .put(`/me/watchlist/${inceptionId}`)
      .set(bearer(member.token))
      .expect((r) => expect(r.status).toBeLessThan(300));

    const row = await ctx.prisma.movie.findUniqueOrThrow({
      where: { id: inceptionId },
      include: { _count: { select: { streamingLinks: true } } },
    });
    before = {
      ratingAvg: row.ratingAvg?.toString() ?? null,
      reviewCount: row.reviewCount,
      streamingLinks: row._count.streamingLinks,
    };
    expect(before.reviewCount).toBe(1);
    expect(before.streamingLinks).toBeGreaterThan(0);
  });

  afterAll(async () => {
    if (savedToken !== undefined) process.env['TMDB_ACCESS_TOKEN'] = savedToken;
    await closeTestApp(ctx);
  });

  it('[criterion 9] the API starts and serves without TMDB_ACCESS_TOKEN', async () => {
    expect(process.env['TMDB_ACCESS_TOKEN']).toBeUndefined();
    await request(ctx.http).get('/movies').expect(200);
  });

  describe('first Import', () => {
    let client: FakeTmdbClient;

    beforeAll(async () => {
      client = new FakeTmdbClient(fixtures());
      const summary = await importFromTmdb(ctx.prisma, client, { limit: 100 });
      expect(summary).toEqual({
        moviesCreated: 2,
        moviesUpdated: 1,
        // New: Watanabe, Gordon-Levitt (name shared), Fixture Director,
        // Fixture Actor. Claimed: Nolan, DiCaprio, Page, Hardy.
        peopleCreated: 4,
        peopleUpdated: 4,
        skipped: 0,
      });
    });

    it('[criterion 4] a seed Movie keeps its Review, Community Rating, Watchlist entry and Streaming Links, and gains a posterUrl', async () => {
      const row = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
        include: { _count: { select: { streamingLinks: true } } },
      });
      expect(row.id).toBe(inceptionId); // updated, not a second Inception
      expect(row.ratingAvg?.toString() ?? null).toBe(before.ratingAvg);
      expect(row.reviewCount).toBe(before.reviewCount);
      expect(row._count.streamingLinks).toBe(before.streamingLinks);
      expect(
        await ctx.prisma.review.count({ where: { movieId: row.id } }),
      ).toBe(1);
      expect(
        await ctx.prisma.watchlistItem.count({ where: { movieId: row.id } }),
      ).toBe(1);

      const page = (
        await request(ctx.http).get(`/movies/${inceptionId}`).expect(200)
      ).body;
      expect(page.posterUrl).toBe(
        'https://image.tmdb.org/t/p/w500/inception.jpg',
      );
      expect(page.communityRating).toEqual({ average: 8, count: 1 });
      expect(page.synopsis).toBe('Cobb steals secrets from dreams.');
      expect(page.certification).toBe('PG_13');
      expect(page.trailers).toEqual([
        expect.objectContaining({
          title: 'Official Trailer',
          youtubeUrl: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
        }),
      ]);
      expect(page.photos.map((p: { url: string }) => p.url)).toEqual([
        'https://image.tmdb.org/t/p/w1280/b1.jpg',
        'https://image.tmdb.org/t/p/w1280/b2.jpg',
      ]);
      expect(page.directors.map((d: { name: string }) => d.name)).toEqual([
        'Christopher Nolan',
      ]);
      expect(page.writers.map((d: { name: string }) => d.name)).toEqual([
        'Christopher Nolan',
      ]);
      expect(JSON.stringify(page)).not.toContain('tmdbId');
    });

    it('[criterion 6] TMDB "Science Fiction" lands in the existing "Sci-Fi" Genre', async () => {
      const sciFi = await ctx.prisma.genre.findUniqueOrThrow({
        where: { name: 'Sci-Fi' },
        include: { movies: { select: { tmdbId: true } } },
      });
      expect(sciFi.movies.map((m) => m.tmdbId)).toEqual(
        expect.arrayContaining([27205, 990002]),
      );
      expect(
        await ctx.prisma.genre.count({ where: { name: 'Science Fiction' } }),
      ).toBe(0);

      const genres = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
        select: {
          genres: { select: { name: true }, orderBy: { name: 'asc' } },
        },
      });
      // Replaced with what TMDB says: "Thriller" from the seed is gone.
      expect(genres.genres.map((g) => g.name)).toEqual([
        'Action',
        'Adventure',
        'Sci-Fi',
      ]);
    });

    it('[criterion 7] a seed Person with a unique name is claimed; a shared name creates a new Person', async () => {
      const dicaprio = await ctx.prisma.person.findUniqueOrThrow({
        where: { tmdbId: PEOPLE.dicaprio.id },
      });
      expect(dicaprio.id).toBe(seedPersonId[PEOPLE.dicaprio.name]);
      expect(dicaprio.bio).toBe('Leonardo DiCaprio biography.');
      expect(dicaprio.photoUrl).toBe(
        'https://image.tmdb.org/t/p/w185/p6193.jpg',
      );

      const jgl = await ctx.prisma.person.findMany({
        where: { name: PEOPLE.gordonLevitt.name },
        orderBy: { id: 'asc' },
      });
      expect(jgl).toHaveLength(3);
      expect(jgl.map((p) => p.tmdbId)).toEqual([
        null,
        null,
        PEOPLE.gordonLevitt.id,
      ]);
      expect(jgl[0]?.id).toBe(seedPersonId[PEOPLE.gordonLevitt.name]);
    });

    it('a Person in several Movies is fetched once per run (rule 6)', () => {
      const nolanCalls = client.personCalls.filter((id) => id === 525);
      expect(nolanCalls).toHaveLength(1);
      expect(new Set(client.personCalls).size).toBe(client.personCalls.length);
    });

    it('the Movie and Person APIs never show tmdbId', async () => {
      const list = await request(ctx.http).get('/movies?limit=50').expect(200);
      const person = await request(ctx.http)
        .get(`/people/${seedPersonId[PEOPLE.dicaprio.name]}`)
        .expect(200);
      expect(JSON.stringify([list.body, person.body])).not.toContain('tmdbId');
    });
  });

  it('[criterion 3] running the Import twice with the same fixtures → the same row counts', async () => {
    const afterFirst = await counts();

    const summary = await importFromTmdb(
      ctx.prisma,
      new FakeTmdbClient(fixtures()),
      { limit: 100 },
    );

    expect(await counts()).toEqual(afterFirst);
    expect(summary).toEqual({
      moviesCreated: 0,
      moviesUpdated: 3,
      peopleCreated: 0,
      peopleUpdated: 8,
      skipped: 0,
    });
  });

  it('[criterion 5] Credits follow the newer fixture: a removed actor loses the Credit, the Person stays', async () => {
    const hardy = await ctx.prisma.person.findUniqueOrThrow({
      where: { tmdbId: PEOPLE.hardy.id },
    });
    const castOf = async () =>
      (
        await ctx.prisma.credit.findMany({
          where: { movie: { tmdbId: 27205 }, role: 'CAST' },
          orderBy: { order: 'asc' },
          select: { personId: true, order: true },
        })
      ).map((c) => c.personId);
    expect(await castOf()).toContain(hardy.id);

    const newer = inception([
      PEOPLE.dicaprio,
      PEOPLE.gordonLevitt,
      PEOPLE.page,
      PEOPLE.watanabe,
    ]);
    await importFromTmdb(ctx.prisma, new FakeTmdbClient([newer]), {
      limit: 100,
    });

    const cast = await castOf();
    expect(cast).toHaveLength(4);
    expect(cast).not.toContain(hardy.id);
    // Still a Person, and still credited on The Fixture.
    expect(
      await ctx.prisma.credit.count({ where: { personId: hardy.id } }),
    ).toBe(1);
  });

  it('[criterion 8] one Movie that fails to save → the others are still imported and 1 is skipped', async () => {
    const warnings: string[] = [];
    const summary = await importFromTmdb(
      ctx.prisma,
      new FakeTmdbClient([fixtureOne(), brokenMovie(), fixtureTwo()]),
      { limit: 100, log: { info: () => {}, warn: (m) => warnings.push(m) } },
    );

    expect(summary).toMatchObject({ moviesUpdated: 2, skipped: 1 });
    expect(warnings).toEqual([
      expect.stringContaining('[2/3] skipped TMDB movie 990003'),
    ]);
    // Rolled back as a whole: neither the Movie nor its new Person exists.
    expect(await ctx.prisma.movie.count({ where: { tmdbId: 990003 } })).toBe(0);
    expect(
      await ctx.prisma.person.count({ where: { tmdbId: PEOPLE.doomed.id } }),
    ).toBe(0);
  });

  it('a Movie without a release date is skipped', async () => {
    const summary = await importFromTmdb(
      ctx.prisma,
      new FakeTmdbClient([{ id: 990004, title: 'Undated', release_date: '' }]),
      { limit: 100 },
    );
    expect(summary).toEqual({
      moviesCreated: 0,
      moviesUpdated: 0,
      peopleCreated: 0,
      peopleUpdated: 0,
      skipped: 1,
    });
  });

  it('--limit is respected', async () => {
    const client = new FakeTmdbClient(fixtures());
    const summary = await importFromTmdb(ctx.prisma, client, { limit: 1 });
    expect(summary.moviesCreated + summary.moviesUpdated).toBe(1);
  });

  it('[criterion 10] `db seed` still works after an Import (it replaces the catalogue)', async () => {
    await seedCatalogue(ctx.prisma);
    expect(await ctx.prisma.movie.count()).toBe(12);
    expect(await ctx.prisma.movie.count({ where: { tmdbId: 990001 } })).toBe(0);
  });

  it('[criterion 9] the script without TMDB_ACCESS_TOKEN stops with a readable error', () => {
    const run = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'prisma/import/import-tmdb.ts', '--limit', '1'],
      {
        // Empty, so dotenv (which never overrides a set variable) can't fill it from .env.
        env: { ...process.env, TMDB_ACCESS_TOKEN: '' },
        encoding: 'utf8',
        timeout: 60_000,
      },
    );

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Cannot start the TMDB Import');
    expect(run.stderr).toContain('TMDB_ACCESS_TOKEN');
    expect(run.stderr).not.toMatch(/\n\s+at /); // no stack trace
  }, 60_000);
});

// `pnpm import:tmdb --existing`: re-import every Movie that already has a
// tmdbId (the seed's 12 aren't in TMDB Top Rated's first pages).
describe('TMDB Import --existing (e2e, fake TMDB client)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedCatalogue(ctx.prisma);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('a seed Movie gains its posterUrl and keeps its Reviews, Community Rating, Watchlist and Streaming Links', async () => {
    const inceptionId = (
      await ctx.prisma.movie.findUniqueOrThrow({ where: { tmdbId: 27205 } })
    ).id;
    const member = await signUpMember(ctx.http);
    await request(ctx.http)
      .put(`/movies/${inceptionId}/review`)
      .set(bearer(member.token))
      .send({ score: 7, comment: 'Kept.' })
      .expect(200);
    await request(ctx.http)
      .put(`/me/watchlist/${inceptionId}`)
      .set(bearer(member.token))
      .expect(204);
    const snapshot = async () => {
      const row = await ctx.prisma.movie.findUniqueOrThrow({
        where: { id: inceptionId },
        include: {
          _count: {
            select: {
              reviews: true,
              watchlistedBy: true,
              streamingLinks: true,
            },
          },
        },
      });
      return {
        ratingAvg: row.ratingAvg?.toString() ?? null,
        reviewCount: row.reviewCount,
        counts: row._count,
        posterUrl: row.posterUrl,
      };
    };
    const before = await snapshot();
    expect(before.posterUrl).toBeNull();
    const moviesBefore = await ctx.prisma.movie.count();

    // The fake knows Inception (seed) and The Fixture (NOT in our catalogue).
    // The other 11 seed ids answer 404, so they're skipped.
    const client = new FakeTmdbClient([inception(), fixtureOne()]);
    const topRated = vi.spyOn(client, 'topRatedMovieIds');
    const summary = await importFromTmdb(ctx.prisma, client, {
      source: 'existing',
    });

    expect(topRated).not.toHaveBeenCalled();
    expect(summary).toMatchObject({
      moviesCreated: 0,
      moviesUpdated: 1,
      skipped: 11,
    });
    const after = await snapshot();
    expect(after.posterUrl).toBe(
      'https://image.tmdb.org/t/p/w500/inception.jpg',
    );
    expect({ ...after, posterUrl: null }).toEqual(before);
    // Only Movies already in the catalogue: nothing new, nothing copied.
    expect(await ctx.prisma.movie.count()).toBe(moviesBefore);
    expect(await ctx.prisma.movie.count({ where: { tmdbId: 990001 } })).toBe(0);
    expect(
      await ctx.prisma.movie.count({ where: { title: 'Inception' } }),
    ).toBe(1);

    const page = (
      await request(ctx.http).get(`/movies/${inceptionId}`).expect(200)
    ).body;
    expect(page.communityRating).toEqual({ average: 7, count: 1 });
  });

  it('a Movie without a tmdbId (added by an Admin) is left alone', async () => {
    const handMade = await ctx.prisma.movie.create({
      data: { title: 'Hand-made', releaseYear: 2020 },
    });
    const client = new FakeTmdbClient([inception()]);
    const movie = vi.spyOn(client, 'movie');

    await importFromTmdb(ctx.prisma, client, { source: 'existing' });

    expect(movie).toHaveBeenCalledTimes(12); // the seed's 12 tmdbIds only
    expect(
      await ctx.prisma.movie.findUniqueOrThrow({ where: { id: handMade.id } }),
    ).toMatchObject({ title: 'Hand-made', posterUrl: null, tmdbId: null });
  });
});
