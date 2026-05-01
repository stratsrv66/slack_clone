import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';

import { ROLES_KEY } from '../decorators/roles.decorator';

// RBAC: requires that the authenticated user has one of the listed roles
// in the workspace context attached by WorkspaceContextGuard.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<WorkspaceRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<{
      workspaceMembership?: { role: WorkspaceRole };
    }>();

    const role = req.workspaceMembership?.role;
    if (!role || !required.includes(role)) {
      throw new ForbiddenException('Insufficient workspace role');
    }
    return true;
  }
}
