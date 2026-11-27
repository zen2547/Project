import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import {
  bearer,
  signInAdmin,
  signUpMember,
  SignedInMember,
} from './helpers/auth.js';

type Access = 'INCLUDED' | 'FREE' | 'RENT' | 'BUY';

const SEARCH = 'https://www.netflix.com/search?q={query}';

// SPEC-where-to-watch.md: Access on Streaming Links, "ready to watch" in
// Browse, searchUrl on Streaming Services and My Services.
describe('where to watch (e2e)', () => {
  let ctx: TestContext;
  let admin: SignedInMember;
  let alice: SignedInMember;
  let bob: SignedInMember;

  let netflix: number;
  let youtube: number;
  let apple: number;

  const asAdmin = () => bearer(admin.token);
  const newMovie = async (title: string, releaseYear = 2000) =>
    (await ctx.prisma.movie.create({ data: { title, releaseYear } })).id;
  const link = (
    movieId: number,
    serviceId: number,
    access: Access,
    imported = false,
  ) =>
    ctx.prisma.streamingLink.create({
      data: {
        movieId,
        serviceId,
        access,
        imported,
        url: `https://example.com/${movieId}/${serviceId}/${access}`,
      },
    });
  const putLink = (
    movieId: number,
    serviceId: number,
    body: object,
    token = admin.token,
  ) =>
    request(ctx.http)
      .put(`/movies/${movieId}/streaming-links/${serviceId}`)
      .set(bearer(token))
      .send(body);
  const page = async (movieId: number) =>
    (await request(ctx.http).get(`/movies/${movieId}`).expect(200)).body;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await signInAdmin(ctx.http, ctx.prisma);
    alice = await signUpMember(ctx.http, { displayName: 'Alice' });
    bob = await signUpMember(ctx.http, { displayName: 'Bob' });

    const service = async (name: string, extra: object = {}) =>
      (
        await request(ctx.http)
          .post('/streaming-services')
          .set(asAdmin())
          .send({ name, ...extra })
          .expect(201)
      ).body.id as number;
    netflix = await service('Netflix', { searchUrl: SEARCH });
    youtube = await service('YouTube');
    apple = await service('Apple TV');
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('Streaming Service searchUrl', () => {
    it('is returned by GET /streaming-services, null when never set', async () => {
      const res = await request(ctx.http)
        .get('/streaming-services')
        .expect(200);
      const byName = Object.fromEntries(
        res.body.map((s: { name: string }) => [s.name, s]),
      );
      expect(byName['Netflix']).toEqual({
        id: netflix,
        name: 'Netflix',
        logoUrl: null,
        searchUrl: SEARCH,
      });
      expect(byName['YouTube'].searchUrl).toBeNull();
      for (const s of res.body) expect(s).not.toHaveProperty('tmdbProviderId');
    });

    it('PATCH sets it, null clears it', async () => {
      const url = 'https://www.youtube.com/results?search_query={query}';
      const set = await request(ctx.http)
        .patch(`/streaming-services/${youtube}`)
        .set(asAdmin())
        .send({ searchUrl: url })
        .expect(200);
      expect(set.body.searchUrl).toBe(url);

      const cleared = await request(ctx.http)
        .patch(`/streaming-services/${youtube}`)
        .set(asAdmin())
        .send({ searchUrl: null })
        .expect(200);
      expect(cleared.body.searchUrl).toBeNull();
    });

    it('400: not https, or without {query}', async () => {
      for (const searchUrl of [
        'http://www.netflix.com/search?q={query}',
        'https://www.netflix.com/search?q=',
        'javascript:alert({query})',
        'not a url {query}',
      ]) {
        await request(ctx.http)
          .post('/streaming-services')
          .set(asAdmin())
          .send({ name: 'Bad', searchUrl })
          .expect(400);
        await request(ctx.http)
          .patch(`/streaming-services/${netflix}`)
          .set(asAdmin())
          .send({ searchUrl })
          .expect(400);
      }
    });
  });

  describe('Streaming Links', () => {
    it('PUT defaults to INCLUDED, returns { service, access, url }', async () => {
      const movieId = await newMovie('Default Access');
      const res = await putLink(movieId, netflix, {
        url: 'https://www.netflix.com/title/1',
      }).expect(200);
      expect(res.body).toEqual({
        service: { id: netflix, name: 'Netflix', logoUrl: null },
        access: 'INCLUDED',
        url: 'https://www.netflix.com/title/1',
      });
    });

    it('PUT on the same Access replaces; another Access adds a second row', async () => {
      const movieId = await newMovie('Two Accesses');
      await putLink(movieId, apple, {
        access: 'RENT',
        url: 'https://tv.apple.com/r1',
      }).expect(200);
      await putLink(movieId, apple, {
        access: 'RENT',
        url: 'https://tv.apple.com/r2',
      }).expect(200);
      await putLink(movieId, apple, {
        access: 'BUY',
        url: 'https://tv.apple.com/b1',
      }).expect(200);

      const rows = await ctx.prisma.streamingLink.findMany({
        where: { movieId },
        orderBy: { access: 'asc' },
      });
      expect(rows.map((r) => [r.access, r.url])).toEqual([
        ['RENT', 'https://tv.apple.com/r2'],
        ['BUY', 'https://tv.apple.com/b1'],
      ]);
    });

    it('400: an unknown access or an extra key', async () => {
      const movieId = await newMovie('Bad Access');
      const url = 'https://example.com/x';
      await putLink(movieId, netflix, { url, access: 'STEAL' }).expect(400);
      await putLink(movieId, netflix, { url, access: 'rent' }).expect(400);
      await putLink(movieId, netflix, { url, imported: true }).expect(400);
    });

    it('Member → 403, Guest → 401', async () => {
      const movieId = await newMovie('Admin Only');
      const body = { url: 'https://example.com/x' };
      await putLink(movieId, netflix, body, alice.token).expect(403);
      await request(ctx.http)
        .put(`/movies/${movieId}/streaming-links/${netflix}`)
        .send(body)
        .expect(401);
    });

    it('the page sorts Included → Free → Rent → Buy, then by service name', async () => {
      const movieId = await newMovie('Sorted');
      await link(movieId, apple, 'BUY');
      await link(movieId, apple, 'RENT');
      await link(movieId, youtube, 'FREE');
      await link(movieId, youtube, 'RENT');
      await link(movieId, netflix, 'INCLUDED');

      const body = await page(movieId);
      expect(
        body.streamingLinks.map(
          (l: { service: { name: string }; access: string }) => [
            l.service.name,
            l.access,
          ],
        ),
      ).toEqual([
        ['Netflix', 'INCLUDED'],
        ['YouTube', 'FREE'],
        ['Apple TV', 'RENT'],
        ['YouTube', 'RENT'],
        ['Apple TV', 'BUY'],
      ]);
      for (const l of body.streamingLinks) {
        expect(Object.keys(l).sort()).toEqual(['access', 'service', 'url']);
        expect(Object.keys(l.service).sort()).toEqual([
          'id',
          'logoUrl',
          'name',
        ]);
      }
    });

    it('streamingCheckedAt is null, then the ISO time the Import set', async () => {
      const movieId = await newMovie('Checked');
      expect((await page(movieId)).streamingCheckedAt).toBeNull();

      const at = new Date('2026-11-20T10:30:00.000Z');
      await ctx.prisma.movie.update({
        where: { id: movieId },
        data: { streamingCheckedAt: at },
      });
      expect((await page(movieId)).streamingCheckedAt).toBe(at.toISOString());
    });

    describe('DELETE', () => {
      const del = (movieId: number, serviceId: number, query = '') =>
        request(ctx.http)
          .delete(`/movies/${movieId}/streaming-links/${serviceId}${query}`)
          .set(asAdmin());
      const accessesOf = async (movieId: number) =>
        (await ctx.prisma.streamingLink.findMany({ where: { movieId } }))
          .map((l) => l.access)
          .sort();

      it('?access= removes just that link', async () => {
        const movieId = await newMovie('Delete One');
        await link(movieId, apple, 'RENT');
        await link(movieId, apple, 'BUY');

        await del(movieId, apple, '?access=RENT').expect(204);
        expect(await accessesOf(movieId)).toEqual(['BUY']);
        await del(movieId, apple, '?access=RENT').expect(404);
      });

      it('without ?access= removes every link of that service', async () => {
        const movieId = await newMovie('Delete All');
        await link(movieId, apple, 'RENT');
        await link(movieId, apple, 'BUY');
        await link(movieId, netflix, 'INCLUDED');

        await del(movieId, apple).expect(204);
        expect(await accessesOf(movieId)).toEqual(['INCLUDED']);
        await del(movieId, apple).expect(404);
      });

      it('400: an unknown ?access=', async () => {
        const movieId = await newMovie('Delete Bad');
        await del(movieId, apple, '?access=nope').expect(400);
      });
    });

    describe('Admin links vs the Import', () => {
      it('PUT writes imported = false, even over an imported link', async () => {
        const movieId = await newMovie('Admin Wins');
        await link(movieId, netflix, 'INCLUDED', true);

        await putLink(movieId, netflix, {
          url: 'https://admin.example.com/x',
        }).expect(200);

        const row = await ctx.prisma.streamingLink.findFirstOrThrow({
          where: { movieId },
        });
        expect(row).toMatchObject({
          imported: false,
          url: 'https://admin.example.com/x',
        });
      });

      it('an Import that replaces imported links leaves the Admin link alone', async () => {
        const movieId = await newMovie('Survivor');
        await link(movieId, netflix, 'INCLUDED', true);
        await putLink(movieId, youtube, {
          access: 'FREE',
          url: 'https://admin.example.com/y',
        }).expect(200);

        // What the Import does on each run: drop its own rows, write new ones.
        await ctx.prisma.streamingLink.deleteMany({
          where: { movieId, imported: true },
        });
        await link(movieId, apple, 'RENT', true);

        const body = await page(movieId);
        expect(
          body.streamingLinks.map(
            (l: { service: { name: string } }) => l.service.name,
          ),
        ).toEqual(['YouTube', 'Apple TV']);
      });
    });
  });

  describe('GET /movies?serviceIds= (ready to watch)', () => {
    // Own services, so links from the tests above don't count here.
    let netflix: number;
    let youtube: number;
    let apple: number;
    let included: number;
    let free: number;
    let rentOnly: number;
    let otherService: number;
    let noLinks: number;

    beforeAll(async () => {
      const make = async (name: string) =>
        (await ctx.prisma.streamingService.create({ data: { name } })).id;
      netflix = await make('Ready A');
      youtube = await make('Ready B');
      apple = await make('Ready C');
      included = await newMovie('Ready Included', 2001);
      free = await newMovie('Ready Free', 2002);
      rentOnly = await newMovie('Rent Only', 2003);
      otherService = await newMovie('Other Service', 2004);
      noLinks = await newMovie('No Links', 2005);
      await link(included, netflix, 'INCLUDED');
      await link(free, netflix, 'FREE');
      await link(rentOnly, netflix, 'RENT');
      await link(rentOnly, netflix, 'BUY');
      await link(otherService, apple, 'INCLUDED');
      // Included on Netflix AND Free on YouTube: still listed once.
      await link(included, youtube, 'FREE');
      expect(noLinks).toBeGreaterThan(0);
    });

    const browse = async (query: string) =>
      (await request(ctx.http).get(`/movies${query}`).expect(200)).body as {
        data: { id: number; title: string }[];
        meta: { total: number };
      };

    it('only Movies with an Included or Free link on that service; Rent/Buy-only is out', async () => {
      const res = await browse(
        `?serviceIds=${netflix}&sort=year&order=asc&limit=50`,
      );
      expect(res.data.map((m) => m.id)).toEqual([included, free]);
      expect(res.meta.total).toBe(2);
    });

    it('several services: any of them; a Movie is listed once', async () => {
      const res = await browse(
        `?serviceIds=${netflix},${youtube},${apple}&sort=year&order=asc&limit=50`,
      );
      expect(res.data.map((m) => m.id)).toEqual([included, free, otherService]);
      expect(res.meta.total).toBe(3);
    });

    it('combines with the other filters, sort and pagination', async () => {
      const filtered = await browse(
        `?serviceIds=${netflix},${apple}&year=2002`,
      );
      expect(filtered.data.map((m) => m.id)).toEqual([free]);

      const paged = await browse(
        `?serviceIds=${netflix},${apple}&sort=year&order=desc&limit=1&page=2`,
      );
      expect(paged.data.map((m) => m.id)).toEqual([free]);
      expect(paged.meta.total).toBe(3);

      const searched = await browse(`?serviceIds=${netflix}&q=free`);
      expect(searched.data.map((m) => m.id)).toEqual([free]);
    });

    it('an id with no Movies → empty page, not an error', async () => {
      const res = await browse('?serviceIds=99999');
      expect(res.data).toEqual([]);
      expect(res.meta.total).toBe(0);
    });

    it('400: empty, non-numeric, zero, or more than 20 ids', async () => {
      const tooMany = Array.from({ length: 21 }, (_, i) => i + 1).join(',');
      for (const bad of ['', 'abc', '8,x', '0', '-3', '8,,9', tooMany]) {
        await request(ctx.http).get(`/movies?serviceIds=${bad}`).expect(400);
      }
      await request(ctx.http)
        .get('/movies?serviceIds=1&serviceIds=2')
        .expect(400);
    });
  });

  describe('My Services: /me/services', () => {
    const get = (who: SignedInMember) =>
      request(ctx.http).get('/me/services').set(bearer(who.token));
    const replace = (who: SignedInMember, body: object) =>
      request(ctx.http).put('/me/services').set(bearer(who.token)).send(body);

    it('401 without a token', async () => {
      await request(ctx.http).get('/me/services').expect(401);
      await request(ctx.http)
        .put('/me/services')
        .send({ serviceIds: [] })
        .expect(401);
    });

    it('a new Member has none', async () => {
      const fresh = await signUpMember(ctx.http);
      expect((await get(fresh).expect(200)).body).toEqual({ data: [] });
    });

    it('PUT replaces the set and returns it sorted by name', async () => {
      const first = await replace(alice, {
        serviceIds: [youtube, netflix],
      }).expect(200);
      expect(first.body).toEqual({
        data: [
          { id: netflix, name: 'Netflix', logoUrl: null },
          { id: youtube, name: 'YouTube', logoUrl: null },
        ],
      });
      expect((await get(alice).expect(200)).body).toEqual(first.body);

      // Replace, not merge: Netflix is gone, Apple TV is in.
      const second = await replace(alice, {
        serviceIds: [apple, youtube],
      }).expect(200);
      expect(second.body.data.map((s: { name: string }) => s.name)).toEqual([
        'Apple TV',
        'YouTube',
      ]);

      const cleared = await replace(alice, { serviceIds: [] }).expect(200);
      expect(cleared.body).toEqual({ data: [] });
    });

    it('400 for an unknown id, and nothing changes', async () => {
      await replace(alice, { serviceIds: [netflix] }).expect(200);
      const res = await replace(alice, {
        serviceIds: [youtube, 99999],
      }).expect(400);
      expect(res.body).toEqual({ message: 'Unknown serviceIds: 99999' });
      expect(
        (await get(alice).expect(200)).body.data.map(
          (s: { id: number }) => s.id,
        ),
      ).toEqual([netflix]);
    });

    it('400 for a bad body', async () => {
      const twentyOne = Array.from({ length: 21 }, (_, i) => i + 1);
      for (const body of [
        {},
        { serviceIds: [netflix, netflix] },
        { serviceIds: [`${netflix}`] },
        { serviceIds: [1.5] },
        { serviceIds: [0] },
        { serviceIds: twentyOne },
        { serviceIds: [], userId: bob.id },
      ]) {
        await replace(alice, body).expect(400);
      }
    });

    it("is private: Bob's list is his own, and a body can't reach Alice's", async () => {
      await replace(alice, { serviceIds: [netflix, youtube] }).expect(200);
      await replace(bob, { serviceIds: [apple] }).expect(200);

      expect(
        (await get(bob).expect(200)).body.data.map(
          (s: { name: string }) => s.name,
        ),
      ).toEqual(['Apple TV']);
      expect(
        (await get(alice).expect(200)).body.data.map(
          (s: { name: string }) => s.name,
        ),
      ).toEqual(['Netflix', 'YouTube']);

      // No other route exposes it.
      await request(ctx.http)
        .get(`/me/services/${alice.id}`)
        .set(bearer(bob.token))
        .expect(404);
      await request(ctx.http)
        .get(`/auth/me`)
        .set(bearer(bob.token))
        .expect(200)
        .expect((res) => {
          expect(res.body).not.toHaveProperty('myServices');
        });
    });

    it('deleting a Streaming Service removes it from My Services', async () => {
      const temp = (
        await request(ctx.http)
          .post('/streaming-services')
          .set(asAdmin())
          .send({ name: 'Temp TV' })
          .expect(201)
      ).body.id as number;
      await replace(bob, { serviceIds: [temp, apple] }).expect(200);

      await request(ctx.http)
        .delete(`/streaming-services/${temp}`)
        .set(asAdmin())
        .expect(204);

      expect(
        (await get(bob).expect(200)).body.data.map((s: { id: number }) => s.id),
      ).toEqual([apple]);
    });

    it('deleting a Member removes their My Services', async () => {
      const temp = await signUpMember(ctx.http);
      await replace(temp, { serviceIds: [netflix] }).expect(200);
      await ctx.prisma.user.delete({ where: { id: temp.id } });
      expect(
        await ctx.prisma.myService.count({ where: { userId: temp.id } }),
      ).toBe(0);
    });
  });
});
