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

describe('refresh tokens: reuse detection, grace window and Sign out (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const refresh = (refreshToken: unknown) =>
    request(ctx.http).post('/auth/refresh').send({ refreshToken });
  const logout = (refreshToken: unknown) =>
    request(ctx.http).post('/auth/logout').send({ refreshToken });

  const familyOf = async (token: string) =>
    (
      await ctx.prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: sha256(token) },
      })
    ).familyId;
  const revokedCount = (familyId: string) =>
    ctx.prisma.refreshToken.count({
      where: { familyId, revokedAt: { not: null } },
    });
  // Move rotatedAt back instead of sleeping past the 10 s grace window.
  const rotatedSecondsAgo = (token: string, seconds: number) =>
    ctx.prisma.refreshToken.update({
      where: { tokenHash: sha256(token) },
      data: { rotatedAt: new Date(Date.now() - seconds * 1000) },
    });

  it('[criterion 4] a rotated token used again within 10 s → 200 and a new pair; nothing is revoked', async () => {
    const member = await signUpMember(ctx.http);
    const family = await familyOf(member.refreshToken);

    const first = await refresh(member.refreshToken).expect(200);
    await rotatedSecondsAgo(member.refreshToken, 9);
    const second = await refresh(member.refreshToken).expect(200);

    expect(second.body.refreshToken).not.toBe(first.body.refreshToken);
    expect(await familyOf(second.body.refreshToken)).toBe(family);
    expect(await revokedCount(family)).toBe(0);

    // Both siblings stay valid until they are used.
    await refresh(first.body.refreshToken).expect(200);
    await refresh(second.body.refreshToken).expect(200);
  });

  it('[criterion 5] a rotated token used again after 10 s → 401, and the newest token in that family also gets 401', async () => {
    const member = await signUpMember(ctx.http);
    const family = await familyOf(member.refreshToken);
    const newest = await refresh(member.refreshToken).expect(200);
    await rotatedSecondsAgo(member.refreshToken, 11);

    const stolen = await refresh(member.refreshToken).expect(401);
    expect(stolen.body).toEqual(INVALID);

    const res = await refresh(newest.body.refreshToken).expect(401);
    expect(res.body).toEqual(INVALID);
    const rows = await ctx.prisma.refreshToken.findMany({
      where: { familyId: family },
    });
    expect(rows.every((r) => r.revokedAt !== null)).toBe(true);
  });

  it('[criterion 5] theft in one family leaves the Member’s other devices signed in', async () => {
    const member = await signUpMember(ctx.http);
    const otherDevice = await request(ctx.http)
      .post('/auth/login')
      .send({ email: member.email, password: member.password })
      .expect(200);

    await refresh(member.refreshToken).expect(200);
    await rotatedSecondsAgo(member.refreshToken, 60);
    await refresh(member.refreshToken).expect(401);

    await refresh(otherDevice.body.refreshToken).expect(200);
  });

  it('[criterion 6] two refreshes with the same token at the same moment → both 200', async () => {
    // Repeat a few times: the race only happens when both requests read the
    // row before either rotates it.
    for (let i = 0; i < 5; i += 1) {
      const member = await signUpMember(ctx.http);
      const family = await familyOf(member.refreshToken);

      const [a, b] = await Promise.all([
        refresh(member.refreshToken),
        refresh(member.refreshToken),
      ]);

      expect([a.status, b.status]).toEqual([200, 200]);
      expect(a.body.refreshToken).not.toBe(b.body.refreshToken);
      expect(await revokedCount(family)).toBe(0);
      await request(ctx.http)
        .get('/auth/me')
        .set(bearer(a.body.accessToken))
        .expect(200);
      await request(ctx.http)
        .get('/auth/me')
        .set(bearer(b.body.accessToken))
        .expect(200);
    }
  });

  it('[criterion 7] logout → 204; the family’s refresh token then gets 401; another family still refreshes', async () => {
    const member = await signUpMember(ctx.http);
    const otherDevice = await request(ctx.http)
      .post('/auth/login')
      .send({ email: member.email, password: member.password })
      .expect(200);
    const rotated = await refresh(member.refreshToken).expect(200);

    // No Authorization header needed: the access token may have expired.
    const res = await logout(rotated.body.refreshToken).expect(204);
    expect(res.text).toBe('');

    const afterLogout = await refresh(rotated.body.refreshToken).expect(401);
    expect(afterLogout.body).toEqual(INVALID);
    // Even within the grace window, the older token of that family is dead too.
    await refresh(member.refreshToken).expect(401);

    await refresh(otherDevice.body.refreshToken).expect(200);
  });

  it('[criterion 7] logging out twice (double click) → 204 both times', async () => {
    const member = await signUpMember(ctx.http);

    await logout(member.refreshToken).expect(204);
    await logout(member.refreshToken).expect(204);
  });

  it('[criterion 8] logout with a made-up token → 204', async () => {
    const res = await logout('made-up-token').expect(204);
    expect(res.text).toBe('');
  });

  it.each([
    ['missing refreshToken', {}],
    ['refreshToken over 200 chars', { refreshToken: 'a'.repeat(201) }],
    ['unknown extra key', { refreshToken: 'abc', all: true }],
  ])('logout 400: %s', async (_case, body) => {
    await request(ctx.http).post('/auth/logout').send(body).expect(400);
  });
});
