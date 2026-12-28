import { Types } from 'mongoose';
import { AuthAssuranceLevel, AuthenticatedActor, UserRole } from '@dream-byte/shared';
import { env } from '../../config/env.js';
import {
  AccountLockedError,
  AuthenticationRequiredError,
  ConflictError,
  MfaRequiredError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import {
  EmployeeRoleAssignmentModel,
  RoleModel,
} from '../../models/access/index.js';
import { resolveAuthenticatedActor } from '../../authorization/roleResolver.js';
import { PRIVILEGED_MFA_ROLES } from '../../authorization/sensitivePermissions.js';
import { handleSuccessfulLogin as triggerAutoCheckIn } from '../attendance/autoAttendance.service.js';
import { hashPassword, verifyPassword } from './password.service.js';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateBackupCodes,
  generateTotpSecretBase32,
  hashBackupCode,
  verifyTotpCode,
} from './mfa.service.js';
import {
  createAuthenticatedSession,
  generateOpaqueToken,
  hashOpaqueToken,
  IssuedSessionResult,
  revokeAllUserSessions,
  revokeSessionById,
  validateSessionToken,
} from './session.service.js';
import {
  createInvitedUserForEmployee,
  findActiveEmployeeForUser,
  findUserByEmailWithSecrets,
  findUserByIdWithPassword,
  incrementFailedLoginAttempts,
  markSuccessfulLogin,
} from './auth.repository.js';
import { recordSecurityAuditEvent } from './auth.audit.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { enqueueAccountInvitationEmail, enqueueSetupLinkEmail } from '../email/email.events.js';
import { isEmailEnabled } from '../email/email.config.js';
import { LoginBody } from './auth.validation.js';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;
const INVITE_EXPIRY_MS = 48 * 60 * 60 * 1000;

export interface LoginContext {
  requestId: string;
  ipAddress?: string;
  userAgent?: string;
  existingSessionToken?: string;
}

export interface LoginResult {
  actor: AuthenticatedActor;
  session: IssuedSessionResult;
}

