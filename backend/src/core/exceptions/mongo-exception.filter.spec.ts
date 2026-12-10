import { ArgumentsHost, Logger } from '@nestjs/common';
import { MongoNetworkError, MongoServerError } from 'mongodb';
import { Error as MongooseError, mongo } from 'mongoose';
import { MongoExceptionFilter } from './mongo-exception.filter';

describe('MongoExceptionFilter', () => {
  const privateValue = 'private-test-value';
  const filter = new MongoExceptionFilter();

  afterEach(() => jest.restoreAllMocks());

  it.each([
    [new MongoServerError({ code: 11000, message: privateValue }), 409],
    [new mongo.MongoServerError({ code: 11000, message: privateValue }), 409],
    [new MongooseError.CastError('ObjectId', privateValue, 'id'), 400],
    [new MongooseError.ValidationError(), 422],
    [new MongoNetworkError(privateValue), 503],
    [new mongo.MongoNetworkError(privateValue), 503],
    [new MongoServerError({ code: 13, message: privateValue }), 500],
  ])('returns a safe response for %s', (error, status) => {
    const logger = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const response = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const host = {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;
    filter.catch(error, host);
    expect(response.status).toHaveBeenCalledWith(status);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: status,
        message: expect.any(String),
        timestamp: expect.any(String),
      }),
    );
    expect(JSON.stringify(response.json.mock.calls)).not.toContain(
      privateValue,
    );
    expect(JSON.stringify(logger.mock.calls)).not.toContain(privateValue);
  });
});
