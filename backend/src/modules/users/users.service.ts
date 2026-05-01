import { Injectable, NotFoundException } from '@nestjs/common';
import { PresenceStatus, User } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { UpdateUserDto } from './dto/update-user.dto';

const USER_CACHE_TTL = 60; // seconds
const userCacheKey = (id: string) => `user:${id}`;

// Strip sensitive fields from User. Used for any external response.
export type SafeUser = Omit<User, 'passwordHash'>;
const safeSelect = {
  id: true,
  email: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  bio: true,
  presence: true,
  lastSeenAt: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  // Read user by id, cache-through.
  async findById(id: string): Promise<SafeUser> {
    const cached = await this.redis.getJson<SafeUser>(userCacheKey(id));
    if (cached) return cached;

    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: safeSelect,
    });
    if (!user) throw new NotFoundException('User not found');

    await this.redis.setJson(userCacheKey(id), user, USER_CACHE_TTL);
    return user as SafeUser;
  }

  async update(id: string, dto: UpdateUserDto): Promise<SafeUser> {
    const user = await this.prisma.user.update({
      where: { id },
      data: dto,
      select: safeSelect,
    });
    await this.redis.del(userCacheKey(id));
    return user as SafeUser;
  }

  // Soft-delete user (own account).
  async deleteSelf(id: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.redis.del(userCacheKey(id));
  }

  // Update presence status. Called by realtime gateway on connect/disconnect.
  async setPresence(userId: string, presence: PresenceStatus): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { presence, lastSeenAt: new Date() },
    });
    await this.redis.del(userCacheKey(userId));
  }
}
