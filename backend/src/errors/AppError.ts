import { ApiErrorCode } from '@dream-byte/shared';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number,
    code: ApiErrorCode,
    details?: unknown,
    isOperational = true
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, new.target);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed.', details: unknown = []) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class AuthenticationRequiredError extends AppError {
  constructor(message = 'Authentication is required to access this resource.') {
    super(message, 401, 'AUTHENTICATION_REQUIRED');
  }
}

export class PermissionDeniedError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message, 403, 'PERMISSION_DENIED');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message = 'The request conflicts with the current resource state.', details?: unknown) {
    super(message, 409, 'CONFLICT', details);
  }
}

export class DuplicateResourceError extends AppError {
  constructor(message = 'A resource with the same unique identifier already exists.', details?: unknown) {
    super(message, 409, 'DUPLICATE_RESOURCE', details);
  }
}

export class InvalidStateTransitionError extends AppError {
  constructor(message = 'The requested lifecycle state transition is not permitted.', details?: unknown) {
    super(message, 422, 'INVALID_STATE_TRANSITION', details);
  }
}

export class AccountLockedError extends AppError {
  constructor(
    message = 'Account temporarily locked due to excessive failed attempts. Try again later.',
    details?: unknown
  ) {
    super(message, 423, 'ACCOUNT_LOCKED', details);
  }
}

export class CsrfInvalidError extends AppError {
  constructor(message = 'CSRF validation failed.') {
    super(message, 403, 'CSRF_INVALID');
  }
}

export class MfaRequiredError extends AppError {
  constructor(message = 'Multi-factor authentication verification is required for this operation.') {
    super(message, 403, 'MFA_REQUIRED');
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message = 'Unsupported Content-Type media type.') {
    super(message, 415, 'UNSUPPORTED_MEDIA_TYPE');
  }
}

export class RateLimitExceededError extends AppError {
  constructor(message = 'Too many requests. Please try again later.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

export class UnsupportedOperationError extends AppError {
  constructor(message = 'This operation is not supported.') {
    super(message, 501, 'UNSUPPORTED_OPERATION');
  }
}

export class InternalServerError extends AppError {
  constructor(message = 'An unexpected internal server error occurred.') {
    super(message, 500, 'INTERNAL_SERVER_ERROR', undefined, false);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service is temporarily unavailable.') {
    super(message, 503, 'SERVICE_UNAVAILABLE');
  }
}
