import type { OpenAPIObject } from '@nestjs/swagger';

// @nestjs/swagger doesn't export these interfaces; derive them.
type OperationObject = NonNullable<OpenAPIObject['paths'][string]['get']>;
type ResponseObject = Exclude<
  OperationObject['responses'][string],
  { $ref: string }
>;

// Post-processes the generated document so every operation says who may call
// it and which errors it can return (SPEC-swagger.md rules 3 and 4).
//
// Access comes from @Public() / @Role() (they add `x-access`); a route with
// neither is Member, exactly like the global guards decide.

export type Access = 'Public' | 'Member' | 'Admin';

export const ERROR_SCHEMA_NAME = 'ErrorResponse';
export const BEARER_SCHEME = 'bearer';

const METHODS = ['get', 'put', 'post', 'patch', 'delete'] as const;

const SUCCESS: Record<string, string> = {
  '200': 'OK',
  '201': 'Created',
  '204': 'No Content',
};

const errorResponse = (description: string): ResponseObject => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: `#/components/schemas/${ERROR_SCHEMA_NAME}` },
    },
  },
});

function addError(op: OperationObject, status: string, description: string) {
  // A route-specific description (e.g. from @ApiConflictResponse) wins.
  const existing = op.responses[status] as ResponseObject | undefined;
  op.responses[status] = errorResponse(existing?.description ?? description);
}

export function addAccessAndErrors(document: OpenAPIObject): OpenAPIObject {
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas[ERROR_SCHEMA_NAME] = {
    type: 'object',
    description: 'Every error the API returns has this shape.',
    properties: {
      message: {
        oneOf: [
          { type: 'string' },
          { type: 'array', items: { type: 'string' } },
        ],
      },
    },
    required: ['message'],
  };

  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      const ext = op as OperationObject & { 'x-access'?: Access };
      const access: Access = ext['x-access'] ?? 'Member';
      ext['x-access'] = access;
      op.description = [`**Access:** ${access}`, op.description]
        .filter(Boolean)
        .join('\n\n');

      for (const [status, description] of Object.entries(SUCCESS)) {
        const response = op.responses[status] as ResponseObject | undefined;
        if (response && !response.description)
          response.description = description;
      }

      if (op.parameters?.length || op.requestBody) {
        addError(op, '400', 'Invalid body, path or query parameter');
      }
      if (access === 'Public') {
        op.security = [];
      } else {
        op.security = [{ [BEARER_SCHEME]: [] }];
        addError(op, '401', 'Missing, invalid or expired access token');
      }
      if (access === 'Admin') addError(op, '403', 'Admins only');
      if (path.includes('{')) addError(op, '404', 'Not found');

      // Routes that declared their own error (401 on login, 409 conflicts,
      // 429/503 on /tmdb…) keep their description but get the shared body.
      for (const status of Object.keys(op.responses)) {
        if (/^[45]/.test(status)) addError(op, status, '');
      }
    }
  }
  return document;
}
