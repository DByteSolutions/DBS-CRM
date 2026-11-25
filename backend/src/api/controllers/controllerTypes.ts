import { NextFunction, Request, Response } from 'express';
import { AuthenticatedActor } from '@dream-byte/shared';
import { AuthenticationRequiredError } from '../../errors/AppError.js';

export type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

/**
 * Wraps an async Express controller handler so any rejected promise
 * is forwarded directly to the centralized error middleware.
 */
export function asyncHandler(fn: AsyncRequestHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Returns the verified server-side actor attached by authentication middleware.
 * Never trusts client-supplied headers (such as x-role or x-user-id).
 */
export function getTrustedActor(req: Request): AuthenticatedActor {
  if (!req.actor || !req.actor.user || req.actor.user.status !== 'ACTIVE') {
    throw new AuthenticationRequiredError(
      'Authenticated active user context is required.'
    );
  }
  return req.actor;
}
