import {
  AuthenticatedActor,
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_IDS,
  SensitivePermission,
} from '@dream-byte/shared';
import {
  AuthenticationRequiredError,
  PermissionDeniedError,
} from '../errors/AppError.js';

const SCOPE_RANK: Record<PermissionScope, number> = {
  own: 1,
  assigned: 2,
  team: 3,
  all: 4,
};

const VALID_MODULES = new Set<string>(PERMISSION_MODULE_IDS);
const VALID_ACTIONS = new Set<string>(PERMISSION_ACTIONS);

export function hasModulePermission(
  actor: AuthenticatedActor | undefined,
  moduleId: PermissionModuleId,
  action: PermissionAction,
  minimumScope: PermissionScope = 'own'
): boolean {
  if (!actor || actor.user.status !== 'ACTIVE') {
    return false;
  }

  if (!VALID_MODULES.has(moduleId) || !VALID_ACTIONS.has(action)) {
    return false;
  }

  const grant = actor.effectiveGrants.modules[moduleId];
  if (!grant) {
    return false;
  }

  if (!grant.actions.includes(action)) {
    return false;
  }

  return SCOPE_RANK[grant.scope] >= SCOPE_RANK[minimumScope];
}

export function assertModulePermission(
  actor: AuthenticatedActor | undefined,
  moduleId: PermissionModuleId,
  action: PermissionAction,
  minimumScope: PermissionScope = 'own'
): void {
  if (!actor) {
    throw new AuthenticationRequiredError();
  }

  if (!VALID_MODULES.has(moduleId) || !VALID_ACTIONS.has(action)) {
    throw new PermissionDeniedError('Unknown module or permission action.');
  }

  if (!hasModulePermission(actor, moduleId, action, minimumScope)) {
    throw new PermissionDeniedError(
      `Missing required '${action}' permission (scope >= '${minimumScope}') for module '${moduleId}'.`
    );
  }
}

export function hasSensitivePermission(
  actor: AuthenticatedActor | undefined,
  permission: SensitivePermission
): boolean {
  if (!actor || actor.user.status !== 'ACTIVE') {
    return false;
  }

  return actor.effectiveGrants.sensitiveGrants.includes(permission);
}

export function assertSensitivePermission(
  actor: AuthenticatedActor | undefined,
  permission: SensitivePermission
): void {
  if (!actor) {
    throw new AuthenticationRequiredError();
  }

  if (!hasSensitivePermission(actor, permission)) {
    throw new PermissionDeniedError(
      `Missing explicit sensitive grant '${permission}'.`
    );
  }
}
