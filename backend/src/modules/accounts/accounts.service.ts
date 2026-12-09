import { Types } from 'mongoose';
import { AuthenticatedActor, PaginationMeta } from '@dream-byte/shared';
import { createSortParser } from '../../api/contracts/sorting.js';
import { createSearchParser } from '../../api/contracts/filtering.js';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { EmployeeModel, IEmployee, IUser, UserModel } from '../../models/identity/index.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../../models/access/index.js';
import { provisionAccountForEmployee } from '../auth/auth.service.js';
import {
  enqueueAccountInvitationEmail,
  enqueueSetupLinkEmail,
} from '../email/email.events.js';
import { isEmailEnabled } from '../email/email.config.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../auth/session.service.js';
import { revokeAllUserSessions } from '../auth/session.service.js';
import { recordSecurityAuditEvent, SecurityAuditAction } from '../auth/auth.audit.js';
import {
  AccountActivityDto,
  AdminAccountDto,
  toAdminAccountDto,
} from './accounts.dto.js';
import {
  DeleteAccountBody,
  ListAccountsQuery,
  ProvisionAccountBody,
  UpdateAccountRoleBody,
  UpdateAccountStatusBody,
} from './accounts.validation.js';

const parseAccountSort = createSortParser(
  ['email', 'status', 'primaryRole', 'lastLoginAt', 'createdAt'],
  { field: 'createdAt', order: 'desc' }
);

const parseAccountSearch = createSearchParser({ maxLength: 100 });

type UserLean = IUser & { _id: Types.ObjectId };
type EmployeeLean = IEmployee & { _id: Types.ObjectId };

async function hydrateAdminAccountDtos(
  users: UserLean[]
): Promise<AdminAccountDto[]> {
  if (users.length === 0) {
    return [];
  }

  const userIds = users.map((u) => u._id);
  const now = new Date();

  const [employees, sessionCounts] = await Promise.all([
    EmployeeModel.find({ userId: { $in: userIds }, isDeleted: false })
      .lean<EmployeeLean[]>()
      .exec(),
    SessionModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      {
        $match: {
          userId: { $in: userIds },
          isRevoked: false,
          expiresAt: { $gt: now },
          absoluteExpiresAt: { $gt: now },
        },
      },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]).exec(),
  ]);

  const empByUserId = new Map<string, EmployeeLean>();
  const empIds: Types.ObjectId[] = [];
  for (const emp of employees) {
    if (emp.userId) {
      empByUserId.set(emp.userId.toHexString(), emp);
      empIds.push(emp._id);
    }
  }

  const assignments =
    empIds.length > 0
      ? await EmployeeRoleAssignmentModel.find({
          employeeId: { $in: empIds },
          status: 'Active',
        })
          .select('employeeId roleCode')
          .lean()
          .exec()
      : [];

  const rolesByEmpId = new Map<string, string[]>();
  for (const a of assignments) {
    const key = a.employeeId.toHexString();
    const list = rolesByEmpId.get(key) ?? [];
    list.push(a.roleCode);
    rolesByEmpId.set(key, list);
  }

  const countByUserId = new Map<string, number>();
  for (const row of sessionCounts) {
    countByUserId.set(row._id.toHexString(), row.count);
  }

  return users.map((user) => {
    const emp = empByUserId.get(user._id.toHexString()) ?? null;
    const roleCodes = emp ? rolesByEmpId.get(emp._id.toHexString()) ?? [] : [];
    const activeSessionCount = countByUserId.get(user._id.toHexString()) ?? 0;
    return toAdminAccountDto({
      user,
      employee: emp,
      roleCodes,
      activeSessionCount,
    });
  });
}