export async function loginWithCredentials(
  input: LoginBody,
  ctx: LoginContext
): Promise<LoginResult> {
  const user = await findUserByEmailWithSecrets(input.email);

  if (!user) {
    await recordSecurityAuditEvent({
      action: 'LOGIN_FAILED',
      targetResource: 'users',
      requestId: ctx.requestId,
      ipAddress: ctx.ipAddress,
      metadata: { reason: 'ACCOUNT_NOT_FOUND' },
    });
    throw new AuthenticationRequiredError('Invalid email or password.');
  }

  if (user.status !== 'ACTIVE') {
    await recordSecurityAuditEvent({
      actorUserId: user._id,
      action: 'LOGIN_FAILED',
      targetResource: 'users',
      targetId: user._id.toHexString(),
      requestId: ctx.requestId,
      primaryRole: user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { reason: `STATUS_${user.status}` },
    });
    throw new PermissionDeniedError('User account is inactive or disabled.');
  }

  const now = new Date();
  if (user.lockoutUntil && user.lockoutUntil.getTime() > now.getTime()) {
    await recordSecurityAuditEvent({
      actorUserId: user._id,
      action: 'LOGIN_FAILED',
      targetResource: 'users',
      targetId: user._id.toHexString(),
      requestId: ctx.requestId,
      primaryRole: user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { reason: 'ACCOUNT_LOCKED' },
    });
    throw new AccountLockedError();
  }

  const passwordMatches = await verifyPassword(user.passwordHash, input.password);
  if (!passwordMatches) {
    const projectedAttempts = user.failedLoginAttempts + 1;
    const shouldLock = projectedAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;
    const lockoutUntil = shouldLock
      ? new Date(now.getTime() + ACCOUNT_LOCKOUT_MS)
      : null;

    await incrementFailedLoginAttempts(user._id, lockoutUntil);

    await recordSecurityAuditEvent({
      actorUserId: user._id,
      action: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
      targetResource: 'users',
      targetId: user._id.toHexString(),
      requestId: ctx.requestId,
      primaryRole: user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: {
        reason: 'INVALID_PASSWORD',
        failedLoginAttempts: projectedAttempts,
      },
    });

    if (shouldLock) {
      throw new AccountLockedError();
    }
    throw new AuthenticationRequiredError('Invalid email or password.');
  }

  const employee = await findActiveEmployeeForUser(user._id);
  if (
    !employee ||
    employee.employmentStatus === 'Exited' ||
    employee.employmentStatus === 'Inactive'
  ) {
    await recordSecurityAuditEvent({
      actorUserId: user._id,
      actorEmployeeId: employee?._id ?? null,
      action: 'LOGIN_FAILED',
      targetResource: 'employees',
      requestId: ctx.requestId,
      primaryRole: user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { reason: 'EMPLOYEE_INACTIVE_OR_MISSING' },
    });
    throw new PermissionDeniedError(
      'Employee profile is inactive or not linked to this account.'
    );
  }

  if (employee.attendanceLoginBlocked) {
    await recordSecurityAuditEvent({
      actorUserId: user._id,
      actorEmployeeId: employee._id,
      action: 'LOGIN_FAILED',
      targetResource: 'employees',
      targetId: employee._id.toHexString(),
      requestId: ctx.requestId,
      primaryRole: user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { reason: 'ATTENDANCE_LOGIN_BLOCKED' },
    });
    throw new PermissionDeniedError(
      'Your CRM login is temporarily blocked due to consecutive missed attendance. Please contact HR to restore access.'
    );
  }

  // Verify MFA challenge when totpEnabled is true;
  // for privileged accounts not yet enrolled in MFA, issue a restricted 15m MFA_ENROLLMENT_ONLY session.
  let assuranceLevel: AuthAssuranceLevel =
    !user.totpEnabled && PRIVILEGED_MFA_ROLES.has(user.primaryRole)
      ? 'MFA_ENROLLMENT_ONLY'
      : 'PASSWORD';
  let matchedTotpStep: number | null = null;
  let consumedBackupCodeHash: string | null = null;

  if (user.totpEnabled) {
    if (!input.totpCode && !input.backupCode) {
      await recordSecurityAuditEvent({
        actorUserId: user._id,
        actorEmployeeId: employee._id,
        action: 'MFA_REQUIRED_DENIED',
        targetResource: 'users',
        targetId: user._id.toHexString(),
        requestId: ctx.requestId,
        primaryRole: user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { reason: 'MFA_CHALLENGE_REQUIRED' },
      });
      throw new MfaRequiredError(
        'Multi-factor authentication code is required to sign in.'
      );
    }

    if (input.totpCode) {
      if (!user.totpSecretEncrypted) {
        throw new MfaRequiredError('MFA configuration is incomplete.');
      }
      const secretBase32 = decryptTotpSecret(user.totpSecretEncrypted);
      const matched = verifyTotpCode({
        secretBase32,
        code: input.totpCode,
        lastUsedStep: user.lastTotpStep,
      });
      if (matched === null) {
        await recordSecurityAuditEvent({
          actorUserId: user._id,
          actorEmployeeId: employee._id,
          action: 'MFA_FAILED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: user.primaryRole,
          ipAddress: ctx.ipAddress,
          metadata: { method: 'TOTP' },
        });
        throw new MfaRequiredError('Invalid or already used authenticator code.');
      }
      matchedTotpStep = matched;
      assuranceLevel = 'MFA_VERIFIED';
    } else if (input.backupCode) {
      const candidateHash = hashBackupCode(input.backupCode);
      if (!(user.backupCodesHash ?? []).includes(candidateHash)) {
        await recordSecurityAuditEvent({
          actorUserId: user._id,
          actorEmployeeId: employee._id,
          action: 'MFA_FAILED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: user.primaryRole,
          ipAddress: ctx.ipAddress,
          metadata: { method: 'BACKUP_CODE' },
        });
        throw new MfaRequiredError('Invalid recovery backup code.');
      }
      consumedBackupCodeHash = candidateHash;
      assuranceLevel = 'MFA_VERIFIED';
    }
  }

  const issuedSession = await withDatabaseTransaction(
    async (dbSession) => {
      // Session fixation prevention: revoke any pre-existing session presented with login
      if (ctx.existingSessionToken) {
        const prior = await validateSessionToken(ctx.existingSessionToken);
        if (prior.status === 'VALID') {
          await revokeSessionById(
            prior.session._id.toHexString(),
            'SESSION_ROTATED_ON_LOGIN',
            dbSession
          );
        }
      }

      await markSuccessfulLogin(user._id, ctx.ipAddress, dbSession);

      if (matchedTotpStep !== null) {
        await UserModel.updateOne(
          { _id: user._id },
          { $set: { lastTotpStep: matchedTotpStep } },
          { session: dbSession }
        ).exec();
      }

      if (consumedBackupCodeHash) {
        await UserModel.updateOne(
          { _id: user._id },
          { $pull: { backupCodesHash: consumedBackupCodeHash } },
          { session: dbSession }
        ).exec();
      }

      const created = await createAuthenticatedSession(
        {
          userId: user._id,
          primaryRole: user.primaryRole,
          rememberMe: input.rememberMe,
          assuranceLevel,
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
        },
        dbSession
      );

      await recordSecurityAuditEvent(
        {
          actorUserId: user._id,
          actorEmployeeId: employee._id,
          action: assuranceLevel === 'MFA_VERIFIED' ? 'MFA_VERIFIED' : 'LOGIN_SUCCEEDED',
          targetResource: 'sessions',
          targetId: created.sessionId,
          requestId: ctx.requestId,
          primaryRole: user.primaryRole,
          ipAddress: ctx.ipAddress,
        },
        dbSession
      );

      return created;
    },
    { requestId: ctx.requestId }
  );

  // Resolve full actor using the freshly created session
  const validated = await validateSessionToken(
    issuedSession.rawSessionToken,
    user.primaryRole
  );
  if (validated.status !== 'VALID') {
    throw new AuthenticationRequiredError('Failed to initialize session.');
  }

  const freshUser = await findUserByEmailWithSecrets(user.email);
  if (!freshUser) {
    throw new AuthenticationRequiredError('User account no longer exists.');
  }

  const actor = await resolveAuthenticatedActor(freshUser, validated.session);

  // ── Automatic Attendance Check-In ───────────────────────────────────────
  // Use durable outbox pattern for reliable attendance recording.
  // Authentication MUST succeed even if attendance recording fails.
  if (
    actor.employee?.id &&
    actor.session.assuranceLevel !== 'MFA_ENROLLMENT_ONLY'
  ) {
    const loginTimestamp = new Date();
    // Create outbox event for reliable async processing
    void createOutboxEvent({
      eventType: 'AUTO_ATTENDANCE_CHECKIN',
      aggregateType: 'Employee',
      aggregateId: actor.employee.id,
      payload: {
        employeeId: actor.employee.id,
        userId: actor.user.id,
        loginTimestamp: loginTimestamp.toISOString(),
        requestId: ctx.requestId,
        ipAddress: ctx.ipAddress,
      },
      maxRetries: 3,
    }).catch((err) => {
      // Log but don't fail authentication
      console.error('[Attendance] Failed to create outbox event:', err);
    });
  }

  return { actor, session: issuedSession };
}

