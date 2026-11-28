import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { TooManyRequestsException } from './too-many-requests.exception.js';

// Every error leaves the API as `{ message: string | string[] }`
// (see "API conventions" in CAPABILITY-MAP.md).
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const message =
        typeof body === 'object' && body !== null && 'message' in body
          ? body.message
          : body;
      if (exception instanceof TooManyRequestsException) {
        res.setHeader('Retry-After', String(exception.retryAfterSeconds));
      }
      res.status(exception.getStatus()).json({ message });
      return;
    }

    // Unknown errors: log the details, never leak them to the client.
    this.logger.error(exception);
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: 'Internal server error' });
  }
}
