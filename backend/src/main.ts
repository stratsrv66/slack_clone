import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WinstonModule } from 'nest-winston';
import helmet from 'helmet';
import compression from 'compression';

import { AppModule } from './app.module';
import { winstonConfig } from './common/logger/winston.config';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { RedisIoAdapter } from './modules/realtime/redis-io.adapter';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from './config/configuration';

// Application bootstrap — composes the HTTP server, WS gateway, and global pipes/filters.
async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: WinstonModule.createLogger(winstonConfig),
    bufferLogs: true,
  });

  const config = app.get(ConfigService<AppConfig, true>);
  const port = config.get('app.port', { infer: true });
  const prefix = config.get('app.globalPrefix', { infer: true });
  const corsOrigin = config.get('app.corsOrigin', { infer: true });

  app.setGlobalPrefix(prefix);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableShutdownHooks();

  app.use(helmet());
  app.use(compression());
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  // WebSocket adapter with Redis pub/sub for horizontal scaling
  const ioAdapter = new RedisIoAdapter(app);
  await ioAdapter.connectToRedis(config);
  app.useWebSocketAdapter(ioAdapter);

  // Swagger OpenAPI
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Slack Clone API')
    .setDescription('Production-grade Slack-like backend')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${prefix}/docs`, app, document);

  await app.listen(port);
  Logger.log(`API ready on http://localhost:${port}/${prefix}`, 'Bootstrap');
}

void bootstrap();
