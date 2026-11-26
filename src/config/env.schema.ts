import z from 'zod';

// Validated once at startup by ConfigModule. A missing or malformed
// variable stops the app before it serves a single request.
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  // Access token lifetime in seconds. Short (15 min) because refresh tokens
  // keep the session alive (SPEC-refresh-tokens.md).
  JWT_EXPIRES_IN: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  // 0 is allowed: no grace at all (strictest reuse detection).
  REFRESH_REUSE_GRACE_SECONDS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(10),
});

export type Env = z.infer<typeof envSchema>;
