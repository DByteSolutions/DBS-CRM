/**
 * Dream Byte Solutions — Shared Authentication & Request Context Contracts
 * Phase 3 — Step 3.2: Contracts for Future Session, Identity & Authorization
 */

import { UserRole, RoleId, EffectiveGrants } from './permissions';

export type AccountStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DEACTIVATED';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserAccount {
  id: string;
  email: string;
  primaryRole: UserRole;
  status: AccountStatus;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  lastLoginAt?: string;
  themePreference?: ThemePreference;
}

export interface EmployeeIdentity {
  id: string;
  employeeCode: string; // e.g. EMP-DBS-001
  fullName: string;
  workEmail: string;
  department: string;
  designation: string;
  employmentStatus: 'Active' | 'Probation' | 'Notice Period' | 'Inactive' | 'Exited';
  avatarUrl?: string;
}

export interface ActiveRoleAssignment {
  roleId: RoleId;
  roleName: string;
  isSystem: boolean;
  assignedAt: string;
}

export interface SessionPrincipal {
  userId: string;
  employeeId: string;
  email: string;
  primaryRole: UserRole;
  roleIds: RoleId[];
}

export type AuthAssuranceLevel =
  | 'PASSWORD'
  | 'MFA_ENROLLMENT_ONLY'
  | 'MFA_VERIFIED';

export interface SessionContext {
  sessionId: string;
  issuedAt: string;
  expiresAt: string;
  idleExpiresAt: string;
  assuranceLevel?: AuthAssuranceLevel;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthenticatedActor {
  user: UserAccount;
  employee: EmployeeIdentity;
  roleAssignments: ActiveRoleAssignment[];
  effectiveGrants: EffectiveGrants;
  session: SessionContext;
}

export interface RequestContext {
  requestId: string;
  receivedAt: string;
  method: string;
  path: string;
  ipAddress?: string;
  actor?: AuthenticatedActor;
}