export async function logoutSingleSession(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<void> {
  await withDatabaseTransaction(
    async (dbSession) => {
      await revokeSessionById(actor.session.sessionId, 'LOGOUT', dbSession);
      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'LOGOUT',
          targetResource: 'sessions',
          targetId: actor.session.sessionId,
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );
}

export async function logoutAllUserSessions(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<number> {
  return withDatabaseTransaction(
    async (dbSession) => {
      const revokedCount = await revokeAllUserSessions(
        actor.user.id,
        'LOGOUT_ALL',
        dbSession
      );
      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'LOGOUT_ALL',
          targetResource: 'sessions',
          targetId: actor.user.id,
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { revokedCount },
        },
        dbSession
      );
      return revokedCount;
    },
    { requestId: ctx.requestId }
  );
}

export async function changeUserPassword(
  actor: AuthenticatedActor,
  currentPassword: string,
  newPassword: string,
  ctx: { requestId: string; ipAddress?: string }
): Promise<void> {
  const user = await findUserByIdWithPassword(actor.user.id);
  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const currentValid = await verifyPassword(user.passwordHash, currentPassword);
  if (!currentValid) {
    throw new AuthenticationRequiredError('Current password is incorrect.');
  }

  const nextHash = await hashPassword(newPassword);

  await withDatabaseTransaction(
    async (dbSession) => {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { passwordHash: nextHash } },
        { session: dbSession }
      ).exec();

      await revokeAllUserSessions(user._id, 'PASSWORD_CHANGED', dbSession);

      await recordSecurityAuditEvent(
        {
          actorUserId: user._id,
          actorEmployeeId: actor.employee.id,
          action: 'PASSWORD_CHANGED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );
}

/**
 * Operator-controlled initial account provisioning for an existing canonical employee.
 * Generates a single-use, 48-hour setup token (stored only as SHA-256 hash).
 */
export async function provisionAccountForEmployee(params: {
  employeeId: string;
  primaryRole: UserRole;
  operatorActor?: AuthenticatedActor;
  requestId: string;
}): Promise<{
  userId: string;
  rawSetupToken: string;
  expiresAt: Date;
  emailDelivered: boolean;
}> {
  if (!Types.ObjectId.isValid(params.employeeId)) {
    throw new ValidationError('Invalid employeeId.');
  }

  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(params.employeeId),
    isDeleted: false,
  })
    .lean()
    .exec();

  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }
  if (employee.userId) {
    throw new ValidationError('Employee already has a linked user account.');
  }

  const rawSetupToken = generateOpaqueToken();
  const inviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + INVITE_EXPIRY_MS);

  const createdUser = await withDatabaseTransaction(
    async (dbSession) => {
      const user = await createInvitedUserForEmployee(
        {
          email: employee.workEmail,
          primaryRole: params.primaryRole,
          inviteTokenHash,
          inviteExpiresAt: expiresAt,
          employeeId: employee._id,
        },
        dbSession
      );

      // Assign the system role matching the account's primary role so the
      // employee receives the baseline portal permissions (including Internal
      // Chat) from first login without waiting for manual role assignment.
      // effectiveGrants are resolved exclusively from role assignments, so
      // without this record a new account would have an empty grant set.
      const baselineRole = await RoleModel.findOne({
        code: params.primaryRole,
        status: 'Active',
      })
        .session(dbSession)
        .lean()
        .exec();

      if (baselineRole) {
        const existingAssignment = await EmployeeRoleAssignmentModel.findOne({
          employeeId: employee._id,
          roleId: baselineRole._id,
          status: 'Active',
        })
          .session(dbSession)
          .exec();

        if (existingAssignment) {
          await EmployeeRoleAssignmentModel.updateOne(
            { _id: existingAssignment._id },
            { $set: { userId: user._id, isPrimary: true } },
            { session: dbSession }
          ).exec();
        } else {
          await EmployeeRoleAssignmentModel.create(
            [
              {
                employeeId: employee._id,
                userId: user._id,
                roleId: baselineRole._id,
                roleCode: baselineRole.code,
                isPrimary: true,
                status: 'Active',
                assignedBy: params.operatorActor
                  ? new Types.ObjectId(params.operatorActor.user.id)
                  : null,
                assignedAt: new Date(),
              },
            ],
            { session: dbSession }
          );
        }
      } else {
        console.warn(
          `[Provisioning] No active Role document found for primaryRole '${params.primaryRole}' (employee ${employee.employeeCode}). Baseline permissions not assigned.`
        );
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: params.operatorActor?.user.id ?? null,
          actorEmployeeId: params.operatorActor?.employee.id ?? null,
          action: 'ACCOUNT_PROVISIONED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: params.requestId,
          primaryRole: params.operatorActor?.user.primaryRole ?? 'OPERATOR',
          metadata: {
            linkedEmployeeId: employee._id.toHexString(),
            assignedRoleCode: baselineRole?.code ?? null,
          },
        },
        dbSession
      );

      await createOutboxEvent(
        {
          eventType: 'EMPLOYEE_INVITATION_EMAIL',
          aggregateType: 'User',
          aggregateId: user._id.toHexString(),
          payload: {
            employeeId: employee._id.toHexString(),
            employeeEmail: employee.workEmail,
            employeeName: employee.fullName,
            role: params.primaryRole,
            expiresAt: expiresAt.toISOString(),
          },
        },
        dbSession
      );

      return user;
    },
    { requestId: params.requestId }
  );

  // Enqueue the account invitation email after the provisioning transaction
  // commits. The raw setup token is only available here; it is never stored
  // in the outbox payload. Failures must not roll back account provisioning.
  try {
    await enqueueAccountInvitationEmail({
      employeeId: params.employeeId,
      employeeEmail: employee.workEmail,
      employeeName: employee.fullName,
      role: params.primaryRole,
      setupToken: rawSetupToken,
      expiresAt,
      invitedByName: params.operatorActor?.employee?.fullName,
    });
  } catch (err) {
    console.error('[Email] Failed to enqueue account invitation email:', err);
  }

  return {
    userId: createdUser._id.toHexString(),
    rawSetupToken,
    expiresAt,
    emailDelivered: isEmailEnabled(),
  };
}

