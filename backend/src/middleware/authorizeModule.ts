import { NextFunction, Request, Response } from 'express';
import {
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  SensitivePermission,
} from '@dream-byte/shared';
import {
  assertModulePermission,
  assertSensitivePermission,
} from '../authorization/permissionEvaluator.js';
import { assertMfaSatisfiedForPrivilegedAction } from '../authorization/sensitivePermissions.js';
import { recordSecurityAuditEvent } from '../modules/auth/auth.audit.js';

export function requireModuleAccess(
  moduleId: PermissionModuleId,
  action: PermissionAction,
  minimumScope: PermissionScope = 'own'
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      assertModulePermission(req.actor, moduleId, action, minimumScope);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requirePermission = requireModuleAccess;

export function requireSensitivePermission(permission: SensitivePermission) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      assertSensitivePermission(req.actor, permission);
      assertMfaSatisfiedForPrivilegedAction(req.actor, permission);
      next();
    } catch (err) {
      if (req.actor) {
        await recordSecurityAuditEvent({
          actorUserId: req.actor.user.id,
          actorEmployeeId: req.actor.employee.id,
          action:
            err instanceof Error && err.name === 'MfaRequiredError'
              ? 'MFA_REQUIRED_DENIED'
              : 'PRIVILEGED_ACCESS_DENIED',
          targetResource: permission,
          requestId: req.requestId,
          primaryRole: req.actor.user.primaryRole,
          roleIds: req.actor.roleAssignments.map((r) => r.roleId),
          ipAddress: req.ip,
        });
      }
      next(err);
    }
  };
}
