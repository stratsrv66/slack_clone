import { Global, Module, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';

import { AppConfig } from '../../config/configuration';
import { RedisService } from './redis.service';
import { REDIS_CLIENT, REDIS_PUB, REDIS_SUB } from './redis.tokens';

const buildOptions = (config: ConfigService<AppConfig, true>): RedisOptions => ({
  host: config.get('redis.host', { infer: true }),
  port: config.get('redis.port', { infer: true }),
  password: config.get('redis.password', { infer: true }) || undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
});

const redisProviders: Provider[] = [
  {
    provide: REDIS_CLIENT,
    inject: [ConfigService],
    useFactory: (cs: ConfigService<AppConfig, true>) => new Redis(buildOptions(cs)),
  },
  {
    provide: REDIS_PUB,
    inject: [ConfigService],
    useFactory: (cs: ConfigService<AppConfig, true>) => new Redis(buildOptions(cs)),
  },
  {
    provide: REDIS_SUB,
    inject: [ConfigService],
    useFactory: (cs: ConfigService<AppConfig, true>) => new Redis(buildOptions(cs)),
  },
];

@Global()
@Module({
  providers: [...redisProviders, RedisService],
  exports: [...redisProviders, RedisService],
})
export class RedisModule {}