/**
 * Validates a single-use account setup token without consuming it.
 */
export async function validateSetupToken(rawSetupToken: string): Promise<{
  valid: true;
  expiresAt: string | null;
}> {
  if (!rawSetupToken) {
    throw new ValidationError('Setup token is required.');
  }

  const tokenHash = hashOpaqueToken(rawSetupToken);
  const user = await UserModel.findOne({
    inviteTokenHash: tokenHash,
    status: 'INVITED',
    isDeleted: false,
    inviteExpiresAt: { $gt: new Date() },
  })
    .select('inviteExpiresAt')
    .lean()
    .exec();

  if (!user) {
    throw new AuthenticationRequiredError(
      'Setup token is invalid, expired, or already used.'
    );
  }

  return {
    valid: true,
    expiresAt: user.inviteExpiresAt ? user.inviteExpiresAt.toISOString() : null,
  };
}

/**
 * Consumes a single-use account setup token and sets the initial Argon2id password atomically.
 */
export async function activateAccountWithSetupToken(params: {
  rawSetupToken: string;
  newPassword: string;
  requestId: string;
}): Promise<{ userId: string; email: string }> {
  if (!params.rawSetupToken) {
    throw new ValidationError('Setup token is required.');
  }

  const tokenHash = hashOpaqueToken(params.rawSetupToken);
  const passwordHash = await hashPassword(params.newPassword);

  const activated = await withDatabaseTransaction(
    async (dbSession) => {
      const user = await UserModel.findOne({
        inviteTokenHash: tokenHash,
        status: 'INVITED',
        isDeleted: false,
        inviteExpiresAt: { $gt: new Date() },
      })
        .select('+inviteTokenHash')
        .session(dbSession)
        .exec();

      if (!user) {
        throw new AuthenticationRequiredError(
          'Setup token is invalid, expired, or already used.'
        );
      }

      user.passwordHash = passwordHash;
      user.status = 'ACTIVE';
      user.isEmailVerified = true;
      user.inviteTokenHash = undefined;
      user.inviteExpiresAt = null;
      await user.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: user._id,
          action: 'ACCOUNT_ACTIVATED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: params.requestId,
          primaryRole: user.primaryRole,
        },
        dbSession
      );

      await createOutboxEvent(
        {
          eventType: 'ACCOUNT_ACTIVATION_NOTIFICATION',
          aggregateType: 'User',
          aggregateId: user._id.toHexString(),
          payload: {
            employeeId: user.employeeId ? user.employeeId.toHexString() : undefined,
            email: user.email,
            activatedAt: new Date().toISOString(),
          },
        },
        dbSession
      );

      return { userId: user._id.toHexString(), email: user.email };
    },
    { requestId: params.requestId }
  );

  return activated;
}

