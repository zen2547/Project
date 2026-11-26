import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import type { UserRepository } from './user.repository.js';
import type {
  RefreshTokenRecord,
  RefreshTokenRepository,
} from './refresh-token.repository.js';
import { hashRefreshToken } from './refresh-token.js';
import type { PasswordHasher } from './password-hasher.service.js';
import type { User } from '../prisma/generated/prisma/client.js';
import type { Env } from '../config/env.schema.js';

const NOW = new Date('2026-11-26T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const env: Pick<
  Env,
  'JWT_EXPIRES_IN' | 'REFRESH_TOKEN_TTL_DAYS' | 'REFRESH_REUSE_GRACE_SECONDS'
> = {
  JWT_EXPIRES_IN: 900,
  REFRESH_TOKEN_TTL_DAYS: 30,
  REFRESH_REUSE_GRACE_SECONDS: 10,
};

const familyId = '6f1c2a8e-3d4b-4c5a-9e7f-0a1b2c3d4e5f';
const unrotatedToken: RefreshTokenRecord = {
  id: 7,
  userId: 1,
  familyId,
  expiresAt: new Date(NOW.getTime() + 30 * DAY_MS),
  rotatedAt: null,
  revokedAt: null,
};

const savedUser: User = {
  id: 1,
  email: 'palm@example.com',
  passwordHash: 'hashed:secret123',
  displayName: 'Palm',
  role: 'MEMBER',
  createdAt: new Date('2026-11-26T00:00:00Z'),
};

describe('AuthService', () => {
  let users: {
    create: ReturnType<typeof vi.fn>;
    findByEmail: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
  };
  let hasher: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
  };
  let jwt: { signAsync: ReturnType<typeof vi.fn> };
  let refreshTokens: {
    create: ReturnType<typeof vi.fn>;
    findByHash: ReturnType<typeof vi.fn>;
    markRotated: ReturnType<typeof vi.fn>;
    revokeFamily: ReturnType<typeof vi.fn>;
  };
  let service: AuthService;

  beforeEach(() => {
    // Mocked clock: every "now" in the service is NOW unless a test moves it.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);

    users = { create: vi.fn(), findByEmail: vi.fn(), findById: vi.fn() };
    hasher = {
      hash: vi.fn(async (plain: string) => `hashed:${plain}`),
      verify: vi.fn(
        async (plain: string, hash: string) => hash === `hashed:${plain}`,
      ),
    };
    jwt = { signAsync: vi.fn(async () => 'signed.jwt.token') };
    refreshTokens = {
      create: vi.fn(async () => undefined),
      findByHash: vi.fn(),
      markRotated: vi.fn(async () => true),
      revokeFamily: vi.fn(async () => undefined),
    };
    const config = {
      get: vi.fn((key: keyof typeof env) => env[key]),
    };
    service = new AuthService(
      users as unknown as UserRepository,
      hasher as unknown as PasswordHasher,
      jwt as unknown as JwtService,
      refreshTokens as unknown as RefreshTokenRepository,
      config as unknown as ConfigService<Env, true>,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('register', () => {
    const dto = {
      email: 'palm@example.com',
      password: 'secret123',
      displayName: 'Palm',
    };

    it('stores the hash, never the plain password', async () => {
      users.create.mockResolvedValue(savedUser);

      await service.register(dto);

      expect(hasher.hash).toHaveBeenCalledWith('secret123');
      expect(users.create).toHaveBeenCalledWith({
        email: 'palm@example.com',
        passwordHash: 'hashed:secret123',
        displayName: 'Palm',
      });
    });

    it('returns the public profile without passwordHash', async () => {
      users.create.mockResolvedValue(savedUser);

      const result = await service.register(dto);

      expect(result).toEqual({
        id: 1,
        email: 'palm@example.com',
        displayName: 'Palm',
        role: 'MEMBER',
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws 409 when the repository reports the email is taken', async () => {
      users.create.mockResolvedValue(null);

      await expect(service.register(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('login', () => {
    it('signs a token carrying the user id (as a string) and role', async () => {
      users.findByEmail.mockResolvedValue(savedUser);

      const result = await service.login({
        email: 'palm@example.com',
        password: 'secret123',
      });

      expect(result).toEqual({
        accessToken: 'signed.jwt.token',
        refreshToken: expect.any(String),
        expiresIn: 900,
      });
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: '1', role: 'MEMBER' });
    });

    it('stores only the SHA-256 hash of a 32-byte base64url refresh token, in a new family', async () => {
      users.findByEmail.mockResolvedValue(savedUser);

      const { refreshToken } = await service.login({
        email: 'palm@example.com',
        password: 'secret123',
      });

      expect(refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(refreshTokens.create).toHaveBeenCalledWith({
        userId: 1,
        familyId: expect.stringMatching(/^[0-9a-f-]{36}$/),
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(NOW.getTime() + 30 * DAY_MS),
      });
      const stored = JSON.stringify(refreshTokens.create.mock.calls);
      expect(stored).not.toContain(refreshToken);
    });

    it('starts a different family on every Sign in', async () => {
      users.findByEmail.mockResolvedValue(savedUser);
      const creds = { email: 'palm@example.com', password: 'secret123' };

      await service.login(creds);
      await service.login(creds);

      const [first, second] = refreshTokens.create.mock.calls.map(
        ([data]) => (data as { familyId: string }).familyId,
      );
      expect(first).not.toBe(second);
    });

    it('gives the same error for an unknown email and a wrong password', async () => {
      users.findByEmail.mockResolvedValueOnce(null);
      const unknownEmail = service
        .login({ email: 'nobody@example.com', password: 'secret123' })
        .catch((e: unknown) => e);

      users.findByEmail.mockResolvedValueOnce(savedUser);
      const wrongPassword = service
        .login({ email: 'palm@example.com', password: 'wrong-pass' })
        .catch((e: unknown) => e);

      const [a, b] = await Promise.all([unknownEmail, wrongPassword]);
      expect(a).toBeInstanceOf(UnauthorizedException);
      expect(b).toBeInstanceOf(UnauthorizedException);
      expect((a as Error).message).toBe((b as Error).message);
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    it('rotates the token and issues a new pair in the same family with a fresh TTL', async () => {
      refreshTokens.findByHash.mockResolvedValue(unrotatedToken);
      users.findById.mockResolvedValue(savedUser);

      const result = await service.refresh('old-token');

      expect(refreshTokens.findByHash).toHaveBeenCalledWith(
        hashRefreshToken('old-token'),
      );
      expect(refreshTokens.markRotated).toHaveBeenCalledWith(7, NOW);
      expect(result).toEqual({
        accessToken: 'signed.jwt.token',
        refreshToken: expect.any(String),
        expiresIn: 900,
      });
      expect(result.refreshToken).not.toBe('old-token');
      expect(refreshTokens.create).toHaveBeenCalledWith({
        userId: 1,
        familyId,
        tokenHash: hashRefreshToken(result.refreshToken),
        expiresAt: new Date(NOW.getTime() + 30 * DAY_MS),
      });
    });

    it('signs the new access token with the CURRENT role from the User row', async () => {
      refreshTokens.findByHash.mockResolvedValue(unrotatedToken);
      users.findById.mockResolvedValue({ ...savedUser, role: 'ADMIN' });

      await service.refresh('old-token');

      expect(users.findById).toHaveBeenCalledWith(1);
      expect(jwt.signAsync).toHaveBeenCalledWith({ sub: '1', role: 'ADMIN' });
    });

    it.each<[string, RefreshTokenRecord | null]>([
      ['unknown', null],
      ['expired', { ...unrotatedToken, expiresAt: NOW }],
      [
        'revoked',
        { ...unrotatedToken, revokedAt: new Date(NOW.getTime() - 1000) },
      ],
    ])('401 with the same message for a %s token', async (_case, record) => {
      refreshTokens.findByHash.mockResolvedValue(record);

      const error = await service
        .refresh('some-token')
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as Error).message).toBe('Invalid refresh token');
      expect((error as Error).message).not.toContain('some-token');
      expect(refreshTokens.markRotated).not.toHaveBeenCalled();
      expect(refreshTokens.create).not.toHaveBeenCalled();
    });

    it('401 when the account was deleted', async () => {
      refreshTokens.findByHash.mockResolvedValue(unrotatedToken);
      users.findById.mockResolvedValue(null);

      await expect(service.refresh('old-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokens.create).not.toHaveBeenCalled();
    });
  });

  describe('refresh: reuse of a rotated token (clock mocked)', () => {
    const rotatedSecondsAgo = (seconds: number): RefreshTokenRecord => ({
      ...unrotatedToken,
      rotatedAt: new Date(NOW.getTime() - seconds * 1000),
    });

    beforeEach(() => {
      users.findById.mockResolvedValue(savedUser);
    });

    it('lost race (conditional update matched 0 rows) → a sibling pair, nothing revoked', async () => {
      refreshTokens.findByHash.mockResolvedValue(unrotatedToken);
      refreshTokens.markRotated.mockResolvedValue(false);

      const result = await service.refresh('old-token');

      expect(result.refreshToken).toEqual(expect.any(String));
      expect(refreshTokens.create).toHaveBeenCalledWith(
        expect.objectContaining({ familyId }),
      );
      expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    });

    it.each([0, 5, 10])(
      'rotated %s s ago (within 10 s) → a sibling pair in the same family, nothing revoked',
      async (seconds) => {
        refreshTokens.findByHash.mockResolvedValue(rotatedSecondsAgo(seconds));

        const result = await service.refresh('old-token');

        expect(result).toEqual({
          accessToken: 'signed.jwt.token',
          refreshToken: expect.any(String),
          expiresIn: 900,
        });
        expect(refreshTokens.create).toHaveBeenCalledWith(
          expect.objectContaining({ familyId, userId: 1 }),
        );
        // Already rotated: no second rotation, no revocation.
        expect(refreshTokens.markRotated).not.toHaveBeenCalled();
        expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
      },
    );

    it.each([10.001, 11, 3600])(
      'rotated %s s ago (after 10 s) → revokes the whole family and 401s with the same message',
      async (seconds) => {
        refreshTokens.findByHash.mockResolvedValue(rotatedSecondsAgo(seconds));

        const error = await service
          .refresh('old-token')
          .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(UnauthorizedException);
        expect((error as Error).message).toBe('Invalid refresh token');
        expect(refreshTokens.revokeFamily).toHaveBeenCalledWith(familyId, NOW);
        expect(refreshTokens.create).not.toHaveBeenCalled();
        expect(jwt.signAsync).not.toHaveBeenCalled();
      },
    );

    it('the window moves with the clock: the same token is fine at +10 s, theft at +11 s', async () => {
      const rotatedAt = new Date(NOW.getTime());
      refreshTokens.findByHash.mockResolvedValue({
        ...unrotatedToken,
        rotatedAt,
      });

      vi.setSystemTime(NOW.getTime() + 10_000);
      await expect(service.refresh('old-token')).resolves.toBeDefined();
      expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();

      vi.setSystemTime(NOW.getTime() + 11_000);
      await expect(service.refresh('old-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokens.revokeFamily).toHaveBeenCalledTimes(1);
    });
  });

  describe('logout', () => {
    it('revokes the family of a known token', async () => {
      refreshTokens.findByHash.mockResolvedValue(unrotatedToken);

      await service.logout('some-token');

      expect(refreshTokens.findByHash).toHaveBeenCalledWith(
        hashRefreshToken('some-token'),
      );
      expect(refreshTokens.revokeFamily).toHaveBeenCalledWith(familyId, NOW);
    });

    it('resolves without revoking anything for an unknown token', async () => {
      refreshTokens.findByHash.mockResolvedValue(null);

      await expect(service.logout('made-up')).resolves.toBeUndefined();
      expect(refreshTokens.revokeFamily).not.toHaveBeenCalled();
    });
  });

  describe('getProfile', () => {
    it('returns the profile with createdAt and without passwordHash', async () => {
      users.findById.mockResolvedValue(savedUser);

      const profile = await service.getProfile(1);

      expect(profile).toEqual({
        id: 1,
        email: 'palm@example.com',
        displayName: 'Palm',
        role: 'MEMBER',
        createdAt: savedUser.createdAt,
      });
    });

    it('throws 401 when the account was deleted after the token was issued', async () => {
      users.findById.mockResolvedValue(null);

      await expect(service.getProfile(1)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });
});
