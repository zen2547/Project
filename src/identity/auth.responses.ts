import z from 'zod';
import type { AuthController } from './auth.controller.js';
import type { Expect, SameShape } from '../openapi/response-shape.js';

// Success response bodies of /auth/*, for the OpenAPI document.
// Build-time checked against the controller (see response-shape.ts).

export const roleResponse = z.enum(['MEMBER', 'ADMIN']).meta({ id: 'Role' });

export const publicUserResponse = z
  .object({
    id: z.number().int(),
    email: z.email(),
    displayName: z.string(),
    role: roleResponse,
  })
  .meta({ id: 'PublicUser' });

export const profileResponse = publicUserResponse
  .extend({ createdAt: z.iso.datetime() })
  .meta({ id: 'Profile' });

export const tokenPairResponse = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresIn: z
      .number()
      .int()
      .meta({ description: 'Access token lifetime in seconds' }),
  })
  .meta({ id: 'TokenPair' });

export type AuthResponseChecks = [
  Expect<SameShape<typeof publicUserResponse, AuthController['register']>>,
  Expect<SameShape<typeof tokenPairResponse, AuthController['login']>>,
  Expect<SameShape<typeof tokenPairResponse, AuthController['refresh']>>,
  Expect<SameShape<typeof profileResponse, AuthController['me']>>,
];
