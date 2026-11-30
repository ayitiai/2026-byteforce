import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';

interface ExceptionBody {
  message?: unknown;
  error?: unknown;
  code?: unknown;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse() as string | ExceptionBody;
      const message =
        typeof body === 'string' ? body : ((body?.message ?? exception.message) as unknown);
      const error =
        typeof body === 'string' ? undefined : ((body?.error ?? undefined) as unknown);
      const code = typeof body === 'string' ? undefined : body?.code;

      response.status(status).json({
        statusCode: status,
        message,
        error,
        ...(typeof code === 'string' ? { code } : {}),
        timestamp: new Date().toISOString(),
        path: request.path,
      });
      return;
    }

    const headerRequestId = request.headers['x-request-id'];
    const correlationId =
      typeof headerRequestId === 'string' ? headerRequestId : randomUUID();
    const exceptionType = exception instanceof Error ? exception.constructor.name : 'UnknownException';
    this.logger.error(
      `Unhandled exception on ${request.method} ${request.path} (correlationId: ${correlationId}, type: ${exceptionType})`,
    );

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      correlationId,
      timestamp: new Date().toISOString(),
      path: request.path,
    });
  }
}
