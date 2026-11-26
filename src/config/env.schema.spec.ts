import { envSchema } from './env.schema.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/imdb_dev',
  JWT_SECRET: 'x'.repeat(32),
  JWT_EXPIRES_IN: '3600',
};

describe('envSchema', () => {
  it('accepts a complete env and coerces numbers', () => {
    const env = envSchema.parse({
      ...valid,
      REFRESH_TOKEN_TTL_DAYS: '7',
      REFRESH_REUSE_GRACE_SECONDS: '0',
    });
    expect(env.JWT_EXPIRES_IN).toBe(3600);
    expect(env.PORT).toBe(3000);
    expect(env.REFRESH_TOKEN_TTL_DAYS).toBe(7);
    expect(env.REFRESH_REUSE_GRACE_SECONDS).toBe(0);
  });

  it('defaults the token lifetimes from SPEC-refresh-tokens.md', () => {
    const { JWT_EXPIRES_IN: _omitted, ...rest } = valid;
    const env = envSchema.parse(rest);
    expect(env.JWT_EXPIRES_IN).toBe(900);
    expect(env.REFRESH_TOKEN_TTL_DAYS).toBe(30);
    expect(env.REFRESH_REUSE_GRACE_SECONDS).toBe(10);
  });

  it.each(['DATABASE_URL', 'JWT_SECRET'] as const)(
    'rejects a missing %s',
    (key) => {
      const { [key]: _omitted, ...rest } = valid;
      expect(envSchema.safeParse(rest).success).toBe(false);
    },
  );

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    const result = envSchema.safeParse({ ...valid, JWT_SECRET: 'short' });
    expect(result.success).toBe(false);
  });

  it.each([
    ['JWT_EXPIRES_IN', '0'],
    ['JWT_EXPIRES_IN', 'abc'],
    ['REFRESH_TOKEN_TTL_DAYS', '0'],
    ['REFRESH_TOKEN_TTL_DAYS', '1.5'],
    ['REFRESH_TOKEN_TTL_DAYS', 'thirty'],
    ['REFRESH_REUSE_GRACE_SECONDS', '-1'],
    ['REFRESH_REUSE_GRACE_SECONDS', 'ten'],
  ])('rejects %s=%s and names the variable', (key, value) => {
    const result = envSchema.safeParse({ ...valid, [key]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([key]);
  });
});
