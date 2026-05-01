import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

// Global exception filter — normalizes any thrown error to a stable JSON envelope.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let code = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') message = res;
      else if (typeof res === 'object' && res !== null) {
        const r = res as { message?: string | string[]; error?: string };
        message = r.message ?? exception.message;
        code = (r.error ?? code).toString().toUpperCase().replace(/\s+/g, '_');
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      ({ status, message, code } = mapPrismaError(exception));
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled error: ${exception.message}`, exception.stack);
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      code,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}

// Map common Prisma error codes to HTTP responses.
function mapPrismaError(e: Prisma.PrismaClientKnownRequestError) {
  switch (e.code) {
    case 'P2002':
      return { status: HttpStatus.CONFLICT, message: 'Resource already exists', code: 'CONFLICT' };
    case 'P2025':
      return { status: HttpStatus.NOT_FOUND, message: 'Resource not found', code: 'NOT_FOUND' };
    case 'P2003':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Foreign key constraint failed',
        code: 'BAD_REQUEST',
      };
    default:
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Database request error',
        code: 'DB_ERROR',
      };
  }
}
