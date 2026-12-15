import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  MongoError,
  MongoNetworkError,
  MongoServerSelectionError,
  MongoOperationTimeoutError,
} from 'mongodb';
import { Error as MongooseError, mongo } from 'mongoose';

// Mongoose and the direct MongoDB dependency can use separate driver versions.
@Catch(
  MongoError,
  mongo.MongoError,
  MongooseError.CastError,
  MongooseError.ValidationError,
  MongooseError.MongooseServerSelectionError,
  MongooseError.VersionError,
)
export class MongoExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(MongoExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Database operation failed.';

    if (exception instanceof MongooseError.CastError) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Invalid database value.';
    } else if (exception instanceof MongooseError.ValidationError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = 'Invalid database document.';
    } else if (exception instanceof MongooseError.VersionError) {
      status = HttpStatus.CONFLICT;
      message = 'The record was modified. Refresh its current state.';
    } else if (
      (exception instanceof MongoError ||
        exception instanceof mongo.MongoError) &&
      exception.code === 11000
    ) {
      status = HttpStatus.CONFLICT;
      message = 'A conflicting record already exists.';
    } else if (
      exception instanceof MongooseError.MongooseServerSelectionError ||
      exception instanceof MongoNetworkError ||
      exception instanceof mongo.MongoNetworkError ||
      exception instanceof MongoServerSelectionError ||
      exception instanceof mongo.MongoServerSelectionError ||
      exception instanceof MongoOperationTimeoutError ||
      exception instanceof mongo.MongoOperationTimeoutError
    ) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      message = 'Database temporarily unavailable.';
    }

    // Never log raw database messages, documents, connection strings or tokens.
    if (status >= 500)
      this.logger.error(`Database request failed (HTTP ${status}).`);
    if (response.headersSent) {
      response.end();
      return;
    }
    response
      .status(status)
      .json({
        statusCode: status,
        message,
        timestamp: new Date().toISOString(),
      });
  }
}
