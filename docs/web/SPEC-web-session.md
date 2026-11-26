# Spec: web session (Sign up, Sign in, Sign out)

Area of [CAPABILITY-MAP-web.md](./CAPABILITY-MAP-web.md). API: [SPEC-identity.md](../../SPEC-identity.md) + [SPEC-refresh-tokens.md](../../SPEC-refresh-tokens.md). Why: [ADR 0002](../adr/0002-bff-session-with-rotating-refresh-tokens.md). Tasks: T16–T17.

## Objective

A **Guest** can **Sign up** or **Sign in** and lands back where they were. A **Member** stays signed in for up to 30 days of inactivity without noticing token refreshes, and can **Sign out** of this device. No token is ever readable by browser JavaScript.

## Routes and API calls

| Route / action | API |
|---|---|
| `/sign-up` form → `signUp` Server Action | `POST /auth/register`, then `POST /auth/login` with the same email and password |
| `/sign-in` form → `signIn` Server Action | `POST /auth/login` |
| Header "Sign out" → `signOut` Server Action | `POST /auth/logout` |
| `proxy.ts` (every request) | `POST /auth/refresh` when needed |
| Header Member menu | `GET /auth/me` (Display Name), not cached |

## Pages

**`/sign-in`**: email, password, "Sign in" button, link to Sign up (keeps `returnTo`).
**`/sign-up`**: email, password (≥ 8, with a show/hide toggle), Display Name (2–40), "Create account" button, link to Sign in (keeps `returnTo`).
A Member who opens either page is sent to `returnTo` (or `/`).

**Header**, Guest: "Sign in" link (with `returnTo` = current page). Member: their **Display Name** in a menu with My Watchlist, My Watched, My Reviews, Sign out.

## Rules

1. **Sign up signs you in.** After `register` succeeds, the action calls `login` straight away. If that second call fails, the Member is sent to `/sign-in` with "Account created, please sign in".
2. **Cookies:** as in the capability map (`rr_access`, `rr_refresh`, httpOnly, SameSite=Lax). `rr_access` gets `maxAge = expiresIn`.
3. **`returnTo`:** accepted only if it starts with `/` and not `//` or `/\`, and isn't `/sign-in` or `/sign-up`. Otherwise use `/`. The check is a pure function with unit tests.
4. **Silent refresh (`proxy.ts`):** on each request, if `rr_access` is missing or expires within 60 s and `rr_refresh` exists, call `/auth/refresh` once, then set both new cookies on the response *and* on the request that continues to the page, so this render already uses the new token.
   - Refresh fails (401) → delete both cookies; the request goes on as a Guest.
   - API unreachable → leave the cookies alone; the request goes on (the page shows its own error).
   - Single-flight: within one Next server process, concurrent refreshes using the same refresh token share one API call (an in-memory map keyed by a hash of the token, with entries dropped on settle). Two separate browser tabs are also covered by the API's grace window.
5. **Protected routes:** `/me/*` with no session after the proxy → redirect to `/sign-in?returnTo=<path + query>`.
6. **Member action as a Guest** (Watchlist, Watched, Review): go to `/sign-in?returnTo=/movies/[id]`. After Sign in, come back to that page **without** doing the action.
7. **Sign out:** call `/auth/logout` with the refresh token (ignore its result), delete both cookies, go to `/`. A failed API call still signs out locally.
8. **Error messages:** wrong credentials → the API's single message above the form ("Invalid email or password"). Email taken (409) → under the email field. 400 → each message under its field.
9. Inputs: `type="email"` + `autocomplete="email"`, `autocomplete="current-password"` / `"new-password"`, labels on every field, the submit button disabled while pending.

## States

| State | `/sign-in`, `/sign-up` |
|---|---|
| Idle | empty form, focus on the first field |
| Pending | button shows a spinner and is disabled; fields stay editable |
| Error | messages next to fields and an `aria-live` summary; the password field is cleared, the email kept |
| Success | redirect to `returnTo` |

## Success Criteria

- [ ] After Sign in, `document.cookie` contains neither token (Playwright check)
- [ ] Sign up with a new email → signed in as that Member, Display Name in the header
- [ ] Sign up with a taken email → "Email already in use" under the email field
- [ ] Wrong password → "Invalid email or password"; the password field is empty
- [ ] `returnTo=/movies/4` → back on `/movies/4` after Sign in; `returnTo=https://evil.example` and `returnTo=//evil.example` → `/` (unit tests)
- [ ] With `rr_access` expired and a valid `rr_refresh`, opening `/me/watchlist` shows the list (no redirect), and both cookies are rotated
- [ ] With a revoked `rr_refresh`, opening `/me/watchlist` → redirect to `/sign-in?returnTo=%2Fme%2Fwatchlist`, cookies cleared
- [ ] Sign out → both cookies gone, the refresh token is revoked at the API, and the header shows "Sign in"
- [ ] A signed-in Member opening `/sign-in` → redirected to `/`
- [ ] Every field has a label, and the forms work with the keyboard alone

## Out of Scope

"Remember me" (sessions always slide for 30 days), password reset, email verification, Sign out of all devices, social sign-in, showing the Member's email anywhere except a future profile page.
