---
status: accepted
---

# The language lives in the URL (`/th/…`), not only in a cookie

Lumen has Thai and English ([SPEC-web-i18n.md](../web/SPEC-web-i18n.md)). English pages keep their URLs and Thai pages sit under `/th`. On a first visit the proxy picks the language from the browser and redirects. After that, the `NEXT_LOCALE` cookie remembers the choice and the URL is what renders. We chose this because the web app runs Cache Components: each page is a static shell with dynamic holes. A language read from a cookie would make every page fully dynamic, since `cookies()` only works inside `<Suspense>`, and the shell holds text. With the language in the URL, both languages prerender like today.

## Considered Options

- **Cookie only (next-intl "without i18n routing").** No route move and URLs never change. Rejected: every page loses its prerendered shell, and `'use cache'` components can't read the cookie.
- **Prefix both languages (`/en/…`, `/th/…`).** Symmetric, but it breaks every existing English link and the Playwright paths for no gain.

## Consequences

- Every route moves under `app/[locale]/`, a one-time change that touches every page file. That's why the Thai work lands before Where to watch.
- Links inside the app go through next-intl's `Link` / `redirect` / `useRouter`, so they keep the current language.
- The proxy now runs next-intl's middleware and the session refresh together.
