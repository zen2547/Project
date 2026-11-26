# Autopilot log

From 2026-11-26 Palm handed the rest of V2 (T12–T28) to Claude (Agent 1, Opus) and Agent 2 (Sonnet), to be reviewed at the end. Normally these decisions would go to Palm first: an approved spec, a new dependency, running tests, a commit. Each one is listed here so Palm can check or reverse it.

Rules that still apply: never push, never commit `.env`, stage by path, every task's tests green before its commit, Agent 1 reviews every Agent 2 diff before it reaches `main`.

| When | Task | Decision | Why | How to reverse |
|---|---|---|---|---|
| 2026-11-26 | – | Committed the V2 planning docs (specs, ADRs, `docs/web`, `docs/ux`, `tasks/*`, GLOSSARY, CLAUDE.md, project skills) | Palm had approved every one of them in this session; they only sat uncommitted | `git revert` the docs commit |
| 2026-11-26 | – | `.gitignore` now ignores `.claude/worktrees/` and `.claude/settings.local.json` | Agent worktrees must never be committed; local settings may hold secrets | Remove the two lines |