const RESET_PASSWORD_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

/**
 * Initiates a password reset for a user. Always returns success to prevent
 * account enumeration. Sends reset email if the account exists.
 */
export async function initiatePasswordReset(
  email: string,
  requestId: string
): Promise<{ success: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({
    email: normalizedEmail,
    isDeleted: false,
    status: { $in: ['ACTIVE', 'INVITED'] },
  })
    .select('_id email status')
    .lean()
    .exec();

  // Always return success to prevent account enumeration
  if (!user) {
    return { success: true };
  }

  const rawResetToken = generateOpaqueToken();
  const resetTokenHash = hashOpaqueToken(rawResetToken);
  const expiresAt = new Date(Date.now() + RESET_PASSWORD_EXPIRY_MS);

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        resetPasswordTokenHash: resetTokenHash,
        resetPasswordExpiresAt: expiresAt,
      },
    }
  );

  await recordSecurityAuditEvent({
    actorUserId: null,
    action: 'PASSWORD_RESET_REQUESTED',
    targetResource: 'users',
    targetId: user._id.toHexString(),
    requestId,
    primaryRole: 'SYSTEM',
    metadata: { email: normalizedEmail },
  });

  // Send reset email
  try {
    await enqueueSetupLinkEmail({
      templateId: 'password_reset',
      recipient: user.email,
      recipientName: user.email,
      setupToken: rawResetToken,
      expiresAt,
      relatedRecordId: user._id.toHexString(),
    });
  } catch (err) {
    console.error('[PasswordReset] Failed to enqueue reset email:', err);
  }

  return { success: true };
}

