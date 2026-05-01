import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { SearchMessagesDto } from './dto/search-messages.dto';

export interface SearchResultRow {
  id: string;
  channelId: string;
  authorId: string;
  content: string;
  createdAt: Date;
  rank: number;
}

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Full-text search messages, scoped to channels the user is allowed to see.
   * Uses PostgreSQL ts_vector + ts_query with rank ordering.
   *
   * Query strings are normalized to a websearch_to_tsquery() input.
   */
  async searchMessages(userId: string, dto: SearchMessagesDto): Promise<SearchResultRow[]> {
    const limit = Math.min(dto.limit ?? 20, 100);
    const term = dto.query.trim();
    if (!term) return [];

    const channelIds = await this.allowedChannelIds(userId, dto.workspaceId);
    if (channelIds.length === 0) return [];

    // websearch_to_tsquery accepts user input directly (handles quoted phrases, OR/-).
    return this.prisma.$queryRaw<SearchResultRow[]>`
      SELECT
        m.id,
        m."channelId",
        m."authorId",
        m.content,
        m."createdAt",
        ts_rank(to_tsvector('simple', m.content), websearch_to_tsquery('simple', ${term})) AS rank
      FROM "Message" m
      WHERE
        m."deletedAt" IS NULL
        AND m."channelId" IN (${Prisma.join(channelIds)})
        AND to_tsvector('simple', m.content) @@ websearch_to_tsquery('simple', ${term})
      ORDER BY rank DESC, m."createdAt" DESC
      LIMIT ${limit};
    `;
  }

  // Channels the caller can search across (PUBLIC in workspace + own private memberships).
  private async allowedChannelIds(userId: string, workspaceId?: string): Promise<string[]> {
    const channels = await this.prisma.channel.findMany({
      where: {
        deletedAt: null,
        workspaceId: workspaceId ?? undefined,
        OR: [
          { type: 'PUBLIC', workspace: { memberships: { some: { userId } } } },
          { members: { some: { userId } } },
        ],
      },
      select: { id: true },
    });
    return channels.map((c) => c.id);
  }
}
