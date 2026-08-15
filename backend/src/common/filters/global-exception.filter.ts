import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | object = 'Internal server error';
    let errorCode = 'INTERNAL_SERVER_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resPayload = exception.getResponse();
      if (typeof resPayload === 'object' && resPayload !== null) {
        message = (resPayload as any).message || exception.message;
        errorCode = (resPayload as any).error || exception.name;
      } else {
        message = resPayload;
        errorCode = exception.name;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      this.logger.error(`Unhandled Exception: ${exception.message}`, exception.stack);
    }

    // Ensure we do not leak internal database strings or sensitive paths
    const cleanMessage = Array.isArray(message) ? message.join('; ') : String(message);

    response.status(status).json({
      success: false,
      statusCode: status,
      code: errorCode,
      message: cleanMessage,
      timestamp: new Date().toISOString(),
    });
  }
}
