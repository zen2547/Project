# Spec: refresh tokens — V2 delta

Delta to [SPEC-identity.md](./SPEC-identity.md), which stays as shipped in V1. This spec adds what that spec listed as out of scope: refresh tokens and Sign out. Why we chose this design: [ADR 0002](./docs/adr/0002-bff-session-with-rotating-refresh-tokens.md). Tasks: T8–T9 in [tasks/web-todo.md](./tasks/web-todo.md).

## Objective

A **Member** who signs in stays signed in for up to 30 days of inactivity without typing their password again. The token sent with each request is short-lived (15 min), so a leaked one is useful only briefly. A stolen refresh token is detected the moment it is used twice, and the whole sign-in is ended. Two browser tabs refreshing at the same moment must **not** sign the Member out.

The main client is the web app in `web/`, which keeps both tokens in httpOnly cookies (BFF). The API itself doesn't know about cookies: tokens travel in JSON bodies, so Postman and any other client work the same way.

## Words

- **Access token**: the existing JWT, sent as `Authorization: Bearer …`. Lifetime is now 15 min.
- **Refresh token**: a random opaque string, used only on `/auth/refresh` and `/auth/logout`.
- **Family**: every refresh token that descends from one Sign in. Sign out or detected theft ends the whole family. Other devices (other families) are not affected.
- **Rotation**: each successful refresh marks the presented token as used and hands out a new one in the same family.

(These are implementation terms, not domain terms, so they stay out of GLOSSARY.md. The domain words remain **Sign in** and **Sign out**.)

## Data model

```prisma
model RefreshToken {
  id        Int       @id @default(autoincrement())
  userId    Int
  familyId  String    @db.Uuid          // shared by every token from one Sign in
  tokenHash String    @unique           // SHA-256 of the token, hex; the token itself is never stored
  expiresAt DateTime
  rotatedAt DateTime?                   // set when this token was swapped for a new one
  revokedAt DateTime?                   // set on Sign out or detected reuse
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([familyId])
  @@index([userId])
}
```

`User` gains `refreshTokens RefreshToken[]`.

**Why SHA-256 and not argon2:** the token is 32 random bytes, so there is nothing to brute-force. A fast hash is safe here, and it lets us look a token up by its hash through the unique index. Passwords stay on argon2.

## Endpoints

| Method | Path | Access | Body | Returns |
|---|---|---|---|---|
| POST | `/auth/login` | Public | unchanged `{ email, password }` | `200 { accessToken, refreshToken, expiresIn }` |
| POST | `/auth/refresh` | Public | `{ refreshToken }` | `200 { accessToken, refreshToken, expiresIn }` |
| POST | `/auth/logout` | Public | `{ refreshToken }` | `204` |

- `expiresIn` is the access token's lifetime in seconds (`900`), so a client can set its cookie `maxAge` without decoding the JWT.
- The login change is additive: clients that read only `accessToken` keep working.
- `/auth/refresh` and `/auth/logout` are `@Public()` because the access token may already have expired. The refresh token in the body is the proof.
- Bodies use `z.strictObject({ refreshToken: z.string().min(1).max(200) })`.

## Rules

1. **Token:** 32 bytes from `crypto.randomBytes`, base64url-encoded. Only its SHA-256 hash is stored.
2. **Login** starts a new family (`familyId = randomUUID()`) and stores the first token with `expiresAt = now + REFRESH_TOKEN_TTL_DAYS`.
3. **Refresh**: look the token up by hash.
   - Not found, expired, or `revokedAt` set → **401** `Invalid refresh token`.
   - Not yet rotated: mark it rotated with a conditional update (`… WHERE id = ? AND "rotatedAt" IS NULL`), then issue a new access token and a new refresh token in the same family. The new refresh token gets a fresh 30 days, so the session slides while it's used.
   - **Already rotated, within the grace window** (`now − rotatedAt ≤ REFRESH_REUSE_GRACE_SECONDS`): treat it as two tabs racing, not theft. Issue another new pair in the same family and revoke nothing.
   - **Already rotated, after the grace window**: treat it as theft. Revoke every token in the family (`revokedAt = now` where it is still null) → **401**.
   - If the conditional update in "not yet rotated" matches 0 rows, another request rotated the token a moment ago. Handle it like the grace-window case. This way the database decides the race, never a "check, then write" in code (same idea as V1's unique indexes).
4. The new access token reads the **current** role from the `User` row, so a role change applies on the next refresh, not only on the next Sign in.
5. **Logout:** revoke every token in the presented token's family. Always answer **204**, even for an unknown or already revoked token, so the endpoint reveals nothing and a double click is harmless. Other families (other devices) keep working.
6. An access token issued before Sign out stays valid until it expires (at most 15 min). This is the accepted trade-off of stateless JWTs; no blacklist.
7. The same **401** message for every refresh failure, so a caller can't tell "expired" from "revoked" from "stolen".
8. The refresh token never appears in logs or error messages.

### Why the grace window doesn't return "the same new pair"

During planning we said the second tab "gets the same new pair back". We can't do that, because we store only hashes and can't re-send a token we no longer have. Instead the second tab gets a sibling token in the same family. Both stay valid until they are used. Theft detection still works: any token used again **after** the window kills the family.

## Environment

```
JWT_EXPIRES_IN=900                  # was 3600; access token lifetime in seconds
REFRESH_TOKEN_TTL_DAYS=30
REFRESH_REUSE_GRACE_SECONDS=10
```

All three go into the Zod env schema with these defaults, and into `.env.example`.

## Success Criteria

- [ ] Login returns `accessToken`, `refreshToken` and `expiresIn: 900`; the database holds only the hash, never the token
- [ ] Refresh with a valid token → 200 and a new pair; the new access token works on `GET /auth/me`
- [ ] Refresh with an unknown, expired or revoked token → 401 with the same message
- [ ] Using a rotated token again within 10 s → 200 and a new pair; nothing is revoked
- [ ] Using a rotated token again after 10 s → 401, and the newest token in that family also gets 401 afterwards
- [ ] Two refresh requests with the same token sent at the same moment → both 200 (concurrent e2e test)
- [ ] Logout → 204; the family's refresh token then gets 401; a second Sign in on another "device" (another family) still refreshes
- [ ] Logout with a made-up token → 204
- [ ] An Admin whose role is changed in the database gets the new role in the access token after a refresh
- [ ] Deleting a User deletes their refresh tokens (cascade)
- [ ] Missing or invalid new env variables → the app refuses to start with a clear error (unit test on the env schema)

Unit tests mock the clock for the grace-window rules. E2E tests set `REFRESH_REUSE_GRACE_SECONDS` low (or move `rotatedAt` back in the test DB) instead of sleeping.

## Out of Scope

Sign out of all devices (the `userId` index makes it a one-endpoint add later), a list of active sessions, an absolute session cap, cleanup of expired rows, access-token blacklist, rate limiting on `/auth/refresh` and `/auth/login` (Phase 4 throttler), password reset.
