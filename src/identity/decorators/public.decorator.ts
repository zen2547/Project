import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';

export const IS_PUBLIC = 'isPublic';

// Every route needs a JWT by default (global AuthGuard). Mark the exceptions with @Public().
// The x-access extension labels the route "Public" in the OpenAPI document.
export const Public = () =>
  applyDecorators(
    SetMetadata(IS_PUBLIC, true),
    ApiExtension('x-access', 'Public'),
  );
