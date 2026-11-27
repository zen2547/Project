import { HttpException, HttpStatus } from '@nestjs/common';

/** 429 with a `Retry-After` (seconds), which GlobalExceptionFilter sends as a header. */
export class TooManyRequestsException extends HttpException {
  constructor(
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}
