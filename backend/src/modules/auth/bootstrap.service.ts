import { Types } from 'mongoose';
import { env } from '../../config/env.js';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../../models/access/index.js';
import { CounterModel } from '../../models/system/index.js';
import { generateOpaqueToken, hashOpaqueToken } from './session.service.js';
import { recordSecurityAuditEvent } from './auth.audit.js';

export const BOOTSTRAP_COUNTER_KEY = 'bootstrap_initial_super_admin';
const BOOTSTRAP_INVITE_EXPIRY_MS = 48 * 60 * 60 * 1000;

export type InitialAdminEligibilityStatus =
  | 'NO_ADMIN_ACCOUNT'
  | 'INVITED_ADMIN'
  | 'ACTIVE_ELIGIBLE_ADMIN'
  | 'SUSPENDED_OR_DEACTIVATED_ADMIN'
  | 'AWAITING_MFA_ENROLLMENT';

export interface InitialAdminEligibilityReport {
  status: InitialAdminEligibilityStatus;
  bootstrapGuardPresent: boolean;
  existingAdmins: Array<{
    userId: string;
    email: string;
    status: string;
    mfaEnabled: boolean;
  }>;
  eligibleEmployees: Array<{
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    hasSuperAdminAssignment: boolean;
  }>;
}

export async function inspectInitialAdminEligibility(): Promise<InitialAdminEligibilityReport> {
  const [adminUsers, guardDoc, employees, superAdminRole] = await Promise.all([
    UserModel.find({ primaryRole: 'SUPER_ADMIN', isDeleted: false })
      .select('email status totpEnabled')
      .lean()
      .exec(),
    CounterModel.findOne({ key: BOOTSTRAP_COUNTER_KEY }).lean().exec(),
    EmployeeModel.find({
      isDeleted: false,
      employmentStatus: 'Active',
      userId: null,
    })
      .sort({ employeeCode: 1 })
      .lean()
      .exec(),
    RoleModel.findOne({ code: 'SUPER_ADMIN', status: 'Active' }).lean().exec(),
  ]);

  let status: InitialAdminEligibilityStatus = 'NO_ADMIN_ACCOUNT';
  if (adminUsers.length > 0) {
    const activeMfaAdmin = adminUsers.find(
      (u) => u.status === 'ACTIVE' && u.totpEnabled
    );
    const activeNoMfaAdmin = adminUsers.find(
      (u) => u.status === 'ACTIVE' && !u.totpEnabled
    );
    const invitedAdmin = adminUsers.find((u) => u.status === 'INVITED');

    if (activeMfaAdmin) {
      status = 'ACTIVE_ELIGIBLE_ADMIN';
    } else if (activeNoMfaAdmin) {
      status = 'AWAITING_MFA_ENROLLMENT';
    } else if (invitedAdmin) {
      status = 'INVITED_ADMIN';
    } else {
      status = 'SUSPENDED_OR_DEACTIVATED_ADMIN';
    }
  }

  const empIds = employees.map((e) => e._id);
  const superAdminAssignments =
    superAdminRole && empIds.length > 0
      ? await EmployeeRoleAssignmentModel.find({
          employeeId: { $in: empIds },
          roleId: superAdminRole._id,
          status: 'Active',
        })
          .select('employeeId')
          .lean()
          .exec()
      : [];

  const assignedSet = new Set(
    superAdminAssignments.map((a) => a.employeeId.toHexString())
  );

  return {
    status,
    bootstrapGuardPresent: Boolean(guardDoc),
    existingAdmins: adminUsers.map((u) => ({
      userId: u._id.toHexString(),
      email: u.email,
      status: u.status,
      mfaEnabled: u.totpEnabled,
    })),
    eligibleEmployees: employees.map((e) => ({
      id: e._id.toHexString(),
      employeeCode: e.employeeCode,
      fullName: e.fullName,
      workEmail: e.workEmail,
      department: e.department,
      designation: e.designation,
      hasSuperAdminAssignment: assignedSet.has(e._id.toHexString()),
    })),
  };
}

export interface BootstrapInitialAdminParams {
  employeeId: string;
  loginEmail: string;
  operatorConfirmed: boolean;
  operatorLabel?: string;
  nodeEnv?: string;
  requestId?: string;
}

export interface BootstrapInitialAdminResult {
  userId: string;
  employeeId: string;
  employeeCode: string;
  loginEmail: string;
  rawSetupToken: string;
  expiresAt: Date;
}

/**
 * Operator-controlled first-time Super Admin bootstrap.
 * - Blocked in production environments.
 * - Protected by a database-enforced unique CounterModel guard + transaction.
 * - Never assigns a default password; emits a single-use 48h setup token.
 */