/**
 * Validates a password reset token without consuming it.
 */
export async function validateResetToken(rawResetToken: string): Promise<{
  valid: true;
  expiresAt: string | null;
}> {
  if (!rawResetToken) {
    throw new ValidationError('Reset token is required.');
  }

  const tokenHash = hashOpaqueToken(rawResetToken);
  const user = await UserModel.findOne({
    resetPasswordTokenHash: tokenHash,
    isDeleted: false,
    resetPasswordExpiresAt: { $gt: new Date() },
  })
    .select('resetPasswordExpiresAt')
    .lean()
    .exec();

  if (!user) {
    throw new AuthenticationRequiredError(
      'Reset token is invalid, expired, or already used.'
    );
  }

  return {
    valid: true,
    expiresAt: user.resetPasswordExpiresAt ? user.resetPasswordExpiresAt.toISOString() : null,
  };
}

/**
 * Consumes a password reset token and sets the new password atomically.
 */
export async function resetPasswordWithToken(params: {
  rawResetToken: string;
  newPassword: string;
  requestId: string;
}): Promise<{ userId: string }> {
  if (!params.rawResetToken) {
    throw new ValidationError('Reset token is required.');
  }

  const tokenHash = hashOpaqueToken(params.rawResetToken);
  const passwordHash = await hashPassword(params.newPassword);

  const reset = await withDatabaseTransaction(
    async (dbSession) => {
      const user = await UserModel.findOne({
        resetPasswordTokenHash: tokenHash,
        isDeleted: false,
        resetPasswordExpiresAt: { $gt: new Date() },
      })
        .select('+resetPasswordTokenHash')
        .session(dbSession)
        .exec();

      if (!user) {
        throw new AuthenticationRequiredError(
          'Reset token is invalid, expired, or already used.'
        );
      }

      user.passwordHash = passwordHash;
      user.status = 'ACTIVE';
      user.isEmailVerified = true;
      user.resetPasswordTokenHash = undefined;
      user.resetPasswordExpiresAt = null;
      await user.save({ session: dbSession });

      // Revoke all existing sessions for security
      await revokeAllUserSessions(user._id, 'PASSWORD_RESET', dbSession);

      await recordSecurityAuditEvent(
        {
          actorUserId: user._id,
          action: 'PASSWORD_RESET',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: params.requestId,
          primaryRole: user.primaryRole,
        },
        dbSession
      );

      return user._id.toHexString();
    },
    { requestId: params.requestId }
  );

  return { userId: reset };
}

