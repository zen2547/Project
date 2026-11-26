import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import type { Role as UserRole } from '../../prisma/generated/prisma/client.js';

export const ROLES = 'roles';

// @Role('ADMIN') on a handler or controller: only those roles may call it.
// Without @Role, any signed-in Member may (AuthGuard still applies).
// The x-access extension labels the route in the OpenAPI document.
export const Role = (...roles: [UserRole, ...UserRole[]]) =>
  applyDecorators(
    SetMetadata(ROLES, roles),
    ApiExtension('x-access', roles.includes('MEMBER') ? 'Member' : 'Admin'),
  );
