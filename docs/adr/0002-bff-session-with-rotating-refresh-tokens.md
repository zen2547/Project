# Keep tokens out of the browser: a BFF session with rotating refresh tokens

The web app (`web/`) never lets browser JavaScript hold a token. The browser talks only to the Next.js server (a backend-for-frontend, BFF). Next keeps the access token and the refresh token in httpOnly, `SameSite=Lax` cookies and adds `Authorization: Bearer …` when it calls the API. Access tokens last 15 minutes. Refresh tokens last 30 days and rotate on every use. Reusing a rotated token after a 10-second grace window revokes its whole family, which catches a stolen token the first time either side uses it. The grace window exists because two tabs often refresh at the same moment, and without it a Member would be signed out for no reason. Details: [SPEC-refresh-tokens.md](../../SPEC-refresh-tokens.md).

## Considered Options

- **Token in `localStorage` / JS memory, browser calls the API directly.** The usual SPA setup, and the simplest. Rejected: any XSS can read `localStorage`, and a token held only in memory is lost on every reload. It would also need CORS on the API.
- **One long-lived JWT (e.g. 7 days), no refresh.** Simple. Rejected: a leaked token stays valid for days, and Sign out can't really end it.
- **Refresh tokens without rotation.** Rejected: a stolen refresh token could be used quietly for 30 days.
- **Rotation without a grace window.** The strictest form. Rejected: parallel tabs or a retried request would look like theft and sign the Member out.

## Consequences

- The API needs no CORS, because only the Next server calls it. Browsers on other sites can't use it with a Member's session.
- The API stays cookie-free and client-agnostic: tokens travel in JSON bodies, so Postman and any future mobile app use the same endpoints.
- Every Member action in the web app goes through a Next route handler or Server Action, never `fetch` straight to the API from the browser.
- After Sign out, an access token already issued still works for up to 15 minutes (no blacklist). Accepted to keep requests stateless.
- The grace window weakens theft detection slightly: a thief who uses a token within 10 seconds of the real Member isn't caught on that use. The next use outside the window still is.
