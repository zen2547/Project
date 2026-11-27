import { spawnSync } from 'node:child_process';
import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signUpMember } from './helpers/auth.js';
import { seedCatalogue } from '../prisma/seed/catalogue.js';
import { ImportConfigError } from '../prisma/import/import-options.js';
import { importFromTmdb } from '../prisma/import/run-import.js';
import {
  brokenMovie,
  FakeTmdbClient,
  fixtureOne,
  fixtureTwo,
  inception,
  PEOPLE,
  PROVIDERS,
  watchLink,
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

  // Links an Admin (or the seed) wrote: the Import must never touch these.
  const adminLinks = (movieId: number) =>
    ctx.prisma.streamingLink.count({ where: { movieId, imported: false } });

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
    });
    before = {
      ratingAvg: row.ratingAvg?.toString() ?? null,
      reviewCount: row.reviewCount,
      streamingLinks: await adminLinks(inceptionId),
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

    it('[criterion 4] a seed Movie keeps its Review, Community Rating, Watchlist entry and Admin Streaming Links, and gains a posterUrl', async () => {
      const row = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
      });
      expect(row.id).toBe(inceptionId); // updated, not a second Inception
      expect(row.ratingAvg?.toString() ?? null).toBe(before.ratingAvg);
      expect(row.reviewCount).toBe(before.reviewCount);
      expect(await adminLinks(row.id)).toBe(before.streamingLinks);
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
            },
          },
        },
      });
      return {
        ratingAvg: row.ratingAvg?.toString() ?? null,
        reviewCount: row.reviewCount,
        counts: row._count,
        adminLinks: await ctx.prisma.streamingLink.count({
          where: { movieId: inceptionId, imported: false },
        }),
        posterUrl: row.posterUrl,
      };
    };
    const before = await snapshot();
    expect(before.posterUrl).toBeNull();
    const moviesBefore = await ctx.prisma.movie.count();

    // The fake knows Inception (seed) and The Fixture (NOT in our catalogue).
    // The other 11 seed ids answer 404, so they're skipped.
    const client = new FakeTmdbClient([inception(), fixtureOne()]);
    const listed = vi.spyOn(client, 'listMovieIds');
    const summary = await importFromTmdb(ctx.prisma, client, {
      source: 'existing',
    });

    expect(listed).not.toHaveBeenCalled();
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

