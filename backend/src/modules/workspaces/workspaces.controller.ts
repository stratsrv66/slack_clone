import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WorkspaceRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { WorkspaceContextGuard } from '../auth/guards/workspace-context.guard';

import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { InviteDto } from './dto/invite.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';

@ApiTags('Workspaces')
@ApiBearerAuth()
@Controller({ path: 'workspaces', version: '1' })
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  /**
   * GET /workspaces — list workspaces for the caller.
   */
  @Get()
  @ApiOperation({ summary: 'List my workspaces' })
  list(@CurrentUser() user: JwtPayload) {
    return this.workspaces.listForUser(user.sub);
  }

  /**
   * POST /workspaces — create a workspace.
   * Body: CreateWorkspaceDto { name, slug, description? }
   */
  @Post()
  @ApiOperation({ summary: 'Create a workspace' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateWorkspaceDto) {
    return this.workspaces.create(user.sub, dto);
  }

  /**
   * POST /workspaces/invitations/accept — redeem an invitation token.
   * Body: AcceptInviteDto { token }
   */
  @Post('invitations/accept')
  @ApiOperation({ summary: 'Accept a workspace invitation' })
  accept(@CurrentUser() user: JwtPayload, @Body() dto: AcceptInviteDto) {
    return this.workspaces.acceptInvite(user.sub, dto.token);
  }

  /**
   * GET /workspaces/:workspaceId — workspace details.
   */
  @UseGuards(WorkspaceContextGuard)
  @Get(':workspaceId')
  @ApiOperation({ summary: 'Get workspace details' })
  findOne(@CurrentUser() user: JwtPayload, @Param('workspaceId') workspaceId: string) {
    return this.workspaces.findOne(workspaceId, user.sub);
  }

  /**
   * GET /workspaces/:workspaceId/members?take=&skip=
   */
  @UseGuards(WorkspaceContextGuard)
  @Get(':workspaceId/members')
  @ApiOperation({ summary: 'List workspace members' })
  members(
    @Param('workspaceId') workspaceId: string,
    @Query('take') take = 50,
    @Query('skip') skip = 0,
  ) {
    return this.workspaces.listMembers(workspaceId, Number(take), Number(skip));
  }

  /**
   * POST /workspaces/:workspaceId/invitations — admin/owner only.
   */
  @UseGuards(WorkspaceContextGuard)
  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post(':workspaceId/invitations')
  @ApiOperation({ summary: 'Invite a user to the workspace' })
  invite(
    @CurrentUser() user: JwtPayload,
    @Param('workspaceId') workspaceId: string,
    @Body() dto: InviteDto,
  ) {
    return this.workspaces.invite(workspaceId, user.sub, dto);
  }

  /**
   * DELETE /workspaces/:workspaceId — soft-delete (owner only).
   */
  @UseGuards(WorkspaceContextGuard)
  @Roles(WorkspaceRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':workspaceId')
  @ApiOperation({ summary: 'Soft-delete a workspace' })
  async remove(@Param('workspaceId') workspaceId: string): Promise<void> {
    await this.workspaces.softDelete(workspaceId);
  }
}
