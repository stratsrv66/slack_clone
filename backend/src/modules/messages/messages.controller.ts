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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/types/jwt-payload.type';
import { CursorPaginationDto } from '../../common/dto/pagination.dto';

import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';

@ApiTags('Messages')
@ApiBearerAuth()
@Controller({ version: '1' })
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  /**
   * GET /channels/:channelId/messages?cursor=&limit=
   * Cursor pagination over the channel feed.
   * 200 -> { items, nextCursor, hasMore }
   */
  @Get('channels/:channelId/messages')
  @ApiOperation({ summary: 'List channel messages (cursor paginated)' })
  list(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
    @Query() pagination: CursorPaginationDto,
  ) {
    return this.messages.listByChannel(channelId, user.sub, pagination);
  }

  /**
   * POST /channels/:channelId/messages
   * Body: CreateMessageDto { content, parentId?, attachments? }
   * 201 -> Message (also emits message.created over WS)
   */
  @Post('channels/:channelId/messages')
  @ApiOperation({ summary: 'Send a message in a channel' })
  create(
    @CurrentUser() user: JwtPayload,
    @Param('channelId') channelId: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messages.create(channelId, user.sub, dto);
  }

  /**
   * GET /messages/:messageId/thread — replies for a threaded conversation.
   */
  @Get('messages/:messageId/thread')
  @ApiOperation({ summary: 'Get thread replies for a message' })
  thread(@CurrentUser() user: JwtPayload, @Param('messageId') messageId: string) {
    return this.messages.listThread(messageId, user.sub);
  }

  /**
   * PATCH /messages/:messageId — author only.
   */
  @Patch('messages/:messageId')
  @ApiOperation({ summary: 'Edit a message' })
  update(
    @CurrentUser() user: JwtPayload,
    @Param('messageId') messageId: string,
    @Body() dto: UpdateMessageDto,
  ) {
    return this.messages.update(messageId, user.sub, dto);
  }

  /**
   * DELETE /messages/:messageId — soft delete, author only.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('messages/:messageId')
  @ApiOperation({ summary: 'Soft-delete a message' })
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('messageId') messageId: string,
  ): Promise<void> {
    await this.messages.remove(messageId, user.sub);
  }
}
