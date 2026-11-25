import { AuthenticatedActor, SensitivePermission, UserRole } from '@dream-byte/shared';
import {
  AuthenticationRequiredError,
  MfaRequiredError,
} from '../errors/AppError.js';

export const PRIVILEGED_MFA_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'SUPER_ADMIN',
  'FINANCE',
  'HR',
]);

export const MFA_GATED_SENSITIVE_PERMISSIONS: ReadonlySet<SensitivePermission> =
  new Set<SensitivePermission>([
    'admin:manage_roles',
    'admin:assign_roles',
    'admin:view_history',
    'finance:reverse_payment',
    'finance:void_invoice',
    'hr:view_compensation',
    'hr:update_compensation',
    'hr:view_confidential_notes',
  ]);

export function requiresMfaVerification(actor: AuthenticatedActor): boolean {
  if (actor.user.mfaEnabled && actor.session.assuranceLevel !== 'MFA_VERIFIED') {
    return true;
  }
  return false;
}

export function assertMfaSatisfiedForPrivilegedAction(
  actor: AuthenticatedActor | undefined,
  sensitivePermission?: SensitivePermission
): void {
  if (!actor) {
    throw new AuthenticationRequiredError();
  }

  const isVerified = actor.session.assuranceLevel === 'MFA_VERIFIED';

  if (actor.user.mfaEnabled && !isVerified) {
    throw new MfaRequiredError();
  }

  if (
    sensitivePermission &&
    MFA_GATED_SENSITIVE_PERMISSIONS.has(sensitivePermission) &&
    PRIVILEGED_MFA_ROLES.has(actor.user.primaryRole) &&
    actor.user.mfaEnabled &&
    !isVerified
  ) {
    throw new MfaRequiredError(
      `Sensitive action '${sensitivePermission}' requires MFA verification.`
    );
  }
}
