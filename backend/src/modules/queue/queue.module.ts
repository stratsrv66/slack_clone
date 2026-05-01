import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';

import { AppConfig } from '../../config/configuration';
import { QUEUE_NOTIFICATIONS } from './queue.constants';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cs: ConfigService<AppConfig, true>) => ({
        connection: {
          host: cs.get('redis.host', { infer: true }),
          port: cs.get('redis.port', { infer: true }),
          password: cs.get('redis.password', { infer: true }) || undefined,
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: { age: 3600, count: 1000 },
          removeOnFail: { age: 24 * 3600 },
        },
      }),
    }),
    BullModule.registerQueue({ name: QUEUE_NOTIFICATIONS }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
