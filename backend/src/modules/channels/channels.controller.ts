import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { WorkspaceContextGuard } from '../auth/guards/workspace-context.guard';

import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { UpdateChannelDto } from './dto/update-channel.dto';
import { InviteByEmailDto } from './dto/invite-by-email.dto';

@ApiTags('Channels')
@ApiBearerAuth()
@UseGuards(WorkspaceContextGuard)
@Controller({ path: 'workspaces/:workspaceId/channels', version: '1' })
export class ChannelsController {
  constructor(private readonly channels: ChannelsService) {}

  /**
   * GET /workspaces/:workspaceId/channels
   * Returns the list of channels visible to the caller.
   */
  @Get()
  @ApiOperation({ summary: 'List channels' })
  list(@CurrentUser() user: JwtPayload, @Param('workspaceId') workspaceId: string) {
    return this.channels.list(workspaceId, user.sub);
  }

  /**
   * POST /workspaces/:workspaceId/channels
   * Body: CreateChannelDto { name, topic?, description?, type? }
   */
  @Post()
  @ApiOperation({ summary: 'Create a channel' })
  create(
    @CurrentUser() user: JwtPayload,
    @Param('workspaceId') workspaceId: string,
    @Body() dto: CreateChannelDto,
  ) {
    return this.channels.create(workspaceId, user.sub, dto);
  }

  /**
   * GET /workspaces/:workspaceId/channels/:channelId
   */
  @Get(':channelId')
  @ApiOperation({ summary: 'Get channel details' })
  findOne(@CurrentUser() user: JwtPayload, @Param('channelId') channelId: string) {
    return this.channels.findOne(channelId, user.sub);
  }

  /**
   * PATCH /workspaces/:workspaceId/channels/:channelId — channel admin only.
   */
  @Patch(':channelId')
  @ApiOperation({ summary: 'Update a channel' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
    @Body() dto: UpdateChannelDto,
  ) {
    return this.channels.update(channelId, user.sub, dto);
  }

  /**
   * POST /workspaces/:workspaceId/channels/:channelId/join
   */
  @Post(':channelId/join')
  @ApiOperation({ summary: 'Join a channel' })
  join(@CurrentUser() user: JwtPayload, @Param('channelId') channelId: string) {
    return this.channels.join(channelId, user.sub);
  }

  /**
   * POST /workspaces/:workspaceId/channels/:channelId/leave
   */
  @Post(':channelId/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave a channel' })
  async leave(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
  ): Promise<void> {
    await this.channels.leave(channelId, user.sub);
  }

  /**
   * POST /workspaces/:workspaceId/channels/:channelId/members/:userId — admin only.
   */
  @Post(':channelId/members/:userId')
  @ApiOperation({ summary: 'Add a user to a channel (admin only)' })
  addMember(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
    @Param('userId') targetUserId: string,
  ) {
    return this.channels.addMember(channelId, user.sub, targetUserId);
  }

  /**
   * POST /workspaces/:workspaceId/channels/:channelId/invite — admin only.
   * Body: InviteByEmailDto { email }
   * Résout l'utilisateur via son e-mail, l'ajoute au workspace si besoin, puis au canal.
   * 404 si aucun utilisateur n'a cette adresse e-mail.
   */
  @Post(':channelId/invite')
  @ApiOperation({ summary: 'Invite a user to the channel by email (admin only)' })
  inviteByEmail(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
    @Body() dto: InviteByEmailDto,
  ) {
    return this.channels.inviteByEmail(channelId, user.sub, dto.email);
  }

  /**
   * DELETE /workspaces/:workspaceId/channels/:channelId — channel admin only.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':channelId')
  @ApiOperation({ summary: 'Soft-delete a channel' })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
  ): Promise<void> {
    await this.channels.softDelete(channelId, user.sub);
  }
}
