import { SetMetadata } from '@nestjs/common';
import { WorkspaceRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

// Restricts a route handler to the listed workspace roles.
// Requires WorkspaceContextGuard to have populated request.workspaceMembership.
export const Roles = (...roles: WorkspaceRole[]) => SetMetadata(ROLES_KEY, roles);