/**
 * Initiates TOTP MFA enrollment for the authenticated account.
 * Stores AES-256-GCM encrypted pending secret and SHA-256 hashed backup codes.
 */
export async function initiateMfaEnrollment(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{
  secretBase32: string;
  otpauthUri: string;
  backupCodes: string[];
}> {
  if (actor.user.mfaEnabled) {
    throw new ConflictError('MFA is already enrolled and active on this account.');
  }

  const secretBase32 = generateTotpSecretBase32();
  const encryptedPending = encryptTotpSecret(secretBase32);
  const { rawCodes, hashes } = generateBackupCodes(8);

  await withDatabaseTransaction(
    async (dbSession) => {
      await UserModel.updateOne(
        { _id: new Types.ObjectId(actor.user.id), isDeleted: false },
        {
          $set: {
            pendingTotpSecretEncrypted: encryptedPending,
            backupCodesHash: hashes,
          },
        },
        { session: dbSession }
      ).exec();

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'MFA_ENROLLMENT_STARTED',
          targetResource: 'users',
          targetId: actor.user.id,
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          ipAddress: ctx.ipAddress,
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  return {
    secretBase32,
    otpauthUri: buildOtpAuthUri({
      email: actor.user.email,
      secretBase32,
    }),
    backupCodes: rawCodes,
  };
}

/**
 * Verifies a 6-digit TOTP code against the pending secret, activates MFA,
 * and rotates the active session to MFA_VERIFIED assurance level.
 */
export async function verifyMfaEnrollment(
  actor: AuthenticatedActor,
  totpCode: string,
  ctx: { requestId: string; ipAddress?: string; userAgent?: string }
): Promise<IssuedSessionResult> {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+pendingTotpSecretEncrypted')
    .lean()
    .exec();

  if (!user || !user.pendingTotpSecretEncrypted) {
    throw new ValidationError(
      'No pending MFA enrollment found. Initiate enrollment first.'
    );
  }

  const secretBase32 = decryptTotpSecret(user.pendingTotpSecretEncrypted);
  const matchedStep = verifyTotpCode({ secretBase32, code: totpCode });
  if (matchedStep === null) {
    await recordSecurityAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee.id,
      action: 'MFA_FAILED',
      targetResource: 'users',
      targetId: actor.user.id,
      requestId: ctx.requestId,
      primaryRole: actor.user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { stage: 'ENROLLMENT_VERIFICATION' },
    });
    throw new MfaRequiredError('Invalid authenticator verification code.');
  }

  return withDatabaseTransaction(
    async (dbSession) => {
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            totpEnabled: true,
            totpSecretEncrypted: user.pendingTotpSecretEncrypted,
            lastTotpStep: matchedStep,
          },
          $unset: { pendingTotpSecretEncrypted: '' },
        },
        { session: dbSession }
      ).exec();

      await revokeSessionById(
        actor.session.sessionId,
        'MFA_ENROLLED_SESSION_ROTATION',
        dbSession
      );

      const rotated = await createAuthenticatedSession(
        {
          userId: user._id,
          primaryRole: user.primaryRole,
          assuranceLevel: 'MFA_VERIFIED',
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
        },
        dbSession
      );

      await recordSecurityAuditEvent(
        {
          actorUserId: user._id,
          actorEmployeeId: actor.employee.id,
          action: 'MFA_ENROLLED',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: user.primaryRole,
          ipAddress: ctx.ipAddress,
        },
        dbSession
      );

      return rotated;
    },
    { requestId: ctx.requestId }
  );
}
