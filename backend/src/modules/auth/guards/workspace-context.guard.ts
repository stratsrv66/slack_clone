import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Membership } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from '../types/jwt-payload.type';

// Loads the caller's membership in the workspace identified by :workspaceId
// and attaches it to req.workspaceMembership for downstream RBAC.
@Injectable()
export class WorkspaceContextGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      params: { workspaceId?: string };
      user: JwtPayload;
      workspaceMembership?: Membership;
    }>();

    const workspaceId = req.params?.workspaceId;
    if (!workspaceId) throw new NotFoundException('Workspace id missing in route');

    const membership = await this.prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: req.user.sub, workspaceId } },
    });
    if (!membership) throw new ForbiddenException('Not a member of this workspace');

    req.workspaceMembership = membership;
    return true;
  }
}
