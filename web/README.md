# ReelRate web

The Next.js front end for the ReelRate API. Specs live in [../docs/web](../docs/web/CAPABILITY-MAP-web.md), the plan in [../tasks/web-todo.md](../tasks/web-todo.md).

```bash
cp .env.example .env.local      # API_URL=http://localhost:3000
pnpm --filter web dev           # from the repo root → http://localhost:3001
```

The API (repo root, `pnpm start:dev`) must be running for real data. The browser never calls the API directly: the Next server does, with the Member's token from an httpOnly cookie ([ADR 0002](../docs/adr/0002-bff-session-with-rotating-refresh-tokens.md)).
