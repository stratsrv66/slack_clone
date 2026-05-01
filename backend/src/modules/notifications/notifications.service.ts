import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationType } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import {
  NOTIFICATION_JOB,
  QUEUE_NOTIFICATIONS,
} from '../queue/queue.constants';
import {
  MESSAGE_EVENTS,
  MessageCreatedPayload,
} from '../messages/events/message.events';

const unreadKey = (userId: string, channelId: string) => `unread:${userId}:${channelId}`;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
    @InjectQueue(QUEUE_NOTIFICATIONS) private readonly queue: Queue,
  ) {}

  // Bridge between event emitter and the BullMQ queue.
  // Heavy work (mention fan-out, push delivery) happens in workers.
  @OnEvent(MESSAGE_EVENTS.CREATED)
  async onMessageCreated(payload: MessageCreatedPayload): Promise<void> {
    if (payload.mentionUserIds.length > 0) {
      await this.queue.add(NOTIFICATION_JOB.PROCESS_MENTIONS, {
        messageId: payload.message.id,
        channelId: payload.message.channelId,
        authorId: payload.message.authorId,
        recipients: payload.mentionUserIds,
      });
    }

    // Bump unread counts for all channel members except the author.
    const members = await this.prisma.channelMember.findMany({
      where: { channelId: payload.message.channelId, userId: { not: payload.message.authorId } },
      select: { userId: true },
    });
    await Promise.all(
      members.map((m) => this.redis.client.incr(unreadKey(m.userId, payload.message.channelId))),
    );
  }

  // Persist a notification + push it through the WS gateway.
  async createMention(args: {
    recipientId: string;
    workspaceId: string | null;
    channelId: string;
    messageId: string;
    authorId: string;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        recipientId: args.recipientId,
        workspaceId: args.workspaceId,
        channelId: args.channelId,
        messageId: args.messageId,
        type: NotificationType.MENTION,
        payload: {
          channelId: args.channelId,
          messageId: args.messageId,
          authorId: args.authorId,
        },
      },
    });

    this.events.emit('notification.created', {
      recipientId: args.recipientId,
      notification,
    });

    return notification;
  }

  // Read latest notifications for a user.
  async listForUser(userId: string, take = 30) {
    return this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async markAllRead(userId: string): Promise<{ count: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { recipientId: userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { count: result.count };
  }

  // Read & reset unread counts via Redis (fast path; channel feed is hot).
  async getUnreadCounts(userId: string): Promise<Record<string, number>> {
    const stream = this.redis.client.scanStream({ match: `unread:${userId}:*`, count: 100 });
    const out: Record<string, number> = {};
    for await (const batch of stream) {
      for (const key of batch as string[]) {
        const [, , channelId] = key.split(':');
        const value = await this.redis.client.get(key);
        out[channelId] = Number(value ?? 0);
      }
    }
    return out;
  }

  async markChannelRead(userId: string, channelId: string): Promise<void> {
    await this.redis.del(unreadKey(userId, channelId));
    const lastMessage = await this.prisma.message.findFirst({
      where: { channelId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (lastMessage) {
      await this.prisma.channelMember.updateMany({
        where: { channelId, userId },
        data: { lastReadMessageId: lastMessage.id },
      });
    }
  }
}
