import { ClientSession, Types } from 'mongoose';
import { AuditLogModel } from '../../models/access/index.js';
import { logger } from '../../utils/logger.js';

export type SecurityAuditAction =
  | 'LOGIN_SUCCEEDED'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'LOGOUT_ALL'
  | 'SESSION_REVOKED'
  | 'SESSION_EXPIRED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_UNLOCKED'
  | 'ACCOUNT_PROVISIONED'
  | 'ACCOUNT_ACTIVATED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_REACTIVATED'
  | 'ACCOUNT_DEACTIVATED'
  | 'EMPLOYEE_IDENTITY_CREATED'
  | 'EMPLOYEE_DIRECTORY_UPDATED'
  | 'ROLE_CREATED'
  | 'ROLE_UPDATED'
  | 'ROLE_DUPLICATED'
  | 'ROLE_STATUS_CHANGED'
  | 'ROLE_PERMISSIONS_UPDATED'
  | 'ROLE_ASSIGNED'
  | 'ROLE_REVOKED'
  | 'PRIVILEGE_ESCALATION_DENIED'
  | 'PASSWORD_CHANGED'
  | 'MFA_REQUIRED_DENIED'
  | 'MFA_ENROLLMENT_STARTED'
  | 'MFA_ENROLLED'
  | 'MFA_VERIFIED'
  | 'MFA_FAILED'
  | 'INITIAL_ADMIN_BOOTSTRAPPED'
  | 'INITIAL_ADMIN_TOKEN_REISSUED'
  | 'PRIVILEGED_ACCESS_DENIED';

const FORBIDDEN_AUDIT_KEYS = new Set([
  'password',
  'passwordHash',
  'rawToken',
  'sessionToken',
  'sessionTokenHash',
  'csrfToken',
  'csrfTokenHash',
  'cookie',
  'cookies',
  'mfaSecret',
  'totpSecretEncrypted',
  'resetPasswordToken',
  'inviteToken',
]);

function sanitizeAuditMetadata(
  input?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!input) {
    return undefined;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    if (FORBIDDEN_AUDIT_KEYS.has(key)) {
      continue;
    }
    sanitized[key] = val;
  }
  return sanitized;
}

export interface RecordSecurityAuditParams {
  actorUserId?: Types.ObjectId | string | null;
  actorEmployeeId?: Types.ObjectId | string | null;
  action: SecurityAuditAction;
  targetResource: string;
  targetId?: string;
  requestId: string;
  primaryRole?: string;
  roleIds?: string[];
  ipAddress?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Writes a security-relevant authentication/authorization event to `audit_logs`.
 * Strips any accidental secret/token fields before persistence.
 */
export async function recordSecurityAuditEvent(
  params: RecordSecurityAuditParams,
  dbSession?: ClientSession
): Promise<boolean> {
  try {
    const actorUserObjId =
      params.actorUserId && Types.ObjectId.isValid(String(params.actorUserId))
        ? new Types.ObjectId(String(params.actorUserId))
        : null;

    const actorEmployeeObjId =
      params.actorEmployeeId && Types.ObjectId.isValid(String(params.actorEmployeeId))
        ? new Types.ObjectId(String(params.actorEmployeeId))
        : null;

    const doc = new AuditLogModel({
      actorUserId: actorUserObjId,
      actorEmployeeId: actorEmployeeObjId,
      module: 'auth',
      action: params.action,
      targetResource: params.targetResource,
      targetId: params.targetId,
      requestId: params.requestId || 'system',
      sanitizedChanges: sanitizeAuditMetadata(params.metadata),
      authorizedContext: {
        primaryRole: params.primaryRole ?? 'ANONYMOUS',
        roleIds: params.roleIds ?? [],
        ipAddress: params.ipAddress,
      },
    });

    await doc.save({ session: dbSession });
    return true;
  } catch (err) {
    logger.error(
      {
        requestId: params.requestId,
        action: params.action,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      },
      'Failed to persist security audit event'
    );
    return false;
  }
}