export async function listAdminAccounts(
  rawQuery: ListAccountsQuery
): Promise<{ items: AdminAccountDto[]; pagination: PaginationMeta }> {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const { mongoSort } = parseAccountSort(rawQuery);
  const { escaped } = parseAccountSearch(rawQuery);

  const filter: Record<string, unknown> = { isDeleted: false };

  if (rawQuery.status) {
    filter.status = rawQuery.status;
  }
  if (rawQuery.lockedOnly) {
    filter.lockoutUntil = { $gt: new Date() };
  }
  if (escaped) {
    const regex = new RegExp(escaped, 'i');
    const matchingEmployees = await EmployeeModel.find({
      isDeleted: false,
      $or: [{ fullName: regex }, { employeeCode: regex }],
    })
      .select('userId')
      .lean()
      .exec();

    const matchedUserIds = matchingEmployees
      .map((e) => e.userId)
      .filter((id): id is Types.ObjectId => Boolean(id));

    filter.$or = [{ email: regex }, { _id: { $in: matchedUserIds } }];
  }

  if (rawQuery.department?.trim() || rawQuery.roleCode?.trim()) {
    const empFilter: Record<string, unknown> = { isDeleted: false };
    if (rawQuery.department?.trim()) empFilter.department = rawQuery.department.trim();
    if (rawQuery.roleCode?.trim()) {
      const role = await RoleModel.findOne({
        code: rawQuery.roleCode.trim().toUpperCase(),
      })
        .select('_id')
        .lean()
        .exec();
      if (!role) {
        return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
      }
      const assignments = await EmployeeRoleAssignmentModel.find({
        roleId: role._id,
        status: 'Active',
      })
        .select('employeeId')
        .lean()
        .exec();
      empFilter._id = { $in: assignments.map((a) => a.employeeId) };
      if (assignments.length === 0) {
        return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
      }
    }
    const scopedEmployees = await EmployeeModel.find(empFilter)
      .select('userId')
      .lean()
      .exec();
    const scopedUserIds = scopedEmployees
      .map((e) => e.userId)
      .filter((id): id is Types.ObjectId => Boolean(id));
    if (scopedUserIds.length === 0) {
      return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    }
    filter._id = { $in: scopedUserIds };
  }

  const [users, totalCount] = await Promise.all([
    UserModel.find(filter)
      .sort(mongoSort)
      .skip(skip)
      .limit(limit)
      .lean<UserLean[]>()
      .exec(),
    UserModel.countDocuments(filter).exec(),
  ]);

  const items = await hydrateAdminAccountDtos(users);
  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function getAdminAccountDetail(accountId: string): Promise<{
  account: AdminAccountDto;
  activityHistory: AccountActivityDto[];
}> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const [[account], logs] = await Promise.all([
    hydrateAdminAccountDtos([user]),
    AuditLogModel.find({
      $or: [{ actorUserId: user._id }, { targetId: user._id.toHexString() }],
    })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean()
      .exec(),
  ]);

  const activityHistory: AccountActivityDto[] = logs.map((log) => ({
    id: log._id.toHexString(),
    action: log.action,
    targetResource: log.targetResource,
    requestId: log.requestId,
    actorRole: log.authorizedContext?.primaryRole ?? 'SYSTEM',
    timestamp: log.createdAt.toISOString(),
    metadata: log.sanitizedChanges,
  }));

  return { account, activityHistory };
}

export async function provisionAdminAccount(
  input: ProvisionAccountBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string }
): Promise<{
  account: AdminAccountDto;
  invitationDelivery: {
    status: 'QUEUED' | 'NOT_CONFIGURED';
    message: string;
    setupToken?: string;
    expiresAt?: string;
  };
}> {
  if ((input.primaryRole as string) === 'SUPER_ADMIN') {
    throw new PermissionDeniedError(
      'Provisioning SUPER_ADMIN accounts via standard endpoint is prohibited.'
    );
  }

  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(input.employeeId),
    isDeleted: false,
  })
    .lean<EmployeeLean | null>()
    .exec();

  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  if (
    employee.employmentStatus === 'Exited' ||
    employee.employmentStatus === 'Inactive'
  ) {
    throw new InvalidStateTransitionError(
      `Cannot provision CRM account for employee with status '${employee.employmentStatus}'.`
    );
  }

  if (employee.userId) {
    throw new ConflictError('Employee already has a provisioned CRM account.');
  }

  const provisioned = await provisionAccountForEmployee({
    employeeId: input.employeeId,
    primaryRole: input.primaryRole,
    operatorActor: actor,
    requestId: ctx.requestId,
  });

  const { account } = await getAdminAccountDetail(provisioned.userId);
  return {
    account,
    invitationDelivery: {
      status: provisioned.emailDelivered ? 'QUEUED' : 'NOT_CONFIGURED',
      message: provisioned.emailDelivered
        ? 'Account created in INVITED status. Invitation email queued for delivery to the employee work email.'
        : 'Account created in INVITED status. Outbound invitation email delivery is not configured in this environment.',
      setupToken: provisioned.rawSetupToken,
      expiresAt: provisioned.expiresAt.toISOString(),
    },
  };
}

