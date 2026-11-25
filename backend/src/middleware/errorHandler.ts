import { Request, Response, NextFunction } from 'express';
import { ApiErrorCode, ApiResponse } from '@dream-byte/shared';
import { AppError } from '../errors/AppError.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface ErrorWithStatus extends Error {
  status?: number;
  type?: string;
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId;
  const timestamp = new Date().toISOString();

  let statusCode = 500;
  let code: ApiErrorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected internal server error occurred.';
  let details: unknown = undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if ((err as ErrorWithStatus).type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Malformed JSON request body.';
    details = [];
  } else if ((err as ErrorWithStatus).type === 'entity.too.large') {
    statusCode = 413;
    code = 'VALIDATION_ERROR';
    message = 'Request payload exceeds the maximum allowed size.';
    details = [];
  } else if (err.message === 'CORS_ORIGIN_NOT_ALLOWED') {
    statusCode = 403;
    code = 'PERMISSION_DENIED';
    message = 'Origin is not allowed by CORS policy.';
  } else if (env.NODE_ENV !== 'production') {
    message = err.message || message;
  }

  if (statusCode >= 500) {
    logger.error(
      {
        requestId,
        method: req.method,
        path: req.path,
        errName: err.name,
        errMessage: err.message,
        stack: env.NODE_ENV === 'production' ? undefined : err.stack,
      },
      'Unhandled server error'
    );
  }

  const response: ApiResponse = {
    success: false,
    message,
    error: {
      code,
      ...(details !== undefined ? { details } : {}),
    },
    meta: {
      requestId,
      timestamp,
    },
  };

  res.status(statusCode).json(response);
}