// SPEC-tmdb-import.md → V3 delta: more sources, Thai text, Thai watch providers.
describe('TMDB Import V3: sources, Thai text, where to watch (e2e, fake TMDB client)', () => {
  let ctx: TestContext;
  const NETFLIX_SEARCH = 'https://www.netflix.com/search?q={query}';

  const linksOf = async (tmdbId: number) =>
    (
      await ctx.prisma.streamingLink.findMany({
        where: { movie: { tmdbId } },
        include: { service: true },
        orderBy: [{ service: { name: 'asc' } }, { access: 'asc' }],
      })
    ).map((l) => ({
      service: l.service.name,
      access: l.access,
      url: l.url,
      imported: l.imported,
    }));

  const movieCount = () => ctx.prisma.movie.count();

  beforeAll(async () => {
    ctx = await createTestApp();
    // The seed gives Netflix, Prime Video and Apple TV their searchUrl.
    await seedCatalogue(ctx.prisma);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('the seed gives Netflix its search template and leaves Max without one', async () => {
    const services = await ctx.prisma.streamingService.findMany();
    const searchUrl = Object.fromEntries(
      services.map((s) => [s.name, s.searchUrl]),
    );
    expect(searchUrl['Netflix']).toBe(NETFLIX_SEARCH);
    expect(searchUrl['Max']).toBeNull();
    expect(services.every((s) => s.tmdbProviderId === null)).toBe(true);
  });

  describe('--id, --search and --list', () => {
    it('--id imports exactly one Movie and prints what it imported', async () => {
      const before = await movieCount();
      const info: string[] = [];
      const summary = await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception(), fixtureOne(), fixtureTwo()]),
        {
          source: 'id',
          id: 990001,
          log: { info: (m) => info.push(m), warn: () => {} },
        },
      );

      expect(summary).toMatchObject({ moviesCreated: 1, moviesUpdated: 0 });
      expect(await movieCount()).toBe(before + 1);
      expect(info).toEqual(['Imported: The Fixture (2001), TMDB 990001']);
    });

    it('--id with an unknown TMDB id fails readably and writes nothing', async () => {
      const before = await movieCount();
      const error = await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([fixtureOne()]),
        { source: 'id', id: 5 },
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ImportConfigError);
      expect((error as Error).message).toBe('No TMDB Movie with id 5');
      expect(await movieCount()).toBe(before);
    });

    it('--search imports the first result and prints it', async () => {
      const info: string[] = [];
      const summary = await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception(), fixtureOne()]),
        {
          source: 'search',
          query: 'Inception',
          log: { info: (m) => info.push(m), warn: () => {} },
        },
      );

      expect(summary).toMatchObject({ moviesCreated: 0, moviesUpdated: 1 });
      expect(info).toEqual(['Imported: Inception (2010), TMDB 27205']);
    });

    it('--search with no result fails readably (exit 1 in the CLI) and writes nothing', async () => {
      const movies = await movieCount();
      const links = await ctx.prisma.streamingLink.count();
      const error = await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception()]),
        { source: 'search', query: 'No Such Film' },
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ImportConfigError);
      expect((error as Error).message).toContain('No TMDB Movie found');
      expect(await movieCount()).toBe(movies);
      expect(await ctx.prisma.streamingLink.count()).toBe(links);
    });

    it('--list asks the client for that list and limit', async () => {
      const client = new FakeTmdbClient([fixtureOne(), fixtureTwo()]);
      const summary = await importFromTmdb(ctx.prisma, client, {
        list: 'thai',
        limit: 2,
      });

      expect(client.listCalls).toEqual([{ list: 'thai', limit: 2 }]);
      expect(summary.moviesCreated + summary.moviesUpdated).toBe(2);
    });
  });

  describe('Thai text', () => {
    beforeAll(async () => {
      await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception(), fixtureOne(), fixtureTwo()]),
        { limit: 100 },
      );
    });

    it('a Movie with a Thai translation gets titleTh and synopsisTh', async () => {
      expect(
        await ctx.prisma.movie.findUniqueOrThrow({
          where: { tmdbId: 27205 },
          select: { titleTh: true, synopsisTh: true },
        }),
      ).toEqual({
        titleTh: 'อินเซ็ปชัน',
        synopsisTh: 'โคบขโมยความลับจากความฝัน',
      });
    });

    it('a Thai title equal to the English one, an empty overview, or no translation → null', async () => {
      for (const tmdbId of [990001, 990002]) {
        expect(
          await ctx.prisma.movie.findUniqueOrThrow({
            where: { tmdbId },
            select: { titleTh: true, synopsisTh: true },
          }),
        ).toEqual({ titleTh: null, synopsisTh: null });
      }
    });

    it('Genre nameTh comes from the Thai genre list, fetched once per run', async () => {
      const th = async (name: string) =>
        (await ctx.prisma.genre.findUniqueOrThrow({ where: { name } })).nameTh;
      expect(await th('Sci-Fi')).toBe('ไซไฟ');
      expect(await th('Drama')).toBe('ดราม่า');
      expect(await th('Action')).toBe('แอ็คชัน');

      const client = new FakeTmdbClient([inception(), fixtureOne()]);
      await importFromTmdb(ctx.prisma, client, { limit: 100 });
      expect(client.genreCalls).toBe(1);
    });

    it('a run whose Thai genre list lacks a Genre never clears its nameTh', async () => {
      await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception()], new Map()),
        { limit: 100 },
      );
      const sciFi = await ctx.prisma.genre.findUniqueOrThrow({
        where: { name: 'Sci-Fi' },
      });
      expect(sciFi.nameTh).toBe('ไซไฟ');
    });
  });

  describe('where to watch', () => {
    it('the seed Netflix row is claimed by name; YouTube is created with its logo', async () => {
      const netflix = await ctx.prisma.streamingService.findUniqueOrThrow({
        where: { name: 'Netflix' },
      });
      expect(netflix.tmdbProviderId).toBe(PROVIDERS.netflix.provider_id);
      expect(netflix.searchUrl).toBe(NETFLIX_SEARCH); // kept
      expect(
        await ctx.prisma.streamingService.count({ where: { name: 'Netflix' } }),
      ).toBe(1);

      const youtube = await ctx.prisma.streamingService.findUniqueOrThrow({
        where: { tmdbProviderId: PROVIDERS.youtube.provider_id },
      });
      expect(youtube.name).toBe('YouTube');
      expect(youtube.logoUrl).toBe('https://image.tmdb.org/t/p/w92/yt.jpg');
      expect(youtube.searchUrl).toBeNull();
    });

    it('TH providers become Streaming Links: right Access, right URL, US entry ignored', async () => {
      expect(await linksOf(27205)).toEqual([
        {
          service: 'Amazon Prime Video',
          access: 'INCLUDED',
          url: expect.any(String),
          imported: false,
        },
        {
          service: 'Apple TV',
          access: 'RENT',
          url: 'https://tv.apple.com/th/search?term=Inception',
          imported: true,
        },
        // The seed's own (Admin) link wins over the imported flatrate Netflix
        // (same service + Access), and is never deleted.
        {
          service: 'Netflix',
          access: 'INCLUDED',
          url: expect.any(String),
          imported: false,
        },
        // Netflix is in two groups: a second link.
        {
          service: 'Netflix',
          access: 'RENT',
          url: 'https://www.netflix.com/search?q=Inception',
          imported: true,
        },
        // `free` and `ads` for YouTube: ONE Free link. No template: TMDB's page.
        {
          service: 'YouTube',
          access: 'FREE',
          url: watchLink(27205),
          imported: true,
        },
      ]);
    });

    it('a flatrate provider gives an Included link whose URL searches the English title, encoded', async () => {
      expect(await linksOf(990001)).toEqual([
        {
          service: 'Netflix',
          access: 'INCLUDED',
          url: 'https://www.netflix.com/search?q=The%20Fixture',
          imported: true,
        },
        {
          // A service TMDB created has no template: TMDB's own page.
          service: 'Obscure Plus',
          access: 'INCLUDED',
          url: watchLink(990001),
          imported: true,
        },
      ]);
    });

    it('streamingCheckedAt is set, also for a Movie with no TH entry (it has no links)', async () => {
      const rows = await ctx.prisma.movie.findMany({
        where: { tmdbId: { in: [27205, 990001, 990002] } },
        select: { tmdbId: true, streamingCheckedAt: true },
      });
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        expect(row.streamingCheckedAt).toBeInstanceOf(Date);
      }
      expect(await linksOf(990002)).toEqual([]);
    });

    it('a second Import without a provider deletes that imported link but keeps an Admin link on the same Movie', async () => {
      const movie = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 990001 },
      });
      const appleTv = await ctx.prisma.streamingService.findUniqueOrThrow({
        where: { name: 'Apple TV' },
      });
      await ctx.prisma.streamingLink.create({
        data: {
          movieId: movie.id,
          serviceId: appleTv.id,
          access: 'BUY',
          url: 'https://tv.apple.com/th/movie/admin-added',
        },
      });
      const checkedBefore = movie.streamingCheckedAt;

      // Obscure Plus is gone from TMDB's list now.
      const newer = fixtureOne();
      const th = newer['watch/providers']?.results?.['TH'];
      if (th) th.flatrate = [PROVIDERS.netflix];
      await importFromTmdb(ctx.prisma, new FakeTmdbClient([newer]), {
        limit: 100,
      });

      expect(await linksOf(990001)).toEqual([
        {
          service: 'Apple TV',
          access: 'BUY',
          url: 'https://tv.apple.com/th/movie/admin-added',
          imported: false,
        },
        {
          service: 'Netflix',
          access: 'INCLUDED',
          url: 'https://www.netflix.com/search?q=The%20Fixture',
          imported: true,
        },
      ]);
      const after = await ctx.prisma.movie.findUniqueOrThrow({
        where: { id: movie.id },
      });
      expect(after.streamingCheckedAt?.getTime()).toBeGreaterThan(
        checkedBefore?.getTime() ?? 0,
      );
    });

    it('no TH entry any more → imported links cleared, Admin links kept, still checked', async () => {
      const gone = fixtureOne();
      delete gone['watch/providers'];
      await importFromTmdb(ctx.prisma, new FakeTmdbClient([gone]), {
        limit: 100,
      });
      expect((await linksOf(990001)).map((l) => l.imported)).toEqual([false]);
    });

    it('My Services survive an Import (rule 3)', async () => {
      const member = await signUpMember(ctx.http);
      const netflix = await ctx.prisma.streamingService.findUniqueOrThrow({
        where: { name: 'Netflix' },
      });
      await ctx.prisma.myService.create({
        data: { userId: member.id, serviceId: netflix.id },
      });

      await importFromTmdb(
        ctx.prisma,
        new FakeTmdbClient([inception(), fixtureOne()]),
        { limit: 100 },
      );

      expect(
        await ctx.prisma.myService.count({ where: { userId: member.id } }),
      ).toBe(1);
    });
  });
});