export interface AdminAccountsSummaryDto {
  total: number;
  active: number;
  invited: number;
  suspended: number;
  deactivated: number;
  deactivatedThisMonth: number;
}

export async function getAdminAccountsSummary(): Promise<AdminAccountsSummaryDto> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [byStatus, deactivatedThisMonth] = await Promise.all([
    UserModel.aggregate<{ _id: string; count: number }>([
      { $match: { isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).exec(),
    UserModel.countDocuments({
      isDeleted: false,
      status: 'DEACTIVATED',
      deactivatedAt: { $gte: monthStart },
    }).exec(),
  ]);

  const counts = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));
  return {
    total: byStatus.reduce((sum, row) => sum + row.count, 0),
    active: counts['ACTIVE'] ?? 0,
    invited: counts['INVITED'] ?? 0,
    suspended: counts['SUSPENDED'] ?? 0,
    deactivated: counts['DEACTIVATED'] ?? 0,
    deactivatedThisMonth,
  };
}

export async function resendAdminAccountInvite(
  userId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ userId: string; expiresAt: string; deliveryConfigured: boolean }> {
  if (!Types.ObjectId.isValid(userId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(userId),
    isDeleted: false,
  })
    .select('+inviteTokenHash')
    .exec();

  if (!user) {
    throw new NotFoundError('Account not found.');
  }
  if (user.status !== 'INVITED') {
    throw new InvalidStateTransitionError(
      'Invitation can only be resent for accounts in INVITED status.'
    );
  }

  const rawSetupToken = generateOpaqueToken();
  const inviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  await withDatabaseTransaction(
    async (dbSession) => {
      user.inviteTokenHash = inviteTokenHash;
      user.inviteExpiresAt = expiresAt;
      await user.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'INVITATION_RESENT',
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { expiresAt: expiresAt.toISOString() },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  // Deliver the invitation email after the transaction commits. The raw setup
  // token is only available here; failures must not fail the resend operation.
  try {
    let employeeName = user.email;
    let employeeId = '';
    if (user.employeeId && Types.ObjectId.isValid(String(user.employeeId))) {
      employeeId = String(user.employeeId);
      const employee = await EmployeeModel.findById(employeeId)
        .select('fullName')
        .lean()
        .exec();
      if (employee?.fullName) employeeName = employee.fullName;
    }
    await enqueueAccountInvitationEmail({
      employeeId: employeeId || user._id.toHexString(),
      employeeEmail: user.email,
      employeeName,
      role: user.primaryRole,
      setupToken: rawSetupToken,
      expiresAt,
      invitedByName: actor.employee?.fullName,
    });
  } catch (err) {
    console.error('[Email] Failed to enqueue resent invitation email:', err);
  }

  return {
    userId: user._id.toHexString(),
    expiresAt: expiresAt.toISOString(),
    deliveryConfigured: isEmailEnabled(),
  };
}

export async function updateAdminAccountStatus(
  accountId: string,
  input: UpdateAccountStatusBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ account: AdminAccountDto; revokedSessionCount: number }> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const isSuspendingOrDeactivating =
    input.status === 'SUSPENDED' || input.status === 'DEACTIVATED';

  if (isSuspendingOrDeactivating && user._id.toHexString() === actor.user.id) {
    throw new ConflictError(
      'Administrators cannot suspend or deactivate their own active account.'
    );
  }

  if (isSuspendingOrDeactivating && user.primaryRole === 'SUPER_ADMIN') {
    const remainingAdmins = await UserModel.countDocuments({
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isDeleted: false,
      _id: { $ne: user._id },
    }).exec();

    if (remainingAdmins === 0) {
      throw new ConflictError(
        'Cannot suspend or deactivate the final active Super Admin account.'
      );
    }
  }

  // Validate legal state transitions
  if (input.status === 'UNLOCKED') {
    const isLocked = Boolean(user.lockoutUntil && user.lockoutUntil.getTime() > Date.now());
    if (!isLocked && user.failedLoginAttempts === 0) {
      throw new InvalidStateTransitionError('Account is not currently locked.');
    }
  } else if (user.status === input.status) {
    throw new InvalidStateTransitionError(
      `Account is already in '${input.status}' status.`
    );
  }

  if (input.status === 'ACTIVE') {
    const emp = await EmployeeModel.findOne({
      userId: user._id,
      isDeleted: false,
    })
      .lean<EmployeeLean | null>()
      .exec();

    if (!emp || emp.employmentStatus === 'Exited' || emp.employmentStatus === 'Inactive') {
      throw new InvalidStateTransitionError(
        'Cannot reactivate account when linked employee is inactive or exited.'
      );
    }
  }

  let auditAction: SecurityAuditAction = 'ACCOUNT_REACTIVATED';
  if (input.status === 'SUSPENDED') auditAction = 'ACCOUNT_SUSPENDED';
  else if (input.status === 'DEACTIVATED') auditAction = 'ACCOUNT_DEACTIVATED';
  else if (input.status === 'UNLOCKED') auditAction = 'ACCOUNT_UNLOCKED';

  const revokedSessionCount = await withDatabaseTransaction(
    async (dbSession) => {
      const updateOps: Record<string, unknown> =
        input.status === 'UNLOCKED'
          ? { failedLoginAttempts: 0, lockoutUntil: null }
          : input.status === 'ACTIVE'
            ? {
                status: 'ACTIVE',
                failedLoginAttempts: 0,
                lockoutUntil: null,
                deactivatedAt: null,
                deactivatedBy: null,
                deactivationReason: null,
              }
            : input.status === 'DEACTIVATED'
              ? {
                  status: 'DEACTIVATED',
                  deactivatedAt: new Date(),
                  deactivatedBy: actor.user.id,
                  deactivationReason: input.reason,
                }
              : { status: input.status };

      await UserModel.updateOne(
        { _id: user._id },
        { $set: updateOps },
        { session: dbSession }
      ).exec();

      let revoked = 0;
      if (isSuspendingOrDeactivating) {
        revoked = await revokeAllUserSessions(
          user._id,
          `ADMIN_${input.status}`,
          dbSession
        );
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: auditAction,
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            previousStatus: user.status,
            nextStatus: input.status,
            reason: input.reason,
            revokedSessionCount: revoked,
          },
        },
        dbSession
      );

      return revoked;
    },
    { requestId: ctx.requestId }
  );

  const { account } = await getAdminAccountDetail(accountId);
  return { account, revokedSessionCount };
}

