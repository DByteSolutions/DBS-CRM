import { Request, Response, NextFunction } from 'express';
import {
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  SensitivePermission,
} from '@dream-byte/shared';
import {
  AuthenticationRequiredError,
  PermissionDeniedError,
} from '../errors/AppError.js';

/**
 * Default-deny authentication and authorization boundary contracts.
 * All guards fail closed when req.actor is absent or lacks explicit grants.
 * Full DB-backed session & role evaluation will be wired in Step 3.4+.
 */

export function authenticateSession(req: Request, _res: Response, next: NextFunction): void {
  if (!req.actor || !req.actor.user || req.actor.user.status !== 'ACTIVE') {
    next(new AuthenticationRequiredError());
    return;
  }
  next();
}

export function authorizeModule(moduleId: PermissionModuleId, action: PermissionAction) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.actor) {
      next(new AuthenticationRequiredError());
      return;
    }

    const grant = req.actor.effectiveGrants.modules[moduleId];
    if (!grant || !grant.actions.includes(action)) {
      next(
        new PermissionDeniedError(
          `Missing required '${action}' permission for module '${moduleId}'.`
        )
      );
      return;
    }

    next();
  };
}

export function enforceResourceScope(
  moduleId: PermissionModuleId,
  minimumScope: PermissionScope = 'own'
) {
  const scopeRank: Record<PermissionScope, number> = {
    own: 1,
    assigned: 2,
    team: 3,
    all: 4,
  };

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.actor) {
      next(new AuthenticationRequiredError());
      return;
    }

    const grant = req.actor.effectiveGrants.modules[moduleId];
    if (!grant || scopeRank[grant.scope] < scopeRank[minimumScope]) {
      next(
        new PermissionDeniedError(
          `Insufficient data scope for module '${moduleId}'.`
        )
      );
      return;
    }

    next();
  };
}

export function authorizeSensitiveAction(permission: SensitivePermission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.actor) {
      next(new AuthenticationRequiredError());
      return;
    }

    if (!req.actor.effectiveGrants.sensitiveGrants.includes(permission)) {
      next(
        new PermissionDeniedError(
          `Missing explicit sensitive grant '${permission}'.`
        )
      );
      return;
    }

    next();
  };
}

/**
 * Non-negotiable Private Chat boundary:
 * No role—including SUPER_ADMIN—receives implicit access to conversations.
 * Membership must be verified explicitly against conversation_members in DB.
 */
export function requireConversationMembership(
  isMemberResolver?: (employeeId: string, conversationId: string) => Promise<boolean>
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.actor) {
      next(new AuthenticationRequiredError());
      return;
    }

    const conversationId = req.params.conversationId || req.params.id;
    if (!conversationId || !isMemberResolver) {
      next(
        new PermissionDeniedError(
          'Conversation membership verification is required.'
        )
      );
      return;
    }

    const isMember = await isMemberResolver(req.actor.employee.id, conversationId);
    if (!isMember) {
      next(new PermissionDeniedError('You are not a member of this conversation.'));
      return;
    }

    next();
  };
}
