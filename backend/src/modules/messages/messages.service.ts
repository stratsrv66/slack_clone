import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';

// Sélection commune pour toujours inclure l'auteur (id, username, displayName, avatarUrl)
// dans les messages renvoyés par l'API et émis sur le WebSocket.
const messageWithAuthorInclude = {
  author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
  attachments: true,
} as const;
type MessageWithAuthor = Prisma.MessageGetPayload<{ include: typeof messageWithAuthorInclude }>;

import { PrismaService } from '../prisma/prisma.service';
import { ChannelsService } from '../channels/channels.service';
import { CursorPage, CursorPaginationDto } from '../../common/dto/pagination.dto';
import { decodeCursor, encodeCursor } from '../../common/utils/cursor';

import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import {
  MESSAGE_EVENTS,
  MessageCreatedPayload,
  MessageDeletedPayload,
  MessageUpdatedPayload,
} from './events/message.events';

const MENTION_REGEX = /(?:^|\s)@([a-zA-Z0-9_.-]{3,32})/g;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: ChannelsService,
    private readonly events: EventEmitter2,
  ) {}

  // Send a message in a channel (or threaded reply when parentId is set).
  // Emits message.created for the realtime gateway and notifications.
  async create(channelId: string, authorId: string, dto: CreateMessageDto): Promise<MessageWithAuthor> {
    await this.channels.assertMember(channelId, authorId);

    if (dto.parentId) {
      const parent = await this.prisma.message.findFirst({
        where: { id: dto.parentId, channelId, deletedAt: null },
        select: { id: true },
      });
      if (!parent) throw new NotFoundException('Parent message not found');
    }

    const mentionedUsernames = extractMentions(dto.content);
    const mentionedUsers = mentionedUsernames.length
      ? await this.prisma.user.findMany({
          where: { username: { in: mentionedUsernames }, deletedAt: null },
          select: { id: true },
        })
      : [];

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          channelId,
          authorId,
          content: dto.content,
          parentId: dto.parentId,
          attachments: dto.attachments?.length
            ? { create: dto.attachments }
            : undefined,
          mentions: mentionedUsers.length
            ? { create: mentionedUsers.map((u) => ({ userId: u.id })) }
            : undefined,
        },
        include: messageWithAuthorInclude,
      });
      return created;
    });

    const payload: MessageCreatedPayload = {
      message,
      mentionUserIds: mentionedUsers.map((u) => u.id),
    };
    this.events.emit(MESSAGE_EVENTS.CREATED, payload);

    return message;
  }

  // Update message content. Author only. Sets editedAt.
  async update(messageId: string, userId: string, dto: UpdateMessageDto): Promise<MessageWithAuthor> {
    const existing = await this.prisma.message.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Message not found');
    if (existing.authorId !== userId) throw new ForbiddenException('Cannot edit others\' messages');

    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: { content: dto.content, editedAt: new Date() },
      include: messageWithAuthorInclude,
    });

    const payload: MessageUpdatedPayload = { message: updated };
    this.events.emit(MESSAGE_EVENTS.UPDATED, payload);
    return updated;
  }

  // Soft-delete. Author only.
  async remove(messageId: string, userId: string): Promise<void> {
    const existing = await this.prisma.message.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Message not found');
    if (existing.authorId !== userId) throw new ForbiddenException('Cannot delete others\' messages');

    await this.prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
    });

    const payload: MessageDeletedPayload = { messageId, channelId: existing.channelId };
    this.events.emit(MESSAGE_EVENTS.DELETED, payload);
  }

  // Cursor pagination over a channel feed (top-level messages only).
  // Returns most-recent-first; cursor encodes (createdAt, id).
  async listByChannel(
    channelId: string,
    userId: string,
    pagination: CursorPaginationDto,
  ): Promise<CursorPage<MessageWithAuthor>> {
    await this.channels.assertMember(channelId, userId);

    const limit = pagination.limit ?? 30;
    const where: Prisma.MessageWhereInput = {
      channelId,
      parentId: null,
      deletedAt: null,
    };

    if (pagination.cursor) {
      const decoded = decodeCursor(pagination.cursor);
      if (decoded) {
        // (createdAt, id) lexicographic — strict less-than for stable pagination.
        where.OR = [
          { createdAt: { lt: decoded.createdAt } },
          { createdAt: decoded.createdAt, id: { lt: decoded.id } },
        ];
      }
    }

    const items = await this.prisma.message.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: messageWithAuthorInclude,
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const last = page[page.length - 1];
    const nextCursor = hasMore && last ? encodeCursor(last.createdAt, last.id) : null;

    return { items: page, nextCursor, hasMore };
  }

  // Replies for a thread (top-down, oldest-first).
  async listThread(messageId: string, userId: string) {
    const root = await this.prisma.message.findFirst({
      where: { id: messageId, deletedAt: null },
      select: { id: true, channelId: true },
    });
    if (!root) throw new NotFoundException('Message not found');

    await this.channels.assertMember(root.channelId, userId);

    return this.prisma.message.findMany({
      where: { parentId: messageId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        attachments: true,
      },
    });
  }
}

// Extract @username tokens from message content.
function extractMentions(content: string): string[] {
  const set = new Set<string>();
  for (const match of content.matchAll(MENTION_REGEX)) {
    if (match[1]) set.add(match[1]);
  }
  return [...set];
}
