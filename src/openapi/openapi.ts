import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import { addAccessAndErrors } from './access.js';

// SPEC-swagger.md. Request bodies, params and queries come straight from the
// Zod schemas on @Body/@Param/@Query (Nest reads Zod's Standard JSON Schema);
// success responses from the Zod schemas in @ApiOkResponse({ standardSchema }).

export const DOCS_PATH = 'docs';
export const DOCS_JSON_PATH = 'docs-json';

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('ReelRate API')
    .setDescription(
      [
        'Movie catalogue and reviews. Tokens travel in JSON bodies; send the access token as `Authorization: Bearer …` (the **Authorize** button).',
        '',
        'Each operation states its access level: **Public** (no token), **Member** (any signed-in Member; an Admin is one too) or **Admin**.',
        '',
        'Every error body is `{ "message": string | string[] }`.',
      ].join('\n'),
    )
    .setVersion('2.0')
    .addBearerAuth()
    .build();

  return addAccessAndErrors(SwaggerModule.createDocument(app, config));
}

// /docs (Swagger UI) and /docs-json. Public on purpose: the API is open
// source and the document holds no secrets.
export function setupOpenApi(app: INestApplication): void {
  SwaggerModule.setup(DOCS_PATH, app, () => createOpenApiDocument(app), {
    jsonDocumentUrl: DOCS_JSON_PATH,
    yamlDocumentUrl: undefined,
    raw: ['json'],
    customSiteTitle: 'ReelRate API docs',
  });
}
