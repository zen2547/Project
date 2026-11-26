# Autopilot log

From 2026-11-26 Palm handed the rest of V2 (T12–T28) to Claude (Agent 1, Opus) and Agent 2 (Sonnet), to be reviewed at the end. Normally these decisions would go to Palm first: an approved spec, a new dependency, running tests, a commit. Each one is listed here so Palm can check or reverse it.

Rules that still apply: never push, never commit `.env`, stage by path, every task's tests green before its commit, Agent 1 reviews every Agent 2 diff before it reaches `main`.

| When | Task | Decision | Why | How to reverse |
|---|---|---|---|---|
| 2026-11-26 | – | Committed the V2 planning docs (specs, ADRs, `docs/web`, `docs/ux`, `tasks/*`, GLOSSARY, CLAUDE.md, project skills) | Palm had approved every one of them in this session; they only sat uncommitted | `git revert` the docs commit |
| 2026-11-26 | – | `.gitignore` now ignores `.claude/worktrees/` and `.claude/settings.local.json` | Agent worktrees must never be committed; local settings may hold secrets | Remove the two lines |
| 2026-11-26 | T13 | Next.js **16.4.6** (latest), with `cacheComponents` and `partialPrefetching` on (the create-next-app defaults) | Current stable; Cache Components is the default model now | Turn both flags off in `web/next.config.ts` and use plain `fetch` caching |
| 2026-11-26 | T13 | Caching model changes from the spec's `revalidate: 60`: public data uses `'use cache'` + `cacheLife('minutes')` + `cacheTag`; data components sit behind `<Suspense>` and call `connection()` or read params, so `next build` never calls the API; session reads only behind Suspense; a Review save calls `updateTag` | That's how Next 16 with Cache Components expresses "cache 60 s, refresh on write" (bundled docs: caching, auth-with-cache-components) | Disable Cache Components and go back to `fetch(…, { next: { revalidate: 60 } })` |
| 2026-11-26 | T13 | New web dependencies: next-themes, zod, server-only, openapi-fetch; dev: vitest, @vitejs/plugin-react, jsdom, @testing-library/{react,dom,user-event,jest-dom}, oxlint, prettier, openapi-typescript, @playwright/test. shadcn init added radix-ui, class-variance-authority, lucide-react, sonner, tw-animate-css, shadcn, cn | All were in the approved plan's dependency list; shadcn's own deps come with it. `cn` is shadcn's official clsx+tailwind-merge replacement (github.com/shadcn-ui/cn) | `pnpm --filter web remove <pkg>` |
| 2026-11-26 | T13 | Removed ESLint from the scaffold; web uses oxlint (with react, nextjs, jsx-a11y plugins) like the API | One linter across the repo | Re-add `eslint` + `eslint-config-next` |
| 2026-11-26 | T13 | Root `vitest.config.ts` and `tsconfig.json` exclude `web/` and `.claude/` | Without it, the API's `**/*.spec.ts` would also pick up Playwright specs and the agents' worktree copies | Remove the excludes |
| 2026-11-26 | T15 | Mobile header: the search button opens Browse (where the search field is) instead of an inline search sheet; the theme toggle lives in the header | Fewer moving parts; Browse is where results show anyway | Add a search Sheet to `site-header.tsx` |
| 2026-11-26 | T15 | Footer shows a "TMDB" text badge, not TMDB's official logo file | Downloading the asset needs a manual step from TMDB's brand page | Put the official SVG in `web/public/` and use it in `site-footer.tsx` |
| 2026-11-26 | T15 | shadcn Button restyled to the Figma Button set (40px, primary/secondary/ghost/danger, `pending`) | Matches T6 | `pnpm dlx shadcn@latest add button --overwrite` |
