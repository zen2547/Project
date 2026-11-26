# Spec: Swagger docs and exported OpenAPI — V2 delta

Delta to every module spec (`SPEC-identity.md`, `SPEC-catalogue.md`, `SPEC-library.md`, `SPEC-reviews.md`, `SPEC-refresh-tokens.md`). No endpoint, request or response changes; this adds a machine-readable description of what is already there. Task: T12 in [tasks/web-todo.md](./tasks/web-todo.md).

## Objective

The web app (T14) generates its TypeScript API types from `openapi.json` with `openapi-typescript`. So the document must describe, for **every** route: the request body, path and query parameters, the **success response body**, who may call it, and the errors it can return. A person gets the same information at `/docs`, with an **Authorize** button for the access token.

The document must not drift from the code: the build and the e2e tests fail when it does.

## Approach

- **`@nestjs/swagger` 12.1.2** is the one new dependency. (12.1.3 was released on the day of this task, so it was too new for pnpm's minimum release age. 12.1.2 has the same Standard Schema support.) Its `@scarf/scarf` dependency only runs a telemetry postinstall, which is denied in `pnpm-workspace.yaml`.
- **Requests: no extra code.** Nest 12's Swagger module reads the Zod `schema` on `@Body()`, `@Param()` and `@Query()` itself, through Zod's Standard JSON Schema (Zod ≥ 4.2). A query schema becomes one parameter per field. So what is documented is exactly what the validation pipe enforces.
- **Responses: Zod schemas, attached with `@ApiOkResponse({ standardSchema })`** (also `@ApiCreatedResponse`, `@ApiNoContentResponse` for 204). They live next to the mappers, in one file per module: `src/identity/auth.responses.ts`, `src/catalogue/catalogue.responses.ts`, `src/library/library.responses.ts`, `src/reviews/reviews.responses.ts`, plus `pageOf()` in `src/common/pagination.ts`. Each has `.meta({ id })`, so it becomes a named component (`MoviePage`, `MovieList`, `TokenPair`…) and a named type in the generated client.
- **No runtime change.** The schemas are documentation only: no response passes through them, and the mappers stay as they were.
- No bridge was needed: `z.toJSONSchema()` is used only indirectly, by Nest.

## Rules

1. **Build-time drift check.** Each `*.responses.ts` ends with `Expect<SameShape<typeof schema, Controller['method']>>` for every route it documents (`src/openapi/response-shape.ts`). It compares the schema's output with the handler's real return type, with `Date` read as an ISO string. `pnpm build` fails when they differ.
2. **Runtime drift check.** An e2e test calls the routes and parses the real bodies with the documented schemas. Parsing must return the body unchanged, so an undocumented field fails too.
3. **Access level per route** comes from the decorators the guards already use: `@Public()` adds `x-access: Public`, `@Role('ADMIN')` adds `x-access: Admin`, and a route with neither is **Member**. A post-processing step (`src/openapi/access.ts`) writes it at the top of the operation's description (`**Access:** Admin`). Member and Admin routes get the Bearer `security`; Public routes get `security: []`.
4. **Errors.** Every error body is the `ErrorResponse` component, `{ message: string | string[] }`. The post-processing step adds:
   - **400** to every route with a body or parameters;
   - **401** to Member and Admin routes;
   - **403** to Admin routes;
   - **404** to every route with a path parameter.
   Routes declare their own **409** (duplicate names, an existing Credit, a Person who still has Credits, an email in use) and **401** (`/auth/login`, `/auth/refresh`) with the real message as the description.
5. **`/docs`** serves Swagger UI and **`/docs-json`** the document. Both are public: the document holds no secrets and the API is a portfolio project. YAML isn't served.
6. **`pnpm openapi:export`** builds the app and writes `openapi.json` at the repo root. It needs **no database and no `.env`**: the app is created but never started, Prisma connects only on its first query, and placeholders fill `DATABASE_URL` / `JWT_SECRET` when they're unset. `openapi.json` is committed. An e2e test fails when it differs from `/docs-json`, so re-run the export after changing a route.
7. Tags group the routes by area: Auth, Movies, Credits, Movie Media, People, Genres, Keywords, Streaming Services, Reviews, Library.

## Success Criteria

- [ ] `GET /docs` serves Swagger UI with a Bearer **Authorize** button; `GET /docs-json` serves the document
- [ ] The document lists exactly the 48 routes of the endpoint index in `docs/ARCHITECTURE.md` §7 (including `/auth/refresh` and `/auth/logout`), with the right methods
- [ ] Each route is labelled Public, Member or Admin, matching the guards, with matching `security`, 401 and 403
- [ ] Every route has exactly one 2xx response, with a body schema unless it is 204
- [ ] Every 4xx response uses the `ErrorResponse` schema
- [ ] The documented response schemas match the controllers' return types (build) and the real responses (e2e)
- [ ] `pnpm openapi:export` works without a database or `.env`, and the committed `openapi.json` equals `/docs-json`
- [ ] No runtime response changed: every existing e2e test stays green

## Out of Scope

Example values, per-route summaries beyond the access line, listing every possible error message, hiding `/docs` in production, YAML, API versioning in the document, and generating the web client itself (T14).
