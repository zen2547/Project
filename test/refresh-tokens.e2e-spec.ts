import { createHash } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { closeTestApp, createTestApp, TestContext } from './helpers/app.js';
import { bearer, signInAdmin, signUpMember } from './helpers/auth.js';
import type { JwtPayload } from '../src/identity/auth-user.js';

// SPEC-refresh-tokens.md → Success Criteria. Each test names the criterion it proves.

const INVALID = { message: 'Invalid refresh token' };
const sha256 = (token: string) =>
  createHash('sha256').update(token).digest('hex');

describe('refresh tokens: issue and rotate (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const refresh = (refreshToken: unknown) =>
    request(ctx.http).post('/auth/refresh').send({ refreshToken });

  const rowFor = (token: string) =>
    ctx.prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: sha256(token) },
    });

  it('[criterion 1] login returns accessToken, refreshToken and expiresIn: 900; the DB holds only the hash', async () => {
    const member = await signUpMember(ctx.http, {
      email: 'issue@example.com',
      password: 'secret123',
    });
    const res = await request(ctx.http)
      .post('/auth/login')
      .send({ email: 'issue@example.com', password: 'secret123' })
      .expect(200);

    expect(res.body).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      expiresIn: 900,
    });

    // The access token really lives expiresIn seconds.
    const payload = ctx.app
      .get(JwtService)
      .decode<JwtPayload & { iat: number; exp: number }>(res.body.accessToken);
    expect(payload.exp - payload.iat).toBe(900);

    const rows = await ctx.prisma.refreshToken.findMany({
      where: { userId: member.id },
    });
    expect(rows).toHaveLength(2); // signUpMember's login + this one
    const dump = JSON.stringify(rows);
    expect(dump).not.toContain(res.body.refreshToken);
    expect(dump).not.toContain(member.refreshToken);
    expect(rows.map((r) => r.tokenHash)).toContain(
      sha256(res.body.refreshToken),
    );
    // Two Sign ins → two families.
    expect(new Set(rows.map((r) => r.familyId)).size).toBe(2);
  });

  it('[criterion 2] a valid token → 200, a new pair in the same family, and the new access token works on /auth/me', async () => {
    const member = await signUpMember(ctx.http);

    const res = await refresh(member.refreshToken).expect(200);

    expect(res.body).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      expiresIn: 900,
    });
    expect(res.body.refreshToken).not.toBe(member.refreshToken);

    const me = await request(ctx.http)
      .get('/auth/me')
      .set(bearer(res.body.accessToken))
      .expect(200);
    expect(me.body.id).toBe(member.id);

    const oldRow = await rowFor(member.refreshToken);
    const newRow = await rowFor(res.body.refreshToken);
    expect(oldRow.rotatedAt).not.toBeNull();
    expect(newRow.rotatedAt).toBeNull();
    expect(newRow.familyId).toBe(oldRow.familyId);
    // The new token gets a fresh 30 days: the session slides while it's used.
    expect(newRow.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + 29 * 24 * 60 * 60 * 1000,
    );
  });

  it('the new refresh token can itself be refreshed (login → refresh → refresh)', async () => {
    const member = await signUpMember(ctx.http);

    const first = await refresh(member.refreshToken).expect(200);
    const second = await refresh(first.body.refreshToken).expect(200);

    await request(ctx.http)
      .get('/auth/me')
      .set(bearer(second.body.accessToken))
      .expect(200);
  });

  describe('[criterion 3] unknown, expired or revoked token → 401 with the same message', () => {
    it('unknown token', async () => {
      const res = await refresh('made-up-token').expect(401);
      expect(res.body).toEqual(INVALID);
    });

    it('expired token', async () => {
      const member = await signUpMember(ctx.http);
      await ctx.prisma.refreshToken.update({
        where: { tokenHash: sha256(member.refreshToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const res = await refresh(member.refreshToken).expect(401);
      expect(res.body).toEqual(INVALID);
    });

    it('revoked token', async () => {
      const member = await signUpMember(ctx.http);
      await ctx.prisma.refreshToken.update({
        where: { tokenHash: sha256(member.refreshToken) },
        data: { revokedAt: new Date() },
      });

      const res = await refresh(member.refreshToken).expect(401);
      expect(res.body).toEqual(INVALID);
    });
  });

  it('a rotated token used again after the grace window → 401 with the same message', async () => {
    const member = await signUpMember(ctx.http);
    await refresh(member.refreshToken).expect(200);
    // Move rotatedAt back instead of sleeping.
    await ctx.prisma.refreshToken.update({
      where: { tokenHash: sha256(member.refreshToken) },
      data: { rotatedAt: new Date(Date.now() - 11_000) },
    });

    const res = await refresh(member.refreshToken).expect(401);
    expect(res.body).toEqual(INVALID);
  });

  it('[criterion 9] a role changed in the database shows up in the access token after a refresh', async () => {
    const admin = await signInAdmin(ctx.http, ctx.prisma);
    const decodeRole = (token: string) =>
      ctx.app.get(JwtService).decode<JwtPayload>(token).role;
    expect(decodeRole(admin.token)).toBe('ADMIN');

    await ctx.prisma.user.update({
      where: { id: admin.id },
      data: { role: 'MEMBER' },
    });
    const demoted = await refresh(admin.refreshToken).expect(200);
    expect(decodeRole(demoted.body.accessToken)).toBe('MEMBER');
    await request(ctx.http)
      .post('/genres')
      .set(bearer(demoted.body.accessToken))
      .send({ name: 'Noir' })
      .expect(403);

    await ctx.prisma.user.update({
      where: { id: admin.id },
      data: { role: 'ADMIN' },
    });
    const promoted = await refresh(demoted.body.refreshToken).expect(200);
    expect(decodeRole(promoted.body.accessToken)).toBe('ADMIN');
    await request(ctx.http)
      .post('/genres')
      .set(bearer(promoted.body.accessToken))
      .send({ name: 'Noir' })
      .expect(201);
  });

  it('[criterion 10] deleting a User deletes their refresh tokens (cascade)', async () => {
    const member = await signUpMember(ctx.http);
    await refresh(member.refreshToken).expect(200);
    expect(
      await ctx.prisma.refreshToken.count({ where: { userId: member.id } }),
    ).toBe(2);

    await ctx.prisma.user.delete({ where: { id: member.id } });

    expect(
      await ctx.prisma.refreshToken.count({ where: { userId: member.id } }),
    ).toBe(0);
    const res = await refresh(member.refreshToken).expect(401);
    expect(res.body).toEqual(INVALID);
  });

  it.each([
    ['missing refreshToken', {}],
    ['empty refreshToken', { refreshToken: '' }],
    ['refreshToken over 200 chars', { refreshToken: 'a'.repeat(201) }],
    ['refreshToken not a string', { refreshToken: 123 }],
    ['unknown extra key', { refreshToken: 'abc', userId: 1 }],
  ])('400: %s', async (_case, body) => {
    const res = await request(ctx.http)
      .post('/auth/refresh')
      .send(body)
      .expect(400);
    expect(res.body).toHaveProperty('message');
  });

  it('error bodies never echo the refresh token', async () => {
    const secret = 'x'.repeat(201);
    const tooLong = await request(ctx.http)
      .post('/auth/refresh')
      .send({ refreshToken: secret })
      .expect(400);
    expect(JSON.stringify(tooLong.body)).not.toContain(secret);

    const unknown = await refresh('my-secret-token-value').expect(401);
    expect(JSON.stringify(unknown.body)).not.toContain('my-secret-token-value');
  });
});
