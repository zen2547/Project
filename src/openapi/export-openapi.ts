// `pnpm openapi:export` → openapi.json at the repo root (SPEC-swagger.md).
// The web app generates its TypeScript types from that file.
//
// No database needed: the app is created but never initialised or started,
// and Prisma only connects on its first query. The env schema still has to
// pass, so placeholders fill DATABASE_URL / JWT_SECRET when they're not set.
import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { createOpenApiDocument } from './openapi.js';

process.env['DATABASE_URL'] ??=
  'postgresql://openapi:export@localhost:5432/unused';
process.env['JWT_SECRET'] ??= 'openapi-export-placeholder-secret-32+';

const app = await NestFactory.create(AppModule, { logger: ['error'] });
const document = createOpenApiDocument(app);
await app.close();

const target = resolve(import.meta.dirname, '../../openapi.json');
writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
const operations = Object.values(document.paths).reduce(
  (sum, item) => sum + Object.keys(item).length,
  0,
);
console.log(`✔ openapi.json: ${operations} operations → ${target}`);