export async function bootstrapInitialSuperAdmin(
  params: BootstrapInitialAdminParams
): Promise<BootstrapInitialAdminResult> {
  const effectiveEnv = params.nodeEnv ?? env.NODE_ENV;
  if (effectiveEnv === 'production') {
    throw new PermissionDeniedError(
      'Local initial-administrator bootstrap is disabled in production environments.'
    );
  }

  if (!params.operatorConfirmed) {
    throw new ValidationError(
      'Explicit operator confirmation is required before bootstrapping the initial administrator.'
    );
  }

  if (!Types.ObjectId.isValid(params.employeeId)) {
    throw new ValidationError('Invalid canonical employeeId.');
  }

  const normalizedEmail = params.loginEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new ValidationError('A valid loginEmail is required.');
  }

  const requestId = params.requestId ?? `cli-bootstrap-${Date.now()}`;

  const [existingAdminCount, existingGuard, employee, superAdminRole, emailTaken] =
    await Promise.all([
      UserModel.countDocuments({ primaryRole: 'SUPER_ADMIN', isDeleted: false }).exec(),
      CounterModel.findOne({ key: BOOTSTRAP_COUNTER_KEY }).lean().exec(),
      EmployeeModel.findOne({
        _id: new Types.ObjectId(params.employeeId),
        isDeleted: false,
      })
        .lean()
        .exec(),
      RoleModel.findOne({ code: 'SUPER_ADMIN', status: 'Active' }).lean().exec(),
      UserModel.exists({ email: normalizedEmail, isDeleted: false }),
    ]);

  if (existingGuard || existingAdminCount > 0) {
    throw new ConflictError(
      'Initial Super Admin bootstrap has already been completed or an administrator account exists.'
    );
  }

  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  if (employee.employmentStatus !== 'Active') {
    throw new InvalidStateTransitionError(
      `Employee '${employee.employeeCode}' is '${employee.employmentStatus}' and not eligible for initial admin bootstrap.`
    );
  }

  if (employee.userId) {
    throw new ConflictError('Selected employee already has a linked CRM user account.');
  }

  if (emailTaken) {
    throw new ConflictError(`Login email '${normalizedEmail}' is already in use.`);
  }

  if (!superAdminRole) {
    throw new NotFoundError(
      'Canonical SUPER_ADMIN role not found. Run development seeds first.'
    );
  }

  const rawSetupToken = generateOpaqueToken();
  const inviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + BOOTSTRAP_INVITE_EXPIRY_MS);

  const createdUserId = await withDatabaseTransaction(
    async (dbSession) => {
      // Database-enforced single-bootstrap lock (unique index on CounterModel.key)
      try {
        await CounterModel.create(
          [{ key: BOOTSTRAP_COUNTER_KEY, prefix: 'BOOTSTRAP', seq: 1 }],
          { session: dbSession }
        );
      } catch (err) {
        if ((err as { code?: number })?.code === 11000) {
          throw new ConflictError(
            'Concurrent or duplicate initial Super Admin bootstrap detected.'
          );
        }
        throw err;
      }

      const userDoc = new UserModel({
        email: normalizedEmail,
        primaryRole: 'SUPER_ADMIN',
        status: 'INVITED',
        isEmailVerified: false,
        totpEnabled: false,
        inviteTokenHash,
        inviteExpiresAt: expiresAt,
      });
      const savedUser = await userDoc.save({ session: dbSession });

      await EmployeeModel.updateOne(
        { _id: employee._id, userId: null, isDeleted: false },
        { $set: { userId: savedUser._id } },
        { session: dbSession }
      ).exec();

      // Ensure active SUPER_ADMIN role assignment exists without duplicating
      const existingAssignment = await EmployeeRoleAssignmentModel.findOne({
        employeeId: employee._id,
        roleId: superAdminRole._id,
        status: 'Active',
      })
        .session(dbSession)
        .exec();

      if (existingAssignment) {
        await EmployeeRoleAssignmentModel.updateOne(
          { _id: existingAssignment._id },
          { $set: { userId: savedUser._id, isPrimary: true } },
          { session: dbSession }
        ).exec();
      } else {
        await EmployeeRoleAssignmentModel.create(
          [
            {
              employeeId: employee._id,
              userId: savedUser._id,
              roleId: superAdminRole._id,
              roleCode: 'SUPER_ADMIN',
              isPrimary: true,
              status: 'Active',
              assignedAt: new Date(),
            },
          ],
          { session: dbSession }
        );
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: savedUser._id,
          actorEmployeeId: employee._id,
          action: 'INITIAL_ADMIN_BOOTSTRAPPED',
          targetResource: 'users',
          targetId: savedUser._id.toHexString(),
          requestId,
          primaryRole: 'OPERATOR_CLI',
          roleIds: ['SUPER_ADMIN'],
          metadata: {
            employeeCode: employee.employeeCode,
            operator: params.operatorLabel ?? 'local-operator',
            bootstrapKey: BOOTSTRAP_COUNTER_KEY,
          },
        },
        dbSession
      );

      return savedUser._id.toHexString();
    },
    { requestId }
  );

  return {
    userId: createdUserId,
    employeeId: employee._id.toHexString(),
    employeeCode: employee.employeeCode,
    loginEmail: normalizedEmail,
    rawSetupToken,
    expiresAt,
  };
}

