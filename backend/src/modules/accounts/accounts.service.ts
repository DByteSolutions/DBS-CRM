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
  SessionModel,
} from '../../models/access/index.js';
import { provisionAccountForEmployee } from '../auth/auth.service.js';
import { revokeAllUserSessions } from '../auth/session.service.js';
import { recordSecurityAuditEvent, SecurityAuditAction } from '../auth/auth.audit.js';
import {
  AccountActivityDto,
  AdminAccountDto,
  toAdminAccountDto,
} from './accounts.dto.js';
import {
  ListAccountsQuery,
  ProvisionAccountBody,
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
    status: 'NOT_CONFIGURED';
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
      status: 'NOT_CONFIGURED',
      message:
        'Account created in INVITED status. Outbound invitation email delivery is not configured in this environment.',
      setupToken: provisioned.rawSetupToken,
      expiresAt: provisioned.expiresAt.toISOString(),
    },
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
  } else if (user.status === 'INVITED' && input.status !== 'DEACTIVATED') {
    throw new InvalidStateTransitionError(
      'Pending INVITED accounts can only be activated via setup token or deactivated.'
    );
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
            ? { status: 'ACTIVE', failedLoginAttempts: 0, lockoutUntil: null }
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
