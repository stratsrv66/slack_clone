import { Controller, Get, HttpCode, HttpStatus, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /**
   * GET /notifications — recent notifications (latest first).
   */
  @Get()
  @ApiOperation({ summary: 'List my notifications' })
  list(@CurrentUser() user: JwtPayload) {
    return this.notifications.listForUser(user.sub);
  }

  /**
   * GET /notifications/unread-counts — per-channel unread counts.
   * 200 -> { [channelId: string]: number }
   */
  @Get('unread-counts')
  @ApiOperation({ summary: 'Get per-channel unread counts' })
  unread(@CurrentUser() user: JwtPayload) {
    return this.notifications.getUnreadCounts(user.sub);
  }

  /**
   * PATCH /notifications/read-all — mark all notifications read.
   */
  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAll(@CurrentUser() user: JwtPayload) {
    return this.notifications.markAllRead(user.sub);
  }

  /**
   * PATCH /notifications/channels/:channelId/read — reset unread counter for a channel.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @Patch('channels/:channelId/read')
  @ApiOperation({ summary: 'Mark a channel as read' })
  async markChannelRead(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
  ): Promise<void> {
    await this.notifications.markChannelRead(user.sub, channelId);
  }
}