export interface ReissueInitialAdminTokenParams {
  operatorConfirmed: boolean;
  operatorLabel?: string;
  nodeEnv?: string;
  requestId?: string;
}

export interface ReissueInitialAdminTokenResult {
  userId: string;
  employeeId: string;
  employeeCode: string;
  loginEmail: string;
  rawSetupToken: string;
  expiresAt: Date;
}

/**
 * Operator-controlled rotation of an exposed/pending initial Super Admin activation token.
 * - Blocked in production environments.
 * - Revokes the previous inviteTokenHash and stores only the new SHA-256 hash.
 * - Preserves existing User, Employee, SUPER_ADMIN assignment, and single-bootstrap guard.
 * - Preserves 48-hour expiry and records a transactional audit event.
 */
export async function reissueInitialAdminActivationToken(
  params: ReissueInitialAdminTokenParams
): Promise<ReissueInitialAdminTokenResult> {
  const effectiveEnv = params.nodeEnv ?? env.NODE_ENV;
  if (effectiveEnv === 'production') {
    throw new PermissionDeniedError(
      'Local initial-administrator token reissue is disabled in production environments.'
    );
  }

  if (!params.operatorConfirmed) {
    throw new ValidationError(
      'Explicit operator confirmation is required before reissuing the initial administrator activation token.'
    );
  }

  const requestId = params.requestId ?? `cli-admin-reissue-${Date.now()}`;

  const [guardDoc, activeAdminCount, invitedAdmin] = await Promise.all([
    CounterModel.findOne({ key: BOOTSTRAP_COUNTER_KEY }).lean().exec(),
    UserModel.countDocuments({
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isDeleted: false,
    }).exec(),
    UserModel.findOne({
      primaryRole: 'SUPER_ADMIN',
      status: 'INVITED',
      isDeleted: false,
    })
      .select('+inviteTokenHash')
      .lean()
      .exec(),
  ]);

  if (!guardDoc) {
    throw new NotFoundError(
      'Single-bootstrap guard not found. Initial Super Admin bootstrap has not been executed.'
    );
  }

  if (activeAdminCount > 0) {
    throw new ConflictError(
      'An active Super Admin already exists. Activation token reissue is only allowed while pending activation.'
    );
  }

  if (!invitedAdmin) {
    throw new NotFoundError(
      'No pending INVITED initial Super Admin account found for token reissue.'
    );
  }

  const employee = await EmployeeModel.findOne({
    userId: invitedAdmin._id,
    isDeleted: false,
    employmentStatus: 'Active',
  })
    .lean()
    .exec();

  if (!employee) {
    throw new NotFoundError('Linked active employee record for pending Super Admin not found.');
  }

  const superAdminAssignment = await EmployeeRoleAssignmentModel.findOne({
    employeeId: employee._id,
    roleCode: 'SUPER_ADMIN',
    status: 'Active',
  })
    .lean()
    .exec();

  if (!superAdminAssignment) {
    throw new NotFoundError('Active SUPER_ADMIN role assignment not found for pending admin.');
  }

  const rawSetupToken = generateOpaqueToken();
  const newInviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + BOOTSTRAP_INVITE_EXPIRY_MS);

  await withDatabaseTransaction(
    async (dbSession) => {
      const updatedUser = await UserModel.findOneAndUpdate(
        {
          _id: invitedAdmin._id,
          primaryRole: 'SUPER_ADMIN',
          status: 'INVITED',
          isDeleted: false,
        },
        {
          $set: {
            inviteTokenHash: newInviteTokenHash,
            inviteExpiresAt: expiresAt,
          },
        },
        { returnDocument: 'after', session: dbSession }
      ).exec();

      if (!updatedUser) {
        throw new ConflictError(
          'Pending Super Admin account state changed concurrently; token reissue aborted.'
        );
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: invitedAdmin._id,
          actorEmployeeId: employee._id,
          action: 'INITIAL_ADMIN_TOKEN_REISSUED',
          targetResource: 'users',
          targetId: invitedAdmin._id.toHexString(),
          requestId,
          primaryRole: 'OPERATOR_CLI',
          roleIds: ['SUPER_ADMIN'],
          metadata: {
            employeeCode: employee.employeeCode,
            operator: params.operatorLabel ?? 'local-operator',
            previousTokenRevoked: Boolean(invitedAdmin.inviteTokenHash),
            expiresAt: expiresAt.toISOString(),
          },
        },
        dbSession
      );
    },
    { requestId }
  );

  return {
    userId: invitedAdmin._id.toHexString(),
    employeeId: employee._id.toHexString(),
    employeeCode: employee.employeeCode,
    loginEmail: invitedAdmin.email,
    rawSetupToken,
    expiresAt,
  };
}