export async function revokeAdminAccountSessions(
  accountId: string,
  reason: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ revokedCount: number }> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const revokedCount = await withDatabaseTransaction(
    async (dbSession) => {
      const count = await revokeAllUserSessions(
        user._id,
        'ADMIN_FORCE_REVOCATION',
        dbSession
      );

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'SESSION_REVOKED',
          targetResource: 'sessions',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { reason, revokedCount: count },
        },
        dbSession
      );

      return count;
    },
    { requestId: ctx.requestId }
  );

  return { revokedCount };
}

export async function deleteAdminAccount(
  accountId: string,
  input: DeleteAccountBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ accountId: string }> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  if (user._id.toHexString() === actor.user.id) {
    throw new ConflictError('Administrators cannot delete their own account.');
  }

  if (user.primaryRole === 'SUPER_ADMIN') {
    const remainingAdmins = await UserModel.countDocuments({
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isDeleted: false,
      _id: { $ne: user._id },
    }).exec();

    if (remainingAdmins === 0) {
      throw new ConflictError(
        'Cannot delete the final Super Admin account.'
      );
    }
  }

  await withDatabaseTransaction(
    async (dbSession) => {
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: actor.user.id,
            deletionReason: input.reason,
            status: 'DEACTIVATED',
          },
        },
        { session: dbSession }
      ).exec();

      await revokeAllUserSessions(user._id, 'ACCOUNT_DELETED', dbSession);

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ACCOUNT_DELETED' as SecurityAuditAction,
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            reason: input.reason,
            email: user.email,
          },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  return { accountId: user._id.toHexString() };
}

