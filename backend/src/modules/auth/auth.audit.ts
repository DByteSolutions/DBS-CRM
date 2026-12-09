import { ClientSession, Types } from 'mongoose';
import {
  AuditAction,
  recordAuditEvent,
  RecordAuditParams,
} from '../audit/audit.service.js';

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
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET'
  | 'MFA_REQUIRED_DENIED'
  | 'MFA_ENROLLMENT_STARTED'
  | 'MFA_ENROLLED'
  | 'MFA_VERIFIED'
  | 'MFA_FAILED'
  | 'INITIAL_ADMIN_BOOTSTRAPPED'
  | 'INITIAL_ADMIN_TOKEN_REISSUED'
  | 'PRIVILEGED_ACCESS_DENIED'
  | 'INVITATION_RESENT'
  | 'ACCESS_REQUEST_CREATED'
  | 'ACCESS_REQUEST_APPROVED'
  | 'ACCESS_REQUEST_REJECTED'
  | 'ACCESS_REQUEST_CHANGES_REQUESTED';

export interface RecordSecurityAuditParams {
  actorUserId?: Types.ObjectId | string | null;
  actorEmployeeId?: Types.ObjectId | string | null;
  action: SecurityAuditAction | AuditAction;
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
  return recordAuditEvent(
    {
      actorUserId: params.actorUserId,
      actorEmployeeId: params.actorEmployeeId,
      module: 'auth',
      action: params.action,
      targetResource: params.targetResource,
      targetId: params.targetId,
      requestId: params.requestId,
      primaryRole: params.primaryRole,
      roleIds: params.roleIds,
      ipAddress: params.ipAddress,
      metadata: params.metadata,
      outcome: params.action.includes('FAILED') || params.action.includes('DENIED')
        ? 'FAILURE'
        : 'SUCCESS',
    },
    dbSession
  );
}
