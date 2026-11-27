import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import {
  bearer,
  signInAdmin,
  signUpMember,
  SignedInMember,
} from './helpers/auth.js';

// SPEC-web-i18n.md → API delta: Thai title, synopsis and Genre name.
describe('Thai text (e2e)', () => {
  let ctx: TestContext;
  let admin: SignedInMember;
  let alice: SignedInMember;

  const asAdmin = () => bearer(admin.token);

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = await signInAdmin(ctx.http, ctx.prisma);
    alice = await signUpMember(ctx.http);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  describe('Genre nameTh', () => {
    it('create and rename accept it; null clears; left out keeps it', async () => {
      const created = await request(ctx.http)
        .post('/genres')
        .set(asAdmin())
        .send({ name: 'Drama', nameTh: 'ดราม่า' })
        .expect(201);
      expect(created.body).toEqual({
        id: expect.any(Number),
        name: 'Drama',
        nameTh: 'ดราม่า',
      });

      const renamed = await request(ctx.http)
        .patch(`/genres/${created.body.id}`)
        .set(asAdmin())
        .send({ name: 'Drama!' })
        .expect(200);
      expect(renamed.body).toMatchObject({ name: 'Drama!', nameTh: 'ดราม่า' });

      const cleared = await request(ctx.http)
        .patch(`/genres/${created.body.id}`)
        .set(asAdmin())
        .send({ name: 'Drama!', nameTh: null })
        .expect(200);
      expect(cleared.body.nameTh).toBeNull();
    });

    it('GET /genres has nameTh on every Genre', async () => {
      await request(ctx.http)
        .post('/genres')
        .set(asAdmin())
        .send({ name: 'Comedy' })
        .expect(201);
      const res = await request(ctx.http).get('/genres').expect(200);
      expect(res.body.length).toBeGreaterThan(1);
      for (const genre of res.body) expect(genre).toHaveProperty('nameTh');
    });

    it('400: blank or too long nameTh', async () => {
      await request(ctx.http)
        .post('/genres')
        .set(asAdmin())
        .send({ name: 'X', nameTh: '   ' })
        .expect(400);
      await request(ctx.http)
        .post('/genres')
        .set(asAdmin())
        .send({ name: 'X', nameTh: 'ก'.repeat(51) })
        .expect(400);
    });
  });

  describe('Movie titleTh and synopsisTh', () => {
    let genreId: number;
    let movieId: number;
    let personId: number;

    beforeAll(async () => {
      genreId = (
        await request(ctx.http)
          .post('/genres')
          .set(asAdmin())
          .send({ name: 'Thriller', nameTh: 'ระทึกขวัญ' })
          .expect(201)
      ).body.id;
      const created = await request(ctx.http)
        .post('/movies')
        .set(asAdmin())
        .send({
          title: 'Parasite',
          titleTh: 'ชนชั้นปรสิต',
          synopsis: 'A poor family.',
          synopsisTh: 'ครอบครัวยากจน',
          releaseYear: 2019,
          genreIds: [genreId],
        })
        .expect(201);
      movieId = created.body.id;

      personId = (
        await request(ctx.http)
          .post('/people')
          .set(asAdmin())
          .send({ name: 'Bong Joon Ho' })
          .expect(201)
      ).body.id;
      await request(ctx.http)
        .post(`/movies/${movieId}/credits`)
        .set(asAdmin())
        .send({ personId, role: 'DIRECTOR' })
        .expect(201);

      // A Movie with no Thai text at all.
      await ctx.prisma.movie.create({
        data: { title: 'Inception', releaseYear: 2010 },
      });
    });

    it('create returns them; the page has titleTh, synopsisTh and Genre nameTh', async () => {
      const page = (
        await request(ctx.http).get(`/movies/${movieId}`).expect(200)
      ).body;
      expect(page).toMatchObject({
        title: 'Parasite',
        titleTh: 'ชนชั้นปรสิต',
        synopsis: 'A poor family.',
        synopsisTh: 'ครอบครัวยากจน',
        genres: [{ id: genreId, name: 'Thriller', nameTh: 'ระทึกขวัญ' }],
      });
    });

    it('a Movie without Thai text has nulls, not missing keys', async () => {
      const row = await ctx.prisma.movie.findFirstOrThrow({
        where: { title: 'Inception' },
      });
      const page = (
        await request(ctx.http).get(`/movies/${row.id}`).expect(200)
      ).body;
      expect(page.titleTh).toBeNull();
      expect(page.synopsisTh).toBeNull();
    });

    it('PATCH changes them; null clears; others stay', async () => {
      const patch = (body: object) =>
        request(ctx.http)
          .patch(`/movies/${movieId}`)
          .set(asAdmin())
          .send(body)
          .expect(200);

      const changed = await patch({ titleTh: 'ปรสิต' });
      expect(changed.body).toMatchObject({
        titleTh: 'ปรสิต',
        synopsisTh: 'ครอบครัวยากจน',
      });
      const cleared = await patch({ synopsisTh: null });
      expect(cleared.body).toMatchObject({
        titleTh: 'ปรสิต',
        synopsisTh: null,
      });
      await patch({ titleTh: 'ชนชั้นปรสิต', synopsisTh: 'ครอบครัวยากจน' });
    });

    it('400: blank titleTh, too long synopsisTh', async () => {
      await request(ctx.http)
        .post('/movies')
        .set(asAdmin())
        .send({ title: 'X', releaseYear: 2000, titleTh: ' ' })
        .expect(400);
      await request(ctx.http)
        .patch(`/movies/${movieId}`)
        .set(asAdmin())
        .send({ synopsisTh: 'ก'.repeat(2001) })
        .expect(400);
    });

    it('GET /movies rows carry titleTh', async () => {
      const res = await request(ctx.http).get('/movies').expect(200);
      const byTitle = Object.fromEntries(
        res.body.data.map((m: { title: string }) => [m.title, m]),
      );
      expect(byTitle['Parasite'].titleTh).toBe('ชนชั้นปรสิต');
      expect(byTitle['Inception'].titleTh).toBeNull();
    });

    describe('?q= matches the Thai title too', () => {
      const titles = async (q: string) =>
        (
          await request(ctx.http)
            .get(`/movies?q=${encodeURIComponent(q)}`)
            .expect(200)
        ).body.data.map((m: { title: string }) => m.title);

      it('finds by Thai text, by part of it, and still by English', async () => {
        expect(await titles('ชนชั้น')).toEqual(['Parasite']);
        expect(await titles('ปรสิต')).toEqual(['Parasite']);
        expect(await titles('parasite')).toEqual(['Parasite']);
        expect(await titles('ไม่มีเรื่องนี้')).toEqual([]);
      });

      it('either title can match, so a Movie is listed once', async () => {
        await ctx.prisma.movie.create({
          data: {
            title: 'Dream Heist',
            titleTh: 'Dream ขโมยฝัน',
            releaseYear: 2011,
          },
        });
        expect(await titles('DREAM')).toEqual(['Dream Heist']);
      });
    });

    it('Watchlist, Watched, My Reviews and a Person page carry titleTh', async () => {
      const auth = bearer(alice.token);
      await request(ctx.http)
        .put(`/me/watchlist/${movieId}`)
        .set(auth)
        .expect(204);
      await request(ctx.http)
        .put(`/me/watched/${movieId}`)
        .set(auth)
        .expect(204);
      await request(ctx.http)
        .put(`/movies/${movieId}/review`)
        .set(auth)
        .send({ score: 9 })
        .expect(200);

      const read = async (path: string) =>
        (await request(ctx.http).get(path).set(auth).expect(200)).body;

      expect((await read('/me/watchlist')).data[0].movie.titleTh).toBe(
        'ชนชั้นปรสิต',
      );
      expect((await read('/me/watched')).data[0].movie.titleTh).toBe(
        'ชนชั้นปรสิต',
      );
      expect((await read('/me/reviews')).data[0].movie.titleTh).toBe(
        'ชนชั้นปรสิต',
      );
      expect(
        (await read(`/people/${personId}`)).filmography[0].movie.titleTh,
      ).toBe('ชนชั้นปรสิต');
    });
  });
});
