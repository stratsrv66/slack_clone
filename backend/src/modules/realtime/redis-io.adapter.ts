import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { INestApplicationContext, Logger } from '@nestjs/common';

import { AppConfig } from '../../config/configuration';

// Custom Socket.IO adapter that uses Redis pub/sub so events broadcast
// across all API instances. Mandatory for horizontal scaling.
export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connectToRedis(config: ConfigService<AppConfig, true>): Promise<void> {
    const opts = {
      host: config.get('redis.host', { infer: true }),
      port: config.get('redis.port', { infer: true }),
      password: config.get('redis.password', { infer: true }) || undefined,
    };
    const pubClient = new Redis(opts);
    const subClient = pubClient.duplicate();
    this.adapterConstructor = createAdapter(pubClient, subClient);
    this.logger.log('Socket.IO Redis adapter connected');
  }

  createIOServer(port: number, options?: ServerOptions) {
    const corsOrigin = process.env.APP_CORS_ORIGIN ?? '*';
    const server = super.createIOServer(port, {
      ...options,
      cors: { origin: corsOrigin, credentials: true },
    });
    if (this.adapterConstructor) server.adapter(this.adapterConstructor);
    return server;
  }
}
