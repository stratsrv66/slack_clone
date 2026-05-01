import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

import { REDIS_CLIENT, REDIS_PUB, REDIS_SUB } from './redis.tokens';

// Thin convenience wrapper around the shared Redis clients.
// Exposes typed cache helpers and pub/sub channel helpers.
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(
    @Inject(REDIS_CLIENT) public readonly client: Redis,
    @Inject(REDIS_PUB) public readonly pub: Redis,
    @Inject(REDIS_SUB) public readonly sub: Redis,
  ) {}

  // Get a JSON-serialized value with TTL fallback.
  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  // Set a JSON value with optional TTL (seconds).
  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const payload = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, payload, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, payload);
    }
  }

  async del(key: string | string[]): Promise<void> {
    const keys = Array.isArray(key) ? key : [key];
    if (keys.length) await this.client.del(...keys);
  }

  // Pattern-based invalidation. Use sparingly — KEYS is O(N).
  async invalidatePattern(pattern: string): Promise<void> {
    const stream = this.client.scanStream({ match: pattern, count: 100 });
    const keys: string[] = [];
    for await (const batch of stream) {
      keys.push(...(batch as string[]));
    }
    if (keys.length) await this.client.del(...keys);
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    await this.pub.publish(channel, JSON.stringify(payload));
  }

  async onModuleDestroy(): Promise<void> {
    try {
      this.client.disconnect();
      this.pub.disconnect();
      this.sub.disconnect();
    } catch (e) {
      this.logger.warn(`Error disconnecting Redis: ${(e as Error).message}`);
    }
  }
}
