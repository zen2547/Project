import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import type z from 'zod';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signInAdmin, signUpMember } from './helpers/auth.js';
import { seedCatalogue } from '../prisma/seed/catalogue.js';
import {
  profileResponse,
  publicUserResponse,
  tokenPairResponse,
} from '../src/identity/auth.responses.js';
import {
  creditResponse,
  genreResponse,
  keywordResponse,
  movieCreditsResponse,
  movieListResponse,
  moviePageResponse,
  personDetailsResponse,
  personListResponse,
  personPageResponse,
  photoResponse,
  streamingLinkResponse,
  streamingServiceResponse,
  trailerResponse,
} from '../src/catalogue/catalogue.responses.js';
import {
  myMovieStateResponse,
  myServicesResponse,
  watchedResponse,
  watchlistResponse,
} from '../src/library/library.responses.js';
import {
  movieReviewsResponse,
  myReviewResponse,
  myReviewsResponse,
} from '../src/reviews/reviews.responses.js';

type Access = 'Public' | 'Member' | 'Admin';
type Operation = {
  responses: Record<string, { content?: unknown }>;
  security?: unknown[];
  'x-access'?: Access;
  description?: string;
};
type Document = {
  paths: Record<string, Record<string, Operation>>;
  components: { securitySchemes?: Record<string, unknown> };
};

// docs/ARCHITECTURE.md §7 endpoint index + /auth/refresh and /auth/logout
// (SPEC-refresh-tokens.md). G = Public, M = Member, A = Admin.
const ROUTES: [string, string, Access][] = [
  ['post', '/auth/register', 'Public'],
  ['post', '/auth/login', 'Public'],
  ['post', '/auth/refresh', 'Public'],
  ['post', '/auth/logout', 'Public'],
  ['get', '/auth/me', 'Member'],
  ['get', '/movies', 'Public'],
  ['get', '/movies/{id}', 'Public'],
  ['post', '/movies', 'Admin'],
  ['patch', '/movies/{id}', 'Admin'],
  ['delete', '/movies/{id}', 'Admin'],
  ['get', '/movies/{movieId}/credits', 'Public'],
  ['post', '/movies/{movieId}/credits', 'Admin'],
  ['patch', '/movies/{movieId}/credits/{creditId}', 'Admin'],
  ['delete', '/movies/{movieId}/credits/{creditId}', 'Admin'],
  ['post', '/movies/{movieId}/trailers', 'Admin'],
  ['delete', '/movies/{movieId}/trailers/{trailerId}', 'Admin'],
  ['post', '/movies/{movieId}/photos', 'Admin'],
  ['delete', '/movies/{movieId}/photos/{photoId}', 'Admin'],
  ['put', '/movies/{movieId}/streaming-links/{serviceId}', 'Admin'],
  ['delete', '/movies/{movieId}/streaming-links/{serviceId}', 'Admin'],
  ['get', '/people', 'Public'],
  ['get', '/people/{id}', 'Public'],
  ['post', '/people', 'Admin'],
  ['patch', '/people/{id}', 'Admin'],
  ['delete', '/people/{id}', 'Admin'],
  ...(['genres', 'keywords', 'streaming-services'] as const).flatMap(
    (t): [string, string, Access][] => [
      ['get', `/${t}`, 'Public'],
      ['post', `/${t}`, 'Admin'],
      ['patch', `/${t}/{id}`, 'Admin'],
      ['delete', `/${t}/{id}`, 'Admin'],
    ],
  ),
  ['get', '/movies/{movieId}/reviews', 'Public'],
  ['put', '/movies/{movieId}/review', 'Member'],
  ['delete', '/movies/{movieId}/review', 'Member'],
  ['get', '/me/reviews', 'Member'],
  ['get', '/me/watchlist', 'Member'],
  ['put', '/me/watchlist/{movieId}', 'Member'],
  ['delete', '/me/watchlist/{movieId}', 'Member'],
  ['get', '/me/watched', 'Member'],
  ['put', '/me/watched/{movieId}', 'Member'],
  ['delete', '/me/watched/{movieId}', 'Member'],
  ['get', '/me/movies/{movieId}', 'Member'],
  ['get', '/me/services', 'Member'],
  ['put', '/me/services', 'Member'],
  ['get', '/tmdb/search', 'Member'],
  ['post', '/tmdb/movies/{tmdbId}', 'Member'],
];

