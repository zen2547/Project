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
  // Optional: without it, `/tmdb/*` answers 503 and everything else works
  // (SPEC-add-from-tmdb.md). A blank value in .env counts as not set.
  TMDB_ACCESS_TOKEN: z.string().trim().optional(),
  // Only the Playwright run points this at a local fake TMDB.
  TMDB_BASE_URL: z.url().optional(),
});

export type Env = z.infer<typeof envSchema>;
