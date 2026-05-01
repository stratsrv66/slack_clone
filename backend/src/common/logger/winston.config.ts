import { utilities as nestUtils } from 'nest-winston';
import * as winston from 'winston';

// Winston configuration: JSON in production for log shippers, pretty in dev.
const isProd = process.env.NODE_ENV === 'production';

export const winstonConfig: winston.LoggerOptions = {
  level: process.env.LOG_LEVEL ?? 'info',
  format: isProd
    ? winston.format.combine(winston.format.timestamp(), winston.format.json())
    : winston.format.combine(
        winston.format.timestamp(),
        winston.format.ms(),
        nestUtils.format.nestLike('SlackClone', { prettyPrint: true, colors: true }),
      ),
  transports: [new winston.transports.Console()],
};
