import { createHash, randomBytes } from 'node:crypto';

// SPEC-refresh-tokens.md rule 1: 32 random bytes, base64url (43 chars, safe
// in a cookie or JSON body).
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

// SHA-256, not argon2: the token is 32 random bytes, so there is nothing to
// brute-force, and a deterministic hash lets us find the row by its unique index.
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
