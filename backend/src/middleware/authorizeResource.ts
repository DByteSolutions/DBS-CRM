import { NextFunction, Request, Response } from 'express';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  AuthenticationRequiredError,
  NotFoundError,
  PermissionDeniedError,
} from '../errors/AppError.js';

export type ResourceLoader<T> = (req: Request) => Promise<T | null>;
export type ResourcePolicyEvaluator<T> = (
  actor: AuthenticatedActor,
  resource: T,
  req: Request
) => Promise<boolean> | boolean;

export function authorizeResource<T>(
  loadResource: ResourceLoader<T>,
  evaluatePolicy: ResourcePolicyEvaluator<T>,
  notFoundMessage = 'Requested resource was not found.'
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.actor) {
        next(new AuthenticationRequiredError());
        return;
      }

      const resource = await loadResource(req);
      if (!resource) {
        next(new NotFoundError(notFoundMessage));
        return;
      }

      const allowed = await evaluatePolicy(req.actor, resource, req);
      if (!allowed) {
        next(
          new PermissionDeniedError(
            'You do not have resource-level permission to access this record.'
          )
        );
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
