import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signInAdmin, signUpMember } from './helpers/auth.js';
import { seedCatalogue } from '../prisma/seed/catalogue.js';
import { SEED_MOVIES } from '../prisma/seed-data/movies.js';
import { isUniqueViolation } from '../src/prisma/prisma-errors.js';

// SPEC-tmdb-import.md → Data model change (T10).
describe('catalogue: tmdbId on Movie and Person (e2e)', () => {
  let ctx: TestContext;
  let adminToken: string;
  let memberToken: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedCatalogue(ctx.prisma);
    // Give every seed Person a tmdbId too, so a leak would show up anywhere.
    const people = await ctx.prisma.person.findMany({ select: { id: true } });
    for (const { id } of people) {
      await ctx.prisma.person.update({
        where: { id },
        data: { tmdbId: 900_000 + id },
      });
    }
    adminToken = (await signInAdmin(ctx.http, ctx.prisma)).token;
    memberToken = (await signUpMember(ctx.http)).token;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('the seed gives the 12 Movies their TMDB ids; seed People start with none', async () => {
    await seedCatalogue(ctx.prisma);

    const movies = await ctx.prisma.movie.findMany({
      select: { title: true, tmdbId: true },
    });
    expect(Object.fromEntries(movies.map((m) => [m.title, m.tmdbId]))).toEqual(
      Object.fromEntries(SEED_MOVIES.map((m) => [m.title, m.tmdbId])),
    );
    expect(await ctx.prisma.person.count({ where: { tmdbId: null } })).toBe(
      await ctx.prisma.person.count(),
    );

    // Back to the state the other tests expect.
    const people = await ctx.prisma.person.findMany({ select: { id: true } });
    for (const { id } of people) {
      await ctx.prisma.person.update({
        where: { id },
        data: { tmdbId: 900_000 + id },
      });
    }
  });

  describe('[criterion 1] the database rejects a duplicate tmdbId', () => {
    it('two Movies with the same tmdbId', async () => {
      const error = await ctx.prisma.movie
        .create({ data: { title: 'Copy', releaseYear: 2010, tmdbId: 27205 } })
        .catch((e: unknown) => e);
      expect(isUniqueViolation(error)).toBe(true);
    });

    it('two People with the same tmdbId', async () => {
      const taken = await ctx.prisma.person.findFirstOrThrow({
        where: { tmdbId: { not: null } },
      });
      const error = await ctx.prisma.person
        .create({ data: { name: 'Copy', tmdbId: taken.tmdbId } })
        .catch((e: unknown) => e);
      expect(isUniqueViolation(error)).toBe(true);
    });

    it('many rows may have no tmdbId (Admin-made Movies and People)', async () => {
      await ctx.prisma.movie.createMany({
        data: [
          { title: 'Hand-made A', releaseYear: 2020 },
          { title: 'Hand-made B', releaseYear: 2021 },
        ],
      });
      await ctx.prisma.person.createMany({
        data: [{ name: 'Hand-made P1' }, { name: 'Hand-made P2' }],
      });
    });
  });

  describe('[criterion 2] tmdbId never appears in an API response', () => {
    let movieId: number;
    let personId: number;

    beforeAll(async () => {
      const movie = await ctx.prisma.movie.findUniqueOrThrow({
        where: { tmdbId: 27205 },
      });
      movieId = movie.id;
      const credit = await ctx.prisma.credit.findFirstOrThrow({
        where: { movieId },
      });
      personId = credit.personId;

      // Library and reviews endpoints embed Movies too.
      await request(ctx.http)
        .put(`/me/watchlist/${movieId}`)
        .set(bearer(memberToken))
        .expect((r) => expect(r.status).toBeLessThan(300));
      await request(ctx.http)
        .put(`/movies/${movieId}/review`)
        .set(bearer(memberToken))
        .send({ score: 9 })
        .expect((r) => expect(r.status).toBeLessThan(300));
    });

    it('in every GET that returns Movies or People', async () => {
      const paths = [
        '/movies?limit=50',
        `/movies/${movieId}`,
        `/movies/${movieId}/credits`,
        `/movies/${movieId}/reviews`,
        '/people?q=a',
        `/people/${personId}`,
        '/me/watchlist',
        '/me/watched',
        '/me/reviews',
        `/me/movies/${movieId}`,
      ];
      for (const path of paths) {
        const res = await request(ctx.http).get(path).set(bearer(memberToken));
        expect(res.status, path).toBe(200);
        expect(JSON.stringify(res.body), path).not.toContain('tmdbId');
      }
    });

    it('in Admin write responses', async () => {
      const created = await request(ctx.http)
        .post('/movies')
        .set(bearer(adminToken))
        .send({ title: 'Admin Movie', releaseYear: 2024 })
        .expect(201);
      const patched = await request(ctx.http)
        .patch(`/movies/${movieId}`)
        .set(bearer(adminToken))
        .send({ runtimeMinutes: 148 })
        .expect(200);
      const person = await request(ctx.http)
        .patch(`/people/${personId}`)
        .set(bearer(adminToken))
        .send({ bio: 'Updated.' })
        .expect(200);

      for (const res of [created, patched, person]) {
        expect(JSON.stringify(res.body)).not.toContain('tmdbId');
      }
    });
  });

  describe('[criterion 2] Admin bodies reject tmdbId (400)', () => {
    it('POST /movies', async () => {
      await request(ctx.http)
        .post('/movies')
        .set(bearer(adminToken))
        .send({ title: 'Sneaky', releaseYear: 2024, tmdbId: 123 })
        .expect(400);
      expect(await ctx.prisma.movie.count({ where: { tmdbId: 123 } })).toBe(0);
    });

    it('PATCH /movies/:id', async () => {
      const movie = await ctx.prisma.movie.findFirstOrThrow();
      await request(ctx.http)
        .patch(`/movies/${movie.id}`)
        .set(bearer(adminToken))
        .send({ tmdbId: 124 })
        .expect(400);
    });

    it('POST /people', async () => {
      await request(ctx.http)
        .post('/people')
        .set(bearer(adminToken))
        .send({ name: 'Sneaky Person', tmdbId: 125 })
        .expect(400);
    });

    it('PATCH /people/:id', async () => {
      const person = await ctx.prisma.person.findFirstOrThrow();
      await request(ctx.http)
        .patch(`/people/${person.id}`)
        .set(bearer(adminToken))
        .send({ tmdbId: 126 })
        .expect(400);
    });
  });
});
