import z from 'zod';

// Body of POST /auth/refresh and POST /auth/logout.
export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().min(1).max(200),
});

export type RefreshTokenDto = z.infer<typeof refreshTokenSchema>;