const operationsOf = (doc: Document) =>
  Object.entries(doc.paths).flatMap(([path, item]) =>
    Object.entries(item).map(([method, op]) => ({ method, path, op })),
  );

// SPEC-swagger.md → Success Criteria.
describe('OpenAPI document (e2e)', () => {
  let ctx: TestContext;
  let doc: Document;

  beforeAll(async () => {
    ctx = await createTestApp();
    doc = (await request(ctx.http).get('/docs-json').expect(200)).body;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it('GET /docs serves the Swagger UI', async () => {
    const res = await request(ctx.http).get('/docs').expect(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('lists exactly the routes of the endpoint index, with the right methods', () => {
    const listed = operationsOf(doc)
      .map(({ method, path }) => `${method.toUpperCase()} ${path}`)
      .sort();
    const expected = ROUTES.map(([m, p]) => `${m.toUpperCase()} ${p}`).sort();
    expect(listed).toEqual(expected);
    expect(listed).toHaveLength(52);
  });

  it.each(ROUTES)('%s %s is labelled %s', (method, path, access) => {
    const op = doc.paths[path]?.[method];
    expect(op?.['x-access']).toBe(access);
    expect(op?.description).toContain(`**Access:** ${access}`);
    if (access === 'Public') {
      expect(op?.security).toEqual([]);
      expect(op?.responses).not.toHaveProperty('403');
    } else {
      expect(op?.security).toEqual([{ bearer: [] }]);
      expect(op?.responses['401']).toBeDefined();
    }
    if (access === 'Admin') expect(op?.responses['403']).toBeDefined();
  });

  it('every route documents a 2xx response, with a body schema unless it is 204', () => {
    for (const { method, path, op } of operationsOf(doc)) {
      const where = `${method.toUpperCase()} ${path}`;
      const success = Object.keys(op.responses).filter((s) =>
        s.startsWith('2'),
      );
      expect(success, where).toHaveLength(1);
      const [status] = success as [string];
      if (status === '204') {
        expect(op.responses[status]?.content, where).toBeUndefined();
      } else {
        expect(op.responses[status]?.content, where).toHaveProperty([
          'application/json',
          'schema',
        ]);
      }
    }
  });

  it('every error response uses the shared { message } shape', () => {
    for (const { method, path, op } of operationsOf(doc)) {
      for (const [status, response] of Object.entries(op.responses)) {
        if (!/^[45]/.test(status)) continue;
        expect(response.content, `${method} ${path} ${status}`).toEqual({
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        });
      }
    }
  });

  it('has a Bearer security scheme for the Authorize button', () => {
    expect(doc.components.securitySchemes?.['bearer']).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
  });

  it('the committed openapi.json is up to date (run `pnpm openapi:export`)', () => {
    const committed = JSON.parse(
      readFileSync(resolve(import.meta.dirname, '../openapi.json'), 'utf8'),
    ) as unknown;
    expect(committed).toEqual(doc);
  });
});

// The documented schemas describe what the API really sends: parsing a real
// body must give back the same body (z.object drops unknown keys, so an
// undocumented field would make the two differ).
describe('OpenAPI response schemas match real responses (e2e)', () => {
  let ctx: TestContext;
  let admin: string;
  let member: string;
  let movieId: number;
  let personId: number;

  const matches = (schema: z.ZodType, body: unknown) =>
    expect(schema.parse(body)).toEqual(body);

  beforeAll(async () => {
    ctx = await createTestApp();
    await seedCatalogue(ctx.prisma);
    admin = (await signInAdmin(ctx.http, ctx.prisma)).token;
    member = (await signUpMember(ctx.http)).token;
    movieId = (
      await ctx.prisma.movie.findFirstOrThrow({ where: { tmdbId: 27205 } })
    ).id;
    personId = (await ctx.prisma.person.findFirstOrThrow()).id;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const get = (path: string, token = member) =>
    request(ctx.http).get(path).set(bearer(token)).expect(200);
  const send = (
    method: 'post' | 'put' | 'patch',
    path: string,
    body: object,
    token = admin,
  ) => request(ctx.http)[method](path).set(bearer(token)).send(body);

  it('auth', async () => {
    const email = 'docs@example.com';
    const registered = await request(ctx.http)
      .post('/auth/register')
      .send({ email, password: 'secret123', displayName: 'Docs' })
      .expect(201);
    matches(publicUserResponse, registered.body);

    const login = await request(ctx.http)
      .post('/auth/login')
      .send({ email, password: 'secret123' })
      .expect(200);
    matches(tokenPairResponse, login.body);

    const refreshed = await request(ctx.http)
      .post('/auth/refresh')
      .send({ refreshToken: login.body.refreshToken })
      .expect(200);
    matches(tokenPairResponse, refreshed.body);

    matches(
      profileResponse,
      (await get('/auth/me', login.body.accessToken)).body,
    );
  });

  it('catalogue reads', async () => {
    matches(movieListResponse, (await get('/movies?limit=50')).body);
    matches(moviePageResponse, (await get(`/movies/${movieId}`)).body);
    matches(
      movieCreditsResponse,
      (await get(`/movies/${movieId}/credits`)).body,
    );
    matches(personListResponse, (await get('/people?q=a')).body);
    matches(personPageResponse, (await get(`/people/${personId}`)).body);
    for (const body of (await get('/genres')).body)
      matches(genreResponse, body);
    for (const body of (await get('/keywords')).body)
      matches(keywordResponse, body);
    for (const body of (await get('/streaming-services')).body)
      matches(streamingServiceResponse, body);
  });

  it('catalogue writes', async () => {
    const movie = await send('post', '/movies', {
      title: 'Docs Movie',
      releaseYear: 2024,
      posterUrl: 'https://example.com/p.jpg',
    }).expect(201);
    matches(moviePageResponse, movie.body);
    matches(
      moviePageResponse,
      (
        await send('patch', `/movies/${movie.body.id}`, {
          runtimeMinutes: 90,
        }).expect(200)
      ).body,
    );

    const person = await send('post', '/people', {
      name: 'Docs Person',
      birthDate: '1980-01-02',
    }).expect(201);
    matches(personDetailsResponse, person.body);

    matches(
      creditResponse,
      (
        await send('post', `/movies/${movie.body.id}/credits`, {
          personId: person.body.id,
          role: 'CAST',
          character: 'Lead',
        }).expect(201)
      ).body,
    );
    matches(
      trailerResponse,
      (
        await send('post', `/movies/${movie.body.id}/trailers`, {
          title: 'Trailer',
          youtubeUrl: 'https://www.youtube.com/watch?v=abc',
        }).expect(201)
      ).body,
    );
    matches(
      photoResponse,
      (
        await send('post', `/movies/${movie.body.id}/photos`, {
          url: 'https://example.com/still.jpg',
        }).expect(201)
      ).body,
    );
    const service = await send('post', '/streaming-services', {
      name: 'Docs Stream',
    }).expect(201);
    matches(streamingServiceResponse, service.body);
    matches(
      streamingLinkResponse,
      (
        await send(
          'put',
          `/movies/${movie.body.id}/streaming-links/${service.body.id}`,
          { url: 'https://example.com/watch', access: 'RENT' },
        ).expect(200)
      ).body,
    );
    matches(
      genreResponse,
      (await send('post', '/genres', { name: 'Docs Genre' }).expect(201)).body,
    );
  });

  it('reviews and library', async () => {
    const review = await send(
      'put',
      `/movies/${movieId}/review`,
      { score: 9, comment: 'Great.' },
      member,
    ).expect(200);
    matches(myReviewResponse, review.body);
    await request(ctx.http)
      .put(`/me/watchlist/${movieId}`)
      .set(bearer(member))
      .expect(204);

    matches(
      movieReviewsResponse,
      (await get(`/movies/${movieId}/reviews`)).body,
    );
    matches(myReviewsResponse, (await get('/me/reviews')).body);
    matches(watchlistResponse, (await get('/me/watchlist')).body);
    matches(watchedResponse, (await get('/me/watched')).body);
    matches(myMovieStateResponse, (await get(`/me/movies/${movieId}`)).body);
    matches(myServicesResponse, (await get('/me/services')).body);
    const services = (await get('/streaming-services')).body as {
      id: number;
    }[];
    matches(
      myServicesResponse,
      (
        await send(
          'put',
          '/me/services',
          { serviceIds: services.map((s) => s.id) },
          member,
        ).expect(200)
      ).body,
    );
  });
});