export async function resetAdminAccountPassword(
  accountId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{
  accountId: string;
  setupToken?: string;
  expiresAt: string;
  deliveryConfigured: boolean;
}> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  }).exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  if (user._id.toHexString() === actor.user.id) {
    throw new ConflictError(
      'Administrators cannot reset their own password via this endpoint.'
    );
  }

  if (user.status !== 'ACTIVE' && user.status !== 'INVITED') {
    throw new InvalidStateTransitionError(
      'Password can only be reset for ACTIVE or INVITED accounts.'
    );
  }

  const rawSetupToken = generateOpaqueToken();
  const inviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  await withDatabaseTransaction(
    async (dbSession) => {
      user.inviteTokenHash = inviteTokenHash;
      user.inviteExpiresAt = expiresAt;
      await user.save({ session: dbSession });

      await revokeAllUserSessions(user._id, 'PASSWORD_RESET', dbSession);

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'PASSWORD_RESET' as SecurityAuditAction,
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            expiresAt: expiresAt.toISOString(),
            sessionsRevoked: true,
          },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  // Send the single-use setup/reset link email after the transaction commits.
  // Failures must not roll back the password reset.
  let recipientName: string | undefined;
  if (user.employeeId && Types.ObjectId.isValid(String(user.employeeId))) {
    const employee = await EmployeeModel.findById(String(user.employeeId))
      .select('fullName')
      .lean()
      .exec();
    recipientName = employee?.fullName;
  }
  try {
    await enqueueSetupLinkEmail({
      templateId: 'password_reset',
      recipient: user.email,
      recipientName,
      setupToken: rawSetupToken,
      expiresAt,
      relatedRecordId: user._id.toHexString(),
      extraParams: { adminName: actor.employee?.fullName },
    });
  } catch (err) {
    console.error('[Email] Failed to enqueue password reset email:', err);
  }

  return {
    accountId: user._id.toHexString(),
    setupToken: rawSetupToken,
    expiresAt: expiresAt.toISOString(),
    deliveryConfigured: isEmailEnabled(),
  };
}

export async function updateAdminAccountRole(
  accountId: string,
  input: UpdateAccountRoleBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ account: AdminAccountDto }> {
  if (!Types.ObjectId.isValid(accountId)) {
    throw new ValidationError('Invalid account identifier.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(accountId),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  if (user._id.toHexString() === actor.user.id) {
    throw new ConflictError(
      'Administrators cannot change their own role via this endpoint.'
    );
  }

  const role = await RoleModel.findOne({
    _id: new Types.ObjectId(input.roleId),
    status: 'Active',
  })
    .lean()
    .exec();

  if (!role) {
    throw new NotFoundError('Role not found or inactive.');
  }

  if (user.primaryRole === 'SUPER_ADMIN') {
    const remainingAdmins = await UserModel.countDocuments({
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isDeleted: false,
      _id: { $ne: user._id },
    }).exec();

    if (remainingAdmins === 0 && role.code !== 'SUPER_ADMIN') {
      throw new ConflictError(
        'Cannot reassign the final Super Admin to a non-Super-Admin role.'
      );
    }
  }

  const employee = await EmployeeModel.findOne({
    userId: user._id,
    isDeleted: false,
  })
    .lean<EmployeeLean | null>()
    .exec();

  if (!employee) {
    throw new NotFoundError('Linked employee record not found.');
  }

  await withDatabaseTransaction(
    async (dbSession) => {
      await EmployeeRoleAssignmentModel.updateMany(
        { employeeId: employee._id, status: 'Active' },
        { $set: { status: 'Revoked', revokedAt: new Date() } },
        { session: dbSession }
      ).exec();

      await EmployeeRoleAssignmentModel.create(
        [
          {
            employeeId: employee._id,
            roleId: role._id,
            roleCode: role.code,
            isPrimary: true,
            status: 'Active',
            assignedBy: actor.user.id,
          },
        ],
        { session: dbSession }
      );

      await UserModel.updateOne(
        { _id: user._id },
        { $set: { primaryRole: role.code } },
        { session: dbSession }
      ).exec();

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_ASSIGNED' as SecurityAuditAction,
          targetResource: 'users',
          targetId: user._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            previousRole: user.primaryRole,
            newRole: role.code,
            reason: input.reason,
          },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  const { account } = await getAdminAccountDetail(accountId);
  return { account };
}