// A Streaming Service's searchUrl comes from KNOWN_SEARCH_URLS (by TMDB
// provider id): set on create, filled when null, never overwritten.
describe('TMDB Import: known search URLs (e2e, fake TMDB client)', () => {
  let ctx: TestContext;
  const PRIME = {
    provider_id: 119,
    provider_name: 'Amazon Prime Video',
    logo_path: '/prime.jpg',
  };
  const APPLE = {
    provider_id: 350,
    provider_name: 'Apple TV',
    logo_path: '/apple.jpg',
  };

  const service = (name: string) =>
    ctx.prisma.streamingService.findUniqueOrThrow({ where: { name } });

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedCatalogue(ctx.prisma);
    // An Admin-chosen template, and a seed service that lost its template.
    await ctx.prisma.streamingService.update({
      where: { name: 'Netflix' },
      data: { searchUrl: 'https://example.com/netflix?q={query}' },
    });
    await ctx.prisma.streamingService.update({
      where: { name: 'Apple TV' },
      data: { searchUrl: null },
    });

    const movie = fixtureOne();
    const th = movie['watch/providers']?.results?.['TH'];
    if (th) th.flatrate = [PROVIDERS.netflix, PRIME, APPLE];
    await importFromTmdb(ctx.prisma, new FakeTmdbClient([movie]), {
      limit: 100,
    });
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('creating a service for a known provider sets its searchUrl', async () => {
    const prime = await service('Amazon Prime Video');
    expect(prime.tmdbProviderId).toBe(119);
    expect(prime.searchUrl).toBe(
      'https://www.primevideo.com/search?phrase={query}',
    );
  });

  it('an existing service with a null searchUrl is filled (claimed by name)', async () => {
    const apple = await service('Apple TV');
    expect(apple.tmdbProviderId).toBe(350);
    expect(apple.searchUrl).toBe('https://tv.apple.com/th/search?term={query}');
  });

  it('an existing non-null searchUrl is never overwritten, and the link uses it', async () => {
    expect((await service('Netflix')).searchUrl).toBe(
      'https://example.com/netflix?q={query}',
    );
    const link = await ctx.prisma.streamingLink.findFirstOrThrow({
      where: { movie: { tmdbId: 990001 }, service: { name: 'Netflix' } },
    });
    expect(link.url).toBe('https://example.com/netflix?q=The%20Fixture');
  });

  it('a service found by tmdbProviderId with a null searchUrl is filled on a later Import', async () => {
    await ctx.prisma.streamingService.update({
      where: { name: 'Amazon Prime Video' },
      data: { searchUrl: null },
    });
    const movie = fixtureOne();
    const th = movie['watch/providers']?.results?.['TH'];
    if (th) th.flatrate = [PRIME];
    await importFromTmdb(ctx.prisma, new FakeTmdbClient([movie]), {
      limit: 100,
    });
    expect((await service('Amazon Prime Video')).searchUrl).toBe(
      'https://www.primevideo.com/search?phrase={query}',
    );
  });

  it('a provider with no known template (YouTube) stays null', async () => {
    const movie = fixtureOne();
    const th = movie['watch/providers']?.results?.['TH'];
    if (th) th.flatrate = [PROVIDERS.youtube];
    await importFromTmdb(ctx.prisma, new FakeTmdbClient([movie]), {
      limit: 100,
    });
    expect((await service('YouTube')).searchUrl).toBeNull();
  });
});
