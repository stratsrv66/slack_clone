import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';
import {
  NOTIFICATION_JOB,
  QUEUE_NOTIFICATIONS,
} from '../queue/queue.constants';

interface MentionsJob {
  messageId: string;
  channelId: string;
  authorId: string;
  recipients: string[];
}

// BullMQ worker — fans out mentions outside the request path.
@Processor(QUEUE_NOTIFICATIONS)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {
    super();
  }

  async process(job: Job<MentionsJob>): Promise<void> {
    if (job.name !== NOTIFICATION_JOB.PROCESS_MENTIONS) return;

    const channel = await this.prisma.channel.findUnique({
      where: { id: job.data.channelId },
      select: { workspaceId: true },
    });
    if (!channel) return;

    for (const recipientId of job.data.recipients) {
      if (recipientId === job.data.authorId) continue;
      try {
        await this.notifications.createMention({
          recipientId,
          workspaceId: channel.workspaceId,
          channelId: job.data.channelId,
          messageId: job.data.messageId,
          authorId: job.data.authorId,
        });
      } catch (err) {
        this.logger.warn(`Failed mention -> ${recipientId}: ${(err as Error).message}`);
      }
    }
  }
}
