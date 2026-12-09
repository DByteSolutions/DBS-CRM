import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import {
  AuthenticatedActor,
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_IDS,
  PERMISSION_SCOPES,
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  USER_ROLES,
  UserRole,
} from '@dream-byte/shared';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  IRole,
  RoleModel,
  SessionModel,
} from '../../models/access/index.js';
import { EmployeeDocumentModel, HRRecordModel } from '../../models/hr/index.js';
import {
  EmployeeModel,
  IEmployee,
  IUser,
  TeamMembershipModel,
  TeamModel,
  UserModel,
} from '../../models/identity/index.js';
import {
  getAssignedRoles,
  getEffectivePermissions,
} from '../../authorization/roleResolver.js';
import { updateAdminAccountStatus } from '../accounts/accounts.service.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import { hashPassword } from '../auth/password.service.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { deriveEmployeeInitials } from './employeeCreation.service.js';
import { generateOpaqueToken, hashOpaqueToken } from '../auth/session.service.js';
import { enqueueAccountInvitationEmail } from '../email/email.events.js';

const AVATAR_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'avatars');
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_AVATAR_TYPES: Record<string, { ext: string; mime: string }> = {
  'image/png': { ext: 'png', mime: 'image/png' },
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/jpg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/webp': { ext: 'webp', mime: 'image/webp' },
};

const SCOPE_RANK: Record<PermissionScope, number> = {
  own: 1,
  assigned: 2,
  team: 3,
  all: 4,
};

const USER_ROLE_SET = new Set<string>(USER_ROLES);

type EmployeeLean = IEmployee & { _id: Types.ObjectId };
type UserLean = IUser & { _id: Types.ObjectId };
type RoleLean = IRole & { _id: Types.ObjectId };

function detectAvatarMagic(buffer: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function serializeRolePermissions(
  permissions:
    | Map<string, { actions: PermissionAction[]; scope: PermissionScope }>
    | Record<string, { actions: PermissionAction[]; scope: PermissionScope }>
    | undefined
): Record<string, { actions: PermissionAction[]; scope: PermissionScope }> {
  const out: Record<string, { actions: PermissionAction[]; scope: PermissionScope }> = {};
  if (!permissions) return out;
  if (permissions instanceof Map) {
    for (const [key, val] of permissions.entries()) {
      out[key] = { actions: [...(val?.actions ?? [])], scope: val?.scope ?? 'own' };
    }
    return out;
  }
  for (const [key, val] of Object.entries(permissions)) {
    out[key] = { actions: [...(val?.actions ?? [])], scope: val?.scope ?? 'own' };
  }
  return out;
}

async function resolveEmployeeOrThrow(employeeId: string): Promise<EmployeeLean> {
  if (!Types.ObjectId.isValid(employeeId)) {
    throw new ValidationError('Invalid employee identifier.');
  }
  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(employeeId),
    isDeleted: false,
  })
    .lean<EmployeeLean | null>()
    .exec();
  if (!employee) {
    throw new NotFoundError('Employee not found.');
  }
  return employee;
}

export interface UpdateEmployeeAdminProfileInput {
  fullName?: string;
  workEmail?: string;
  workPhone?: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    country?: string;
  };
  department?: IEmployee['department'];
  designation?: string;
  employmentStatus?: IEmployee['employmentStatus'];
  workArrangement?: 'In Office' | 'Remote' | 'Hybrid';
  employmentType?:
    | 'Full-time Permanent'
    | 'Full-time Contract'
    | 'Part-time'
    | 'Internship'
    | 'Contract'
    | 'Intern'
    | 'Consultant';
  location?: string;
  joinDate?: string;
  skills?: string[];
  reportingManagerId?: string | null;
  teamId?: string | null;
}

export async function getEmployeeAdminProfile(employeeId: string) {
  const employee = await resolveEmployeeOrThrow(employeeId);

  const [
    user,
    manager,
    membership,
    hrRecord,
    assignedRoles,
    documents,
    activities,
  ] = await Promise.all([
    employee.userId
      ? UserModel.findOne({ _id: employee.userId, isDeleted: false })
          .lean<UserLean | null>()
          .exec()
      : Promise.resolve(null),
    employee.reportingManagerId
      ? EmployeeModel.findOne({ _id: employee.reportingManagerId, isDeleted: false })
          .select('fullName employeeCode designation workEmail initials avatarUrl')
          .lean<EmployeeLean | null>()
          .exec()
      : Promise.resolve(null),
    TeamMembershipModel.findOne({ employeeId: employee._id }).lean().exec(),
    HRRecordModel.findOne({ employeeId: employee._id }).lean().exec(),
    getAssignedRoles(employee._id),
    EmployeeDocumentModel.find({ employeeId: employee._id, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('title documentType fileName verificationStatus expiryDate createdAt')
      .lean()
      .exec(),
    AuditLogModel.find({
      $or: [
        { targetId: employee._id.toHexString() },
        ...(employee.userId
          ? [
              { targetId: employee.userId.toHexString() },
              { actorUserId: employee.userId },
            ]
          : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean()
      .exec(),
  ]);

  const effectiveGrants = getEffectivePermissions(assignedRoles);

  const team = membership?.teamId
    ? await TeamModel.findOne({ _id: membership.teamId, isDeleted: false })
        .select('name code department')
        .lean()
        .exec()
    : null;

  const activeSessionCount = user
    ? await SessionModel.countDocuments({
        userId: user._id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).exec()
    : 0;

  return {
    employee: {
      id: employee._id.toHexString(),
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      workEmail: employee.workEmail,
      workPhone: employee.workPhone ?? '',
      alternatePhone: employee.alternatePhone ?? '',
      dateOfBirth: employee.dateOfBirth ?? '',
      gender: employee.gender ?? '',
      address: employee.address ?? {
        line1: '',
        line2: '',
        city: '',
        state: '',
        pinCode: '',
        country: 'India',
      },
      department: employee.department,
      designation: employee.designation,
      employmentStatus: employee.employmentStatus,
      workArrangement:
        employee.workArrangement ??
        (hrRecord as { workArrangement?: string } | null)?.workArrangement ??
        'In Office',
      employmentType:
        employee.employmentType ??
        (hrRecord as { employmentType?: string } | null)?.employmentType ??
        'Full-time Permanent',
      location: employee.location,
      joinDate: employee.joinDate,
      initials: employee.initials,
      avatarUrl: employee.avatarUrl ?? '',
      skills: employee.skills ?? [],
      reportingManager: manager
        ? {
            id: manager._id.toHexString(),
            employeeCode: manager.employeeCode,
            fullName: manager.fullName,
            designation: manager.designation,
            initials: manager.initials,
          }
        : null,
      team: team
        ? {
            id: (team as { _id: Types.ObjectId })._id.toHexString(),
            name: (team as { name: string }).name,
            code: (team as { code: string }).code,
            roleInTeam: (membership as { roleInTeam?: string } | null)?.roleInTeam ?? 'Member',
          }
        : null,
      hrEnrolled: Boolean(hrRecord),
      createdAt: employee.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt: employee.updatedAt?.toISOString() ?? new Date().toISOString(),
    },
    account: user
      ? {
          id: user._id.toHexString(),
          email: user.email,
          primaryRole: user.primaryRole,
          status: user.status,
          totpEnabled: Boolean(user.totpEnabled),
          lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
          activeSessionCount,
          createdAt: user.createdAt?.toISOString() ?? null,
        }
      : null,
    permissions: {
      assignedRoles: assignedRoles.map((r) => ({
        roleId: r.roleId,
        code: r.code,
        name: r.name,
        isSystem: r.isSystem,
        assignedAt: r.assignedAt.toISOString(),
      })),
      effectiveModules: effectiveGrants.modules,
      sensitiveGrants: effectiveGrants.sensitiveGrants,
    },
    documents: documents.map((d) => ({
      id: (d._id as Types.ObjectId).toHexString(),
      title: String((d as { title?: string }).title ?? ''),
      documentType: String((d as { documentType?: string }).documentType ?? ''),
      fileName: String((d as { fileName?: string }).fileName ?? ''),
      verificationStatus: String((d as { verificationStatus?: string }).verificationStatus ?? 'Pending'),
      expiryDate: (d as { expiryDate?: Date | null }).expiryDate
        ? new Date((d as { expiryDate: Date }).expiryDate).toISOString()
        : null,
      createdAt: (d as { createdAt?: Date }).createdAt
        ? new Date((d as { createdAt: Date }).createdAt).toISOString()
        : null,
    })),
    activityHistory: activities.map((a) => ({
      id: (a._id as Types.ObjectId).toHexString(),
      action: String((a as { action?: string }).action ?? ''),
      targetResource: String((a as { targetResource?: string }).targetResource ?? ''),
      targetId: String((a as { targetId?: string }).targetId ?? ''),
      actorRole: String((a as { actorRole?: string }).actorRole ?? ''),
      outcome: String((a as { outcome?: string }).outcome ?? 'ALLOWED'),
      reason: String((a as { reason?: string }).reason ?? ''),
      createdAt: (a as { createdAt?: Date }).createdAt
        ? new Date((a as { createdAt: Date }).createdAt).toISOString()
        : new Date().toISOString(),
    })),
  };
}

export async function updateEmployeeAdminProfile(
  employeeId: string,
  input: UpdateEmployeeAdminProfileInput,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const existing = await resolveEmployeeOrThrow(employeeId);

  if (input.reportingManagerId && input.reportingManagerId === employeeId) {
    throw new ValidationError('An employee cannot report to themselves.');
  }

  if (input.reportingManagerId) {
    const mgrExists = await EmployeeModel.exists({
      _id: new Types.ObjectId(input.reportingManagerId),
      isDeleted: false,
    });
    if (!mgrExists) {
      throw new NotFoundError('Selected reporting manager was not found.');
    }
  }

  if (input.workEmail && input.workEmail.toLowerCase() !== existing.workEmail.toLowerCase()) {
    const dupEmp = await EmployeeModel.exists({
      workEmail: input.workEmail.toLowerCase(),
      isDeleted: false,
      _id: { $ne: existing._id },
    });
    if (dupEmp) {
      throw new ConflictError('Another active employee already uses this work email.');
    }
  }

  await withDatabaseTransaction(async (dbSession) => {
    const updates: Record<string, unknown> = {};
    if (input.fullName !== undefined) {
      updates.fullName = input.fullName.trim();
      updates.initials = deriveEmployeeInitials(input.fullName.trim());
    }
    if (input.workEmail !== undefined) updates.workEmail = input.workEmail.toLowerCase().trim();
    if (input.workPhone !== undefined) updates.workPhone = input.workPhone.trim();
    if (input.alternatePhone !== undefined) updates.alternatePhone = input.alternatePhone.trim();
    if (input.dateOfBirth !== undefined) updates.dateOfBirth = input.dateOfBirth.trim();
    if (input.gender !== undefined) updates.gender = input.gender.trim();
    if (input.address !== undefined) updates.address = input.address;
    if (input.department !== undefined) updates.department = input.department;
    if (input.designation !== undefined) updates.designation = input.designation.trim();
    if (input.employmentStatus !== undefined) updates.employmentStatus = input.employmentStatus;
    if (input.workArrangement !== undefined) updates.workArrangement = input.workArrangement;
    if (input.employmentType !== undefined) updates.employmentType = input.employmentType;
    if (input.location !== undefined) updates.location = input.location.trim();
    if (input.joinDate !== undefined) updates.joinDate = input.joinDate.trim();
    if (input.skills !== undefined) updates.skills = input.skills;
    if (input.reportingManagerId !== undefined) {
      updates.reportingManagerId = input.reportingManagerId
        ? new Types.ObjectId(input.reportingManagerId)
        : null;
    }

    if (Object.keys(updates).length > 0) {
      await EmployeeModel.updateOne(
        { _id: existing._id },
        { $set: updates },
        { session: dbSession }
      ).exec();
    }

    if (input.workEmail && existing.userId) {
      await UserModel.updateOne(
        { _id: existing.userId, isDeleted: false },
        { $set: { email: input.workEmail.toLowerCase().trim() } },
        { session: dbSession }
      ).exec();
    }

    if (input.teamId !== undefined) {
      if (input.teamId === null || input.teamId === '') {
        await TeamMembershipModel.deleteMany(
          { employeeId: existing._id },
          { session: dbSession }
        ).exec();
      } else {
        const teamExists = await TeamModel.exists({
          _id: new Types.ObjectId(input.teamId),
          isDeleted: false,
        });
        if (!teamExists) {
          throw new NotFoundError('Selected team was not found.');
        }
        await TeamMembershipModel.deleteMany(
          { employeeId: existing._id },
          { session: dbSession }
        ).exec();
        await TeamMembershipModel.create(
          [
            {
              teamId: new Types.ObjectId(input.teamId),
              employeeId: existing._id,
              roleInTeam: 'Member',
            },
          ],
          { session: dbSession }
        );
      }
    }

    const hrUpdates: Record<string, unknown> = {};
    if (input.employmentStatus !== undefined) hrUpdates.employmentStatus = input.employmentStatus;
    if (input.workArrangement !== undefined) hrUpdates.workArrangement = input.workArrangement;
    if (input.employmentType !== undefined) hrUpdates.employmentType = input.employmentType;
    if (input.location !== undefined) hrUpdates.workLocation = input.location;
    if (Object.keys(hrUpdates).length > 0) {
      await HRRecordModel.updateOne(
        { employeeId: existing._id },
        { $set: hrUpdates },
        { session: dbSession }
      ).exec();
    }

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'employees',
        action: 'EMPLOYEE_DIRECTORY_UPDATED',
        targetResource: 'employees',
        targetId: existing._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { employeeCode: existing.employeeCode, section: 'admin-profile' },
      },
      dbSession
    );

    await createOutboxEvent(
      {
        eventType: 'employee.profile_updated',
        aggregateType: 'Employee',
        aggregateId: existing._id.toHexString(),
        payload: { employeeCode: existing.employeeCode },
      },
      dbSession
    );
  });

  return getEmployeeAdminProfile(employeeId);
}

export async function uploadEmployeeAvatar(
  employeeId: string,
  input: { fileName: string; mimeType: string; fileBase64: string },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ avatarUrl: string }> {
  const employee = await resolveEmployeeOrThrow(employeeId);

  const normalizedMime = input.mimeType.toLowerCase().trim();
  if (!ALLOWED_AVATAR_TYPES[normalizedMime]) {
    throw new ValidationError('Only PNG, JPG, and WEBP images are supported.');
  }

  const rawBase64 = input.fileBase64.includes(',')
    ? input.fileBase64.split(',').pop() ?? ''
    : input.fileBase64;

  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
    throw new ValidationError('Avatar image must be between 1 byte and 2 MB.');
  }

  const detectedMime = detectAvatarMagic(buffer);
  if (!detectedMime) {
    throw new ValidationError('Uploaded file does not match a valid PNG, JPG, or WEBP signature.');
  }

  const spec = ALLOWED_AVATAR_TYPES[detectedMime];
  await fs.mkdir(AVATAR_UPLOAD_ROOT, { recursive: true });

  // Clean previous local avatar files for this employee
  const existingFiles = await fs.readdir(AVATAR_UPLOAD_ROOT).catch(() => []);
  for (const file of existingFiles) {
    if (file.startsWith(`${employee._id.toHexString()}-`)) {
      await fs.unlink(path.join(AVATAR_UPLOAD_ROOT, file)).catch(() => {});
    }
  }

  const fileKey = `${employee._id.toHexString()}-${crypto.randomUUID()}.${spec.ext}`;
  const fullPath = path.join(AVATAR_UPLOAD_ROOT, fileKey);
  await fs.writeFile(fullPath, buffer);

  const avatarUrl = `/api/v1/employees/${employee._id.toHexString()}/avatar?v=${Date.now()}`;
  await EmployeeModel.updateOne(
    { _id: employee._id },
    { $set: { avatarUrl } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'employees',
    action: 'EMPLOYEE_DIRECTORY_UPDATED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { avatarUpdated: true, ext: spec.ext },
  });

  return { avatarUrl };
}

export async function getEmployeeAvatarFile(
  employeeId: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const employee = await resolveEmployeeOrThrow(employeeId);
  const files = await fs.readdir(AVATAR_UPLOAD_ROOT).catch(() => []);
  const match = files.find((f) => f.startsWith(`${employee._id.toHexString()}-`));
  if (!match) {
    throw new NotFoundError('Employee avatar not found.');
  }
  const ext = path.extname(match).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const buffer = await fs.readFile(path.join(AVATAR_UPLOAD_ROOT, match));
  return { buffer, mimeType };
}

export async function deleteEmployeeAvatar(
  employeeId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ avatarUrl: string }> {
  const employee = await resolveEmployeeOrThrow(employeeId);
  const files = await fs.readdir(AVATAR_UPLOAD_ROOT).catch(() => []);
  for (const file of files) {
    if (file.startsWith(`${employee._id.toHexString()}-`)) {
      await fs.unlink(path.join(AVATAR_UPLOAD_ROOT, file)).catch(() => {});
    }
  }
  await EmployeeModel.updateOne(
    { _id: employee._id },
    { $set: { avatarUrl: '' } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'employees',
    action: 'EMPLOYEE_DIRECTORY_UPDATED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { avatarRemoved: true },
  });

  return { avatarUrl: '' };
}

export async function getEmployeePermissionsConfig(employeeId: string) {
  const profile = await getEmployeeAdminProfile(employeeId);
  const roles = await RoleModel.find({ status: 'Active' })
    .sort({ isSystem: -1, name: 1 })
    .lean<RoleLean[]>()
    .exec();

  return {
    employee: profile.employee,
    account: profile.account,
    assignedRoles: profile.permissions.assignedRoles,
    effectiveModules: profile.permissions.effectiveModules,
    sensitiveGrants: profile.permissions.sensitiveGrants,
    availableRoles: roles.map((r) => ({
      id: r._id.toHexString(),
      code: r.code,
      name: r.name,
      description: r.description,
      type: r.type,
      isSystem: r.isSystem,
      category: r.category,
      permissions: serializeRolePermissions(r.permissions),
      sensitiveGrants: r.sensitiveGrants ?? [],
    })),
    moduleIds: PERMISSION_MODULE_IDS,
    actions: PERMISSION_ACTIONS,
    scopes: PERMISSION_SCOPES,
  };
}

export interface UpdateEmployeePermissionsInput {
  primaryRoleCode: string;
  additionalRoleCodes?: string[];
  customModuleOverrides?: Record<
    string,
    { actions: PermissionAction[]; scope: PermissionScope }
  >;
  reason?: string;
}

export async function updateEmployeePermissions(
  employeeId: string,
  input: UpdateEmployeePermissionsInput,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await resolveEmployeeOrThrow(employeeId);
  const user = employee.userId
    ? await UserModel.findOne({ _id: employee.userId, isDeleted: false })
        .lean<UserLean | null>()
        .exec()
    : null;

  if (actor.user.primaryRole !== 'SUPER_ADMIN') {
    if (employee._id.toHexString() === actor.employee.id) {
      throw new PermissionDeniedError('You cannot modify your own permissions.');
    }
    if (input.primaryRoleCode === 'SUPER_ADMIN') {
      throw new PermissionDeniedError('Only a Super Admin can assign the Super Admin role.');
    }
  }

  if (user?.primaryRole === 'SUPER_ADMIN' && input.primaryRoleCode !== 'SUPER_ADMIN') {
    const remainingAdmins = await UserModel.countDocuments({
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isDeleted: false,
      _id: { $ne: user._id },
    }).exec();
    if (remainingAdmins === 0) {
      throw new ConflictError('Cannot demote the final active Super Admin account.');
    }
  }

  const primaryRole = await RoleModel.findOne({
    code: input.primaryRoleCode,
    status: 'Active',
  })
    .lean<RoleLean | null>()
    .exec();

  if (!primaryRole) {
    throw new NotFoundError(`Role '${input.primaryRoleCode}' was not found or is inactive.`);
  }

  // Prevent privilege escalation if non-SuperAdmin grants custom overrides
  if (input.customModuleOverrides && actor.user.primaryRole !== 'SUPER_ADMIN') {
    for (const [modId, reqGrant] of Object.entries(input.customModuleOverrides)) {
      const actorGrant = actor.effectiveGrants.modules[modId as PermissionModuleId];
      if (!actorGrant) {
        throw new PermissionDeniedError(
          `Cannot grant permissions on module '${modId}' that you do not hold.`
        );
      }
      if (SCOPE_RANK[reqGrant.scope] > SCOPE_RANK[actorGrant.scope]) {
        throw new PermissionDeniedError(
          `Cannot grant '${reqGrant.scope}' scope on '${modId}'.`
        );
      }
      for (const act of reqGrant.actions) {
        if (!actorGrant.actions.includes(act)) {
          throw new PermissionDeniedError(
            `Cannot grant '${act}' action on '${modId}'.`
          );
        }
      }
    }
  }

  const roleCodes = new Set<string>([primaryRole.code]);
  for (const extra of input.additionalRoleCodes ?? []) {
    if (extra && extra !== primaryRole.code) roleCodes.add(extra);
  }

  const extraRoles = await RoleModel.find({
    code: { $in: Array.from(roleCodes) },
    status: 'Active',
  })
    .lean<RoleLean[]>()
    .exec();

  const roleMap = new Map<string, RoleLean>();
  for (const r of extraRoles) roleMap.set(r.code, r);

  let customRoleDoc: RoleLean | null = null;
  if (input.customModuleOverrides && Object.keys(input.customModuleOverrides).length > 0) {
    const customCode = `CUSTOM_EMP_${employee.employeeCode}`;
    const existingCustom = await RoleModel.findOne({ code: customCode })
      .lean<RoleLean | null>()
      .exec();

    const permMap = new Map<string, { actions: PermissionAction[]; scope: PermissionScope }>();
    for (const [k, v] of Object.entries(input.customModuleOverrides)) {
      if (v.actions.length > 0) {
        permMap.set(k, { actions: v.actions, scope: v.scope });
      }
    }

    if (existingCustom) {
      await RoleModel.updateOne(
        { _id: existingCustom._id },
        {
          $set: {
            status: 'Active',
            permissions: permMap,
            updatedBy: new Types.ObjectId(actor.user.id),
          },
        }
      ).exec();
      customRoleDoc = { ...existingCustom, permissions: permMap };
    } else {
      const created = await RoleModel.create({
        code: customCode,
        name: `${employee.fullName} Custom Overrides`,
        description: `Individual permission overrides for ${employee.employeeCode}`,
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        category: 'Employee Overrides',
        status: 'Active',
        permissions: permMap,
        sensitiveGrants: [],
        createdBy: new Types.ObjectId(actor.user.id),
      });
      customRoleDoc = created.toObject() as RoleLean;
    }
  }

  await withDatabaseTransaction(async (dbSession) => {
    await EmployeeRoleAssignmentModel.updateMany(
      { employeeId: employee._id, status: 'Active' },
      { $set: { status: 'Revoked', revokedAt: new Date() } },
      { session: dbSession }
    ).exec();

    const assignmentsToCreate: Array<Record<string, unknown>> = [];
    for (const code of roleCodes) {
      const r = roleMap.get(code);
      if (!r) continue;
      assignmentsToCreate.push({
        employeeId: employee._id,
        userId: employee.userId ?? null,
        roleId: r._id,
        roleCode: r.code,
        isPrimary: r.code === primaryRole.code,
        status: 'Active',
        assignedBy: new Types.ObjectId(actor.user.id),
        assignedAt: new Date(),
      });
    }
    if (customRoleDoc) {
      assignmentsToCreate.push({
        employeeId: employee._id,
        userId: employee.userId ?? null,
        roleId: customRoleDoc._id,
        roleCode: customRoleDoc.code,
        isPrimary: false,
        status: 'Active',
        assignedBy: new Types.ObjectId(actor.user.id),
        assignedAt: new Date(),
      });
    }

    if (assignmentsToCreate.length > 0) {
      await EmployeeRoleAssignmentModel.insertMany(assignmentsToCreate, {
        session: dbSession,
      });
    }

    if (user && USER_ROLE_SET.has(primaryRole.code)) {
      await UserModel.updateOne(
        { _id: user._id },
        { $set: { primaryRole: primaryRole.code as UserRole } },
        { session: dbSession }
      ).exec();
    }

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'permissions',
        action: 'ROLE_PERMISSIONS_UPDATED',
        targetResource: 'permissions',
        targetId: employee._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { primaryRoleCode: primaryRole.code, reason: input.reason?.trim() },
      },
      dbSession
    );
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'ROLE_ASSIGNED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
  });

  return getEmployeePermissionsConfig(employeeId);
}

export interface ResetEmployeePasswordInput {
  mode: 'temporary_password' | 'reset_link';
  temporaryPassword?: string;
  forceChangeOnNextLogin?: boolean;
  revokeActiveSessions?: boolean;
  notifyEmployee?: boolean;
}

export async function resetEmployeePassword(
  employeeId: string,
  input: ResetEmployeePasswordInput,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await resolveEmployeeOrThrow(employeeId);
  if (!employee.userId) {
    throw new ValidationError(
      'This employee does not have a provisioned CRM login account yet.'
    );
  }

  const user = await UserModel.findOne({
    _id: employee.userId,
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('Linked CRM user account was not found.');
  }

  if (user.primaryRole === 'SUPER_ADMIN' && actor.user.primaryRole !== 'SUPER_ADMIN') {
    throw new PermissionDeniedError(
      'Only a Super Admin can reset another Super Admin password.'
    );
  }

  let resetLinkIssued = false;
  let expiresAtIso: string | null = null;

  if (input.mode === 'temporary_password') {
    if (!input.temporaryPassword) {
      throw new ValidationError('Temporary password is required.');
    }
    const passwordHash = await hashPassword(input.temporaryPassword);
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          failedLoginAttempts: 0,
          lockoutUntil: null,
          resetPasswordTokenHash: null,
          resetPasswordExpiresAt: null,
        },
      }
    ).exec();
  } else {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    expiresAtIso = expiresAt.toISOString();
    resetLinkIssued = true;

    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: expiresAt,
        },
      }
    ).exec();
  }

  let revokedSessionCount = 0;
  if (input.revokeActiveSessions !== false) {
    const res = await SessionModel.updateMany(
      { userId: user._id, revokedAt: null },
      {
        $set: {
          revokedAt: new Date(),
          revokedReason: 'ADMIN_PASSWORD_RESET',
        },
      }
    ).exec();
    revokedSessionCount = res.modifiedCount ?? 0;
  }

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'SESSION_REVOKED',
    targetResource: 'accounts',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
  });

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'accounts',
    action: 'PASSWORD_CHANGED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { mode: input.mode, revokedSessionCount },
  });

  return {
    employeeId: employee._id.toHexString(),
    userId: user._id.toHexString(),
    email: user.email,
    mode: input.mode,
    resetLinkIssued,
    expiresAt: expiresAtIso,
    revokedSessionCount,
    forceChangeOnNextLogin: Boolean(input.forceChangeOnNextLogin),
    notifyEmployee: Boolean(input.notifyEmployee),
  };
}

export async function resendActivationEmail(
  employeeId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await resolveEmployeeOrThrow(employeeId);
  if (!employee.userId) {
    throw new ValidationError(
      'This employee does not have a provisioned CRM login account yet.'
    );
  }

  const user = await UserModel.findOne({
    _id: employee.userId,
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('Linked CRM user account was not found.');
  }

  if (user.status !== 'INVITED') {
    throw new ValidationError('Account is not in invited status.');
  }

  // Generate new setup token
  const rawSetupToken = generateOpaqueToken();
  const inviteTokenHash = hashOpaqueToken(rawSetupToken);
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        inviteTokenHash,
        inviteExpiresAt: expiresAt,
      },
    }
  ).exec();

  // Send activation email
  await enqueueAccountInvitationEmail({
    employeeId: employee._id.toHexString(),
    employeeEmail: user.email,
    employeeName: employee.fullName,
    role: user.primaryRole,
    setupToken: rawSetupToken,
    expiresAt,
    invitedByName: actor.employee?.fullName,
  });

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'ACCOUNT_PROVISIONED',
    targetResource: 'accounts',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
    primaryRole: actor.user.primaryRole,
    metadata: { action: 'RESEND_ACTIVATION', employeeId: employee._id.toHexString() },
  });

  return {
    employeeId: employee._id.toHexString(),
    userId: user._id.toHexString(),
    email: user.email,
    resent: true,
  };
}

export async function deactivateEmployeeAdmin(
  employeeId: string,
  input: {
    reason: string;
    effectiveDate?: string;
    notes?: string;
    employmentStatus?: 'Inactive' | 'Exited';
  },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await resolveEmployeeOrThrow(employeeId);

  if (employee._id.toHexString() === actor.employee.id) {
    throw new ConflictError('Administrators cannot deactivate their own employee record.');
  }

  const targetStatus = input.employmentStatus ?? 'Inactive';
  let revokedSessionCount = 0;

  if (employee.userId) {
    const user = await UserModel.findOne({
      _id: employee.userId,
      isDeleted: false,
    })
      .lean<UserLean | null>()
      .exec();

    if (user && user.status !== 'DEACTIVATED') {
      const accountRes = await updateAdminAccountStatus(
        user._id.toHexString(),
        {
          status: 'DEACTIVATED',
          reason: `${input.reason}${input.notes ? ` — ${input.notes}` : ''}`,
        },
        actor,
        ctx
      );
      revokedSessionCount = accountRes.revokedSessionCount;
    }
  }

  await EmployeeModel.updateOne(
    { _id: employee._id },
    { $set: { employmentStatus: targetStatus } }
  ).exec();

  await HRRecordModel.updateOne(
    { employeeId: employee._id },
    {
      $set: {
        employmentStatus: targetStatus,
        ...(input.effectiveDate ? { exitDate: input.effectiveDate } : {}),
      },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'employees',
    action: 'ACCOUNT_DEACTIVATED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { reason: input.reason, effectiveDate: input.effectiveDate },
  });

  return {
    employeeId: employee._id.toHexString(),
    employmentStatus: targetStatus,
    revokedSessionCount,
    accountStatus: employee.userId ? 'DEACTIVATED' : null,
  };
}

export async function reactivateEmployeeAdmin(
  employeeId: string,
  input: { reason?: string },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const employee = await resolveEmployeeOrThrow(employeeId);

  await EmployeeModel.updateOne(
    { _id: employee._id },
    { $set: { employmentStatus: 'Active' } }
  ).exec();

  await HRRecordModel.updateOne(
    { employeeId: employee._id },
    { $set: { employmentStatus: 'Active' } }
  ).exec();

  let accountStatus: string | null = null;
  if (employee.userId) {
    const user = await UserModel.findOne({
      _id: employee.userId,
      isDeleted: false,
    })
      .lean<UserLean | null>()
      .exec();

    if (user && (user.status === 'DEACTIVATED' || user.status === 'SUSPENDED')) {
      const accountRes = await updateAdminAccountStatus(
        user._id.toHexString(),
        {
          status: 'ACTIVE',
          reason: input.reason?.trim() || 'Employee reactivated by administrator',
        },
        actor,
        ctx
      );
      accountStatus = accountRes.account.status;
    } else if (user) {
      accountStatus = user.status;
    }
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'employees',
    action: 'ACCOUNT_REACTIVATED',
    targetResource: 'employees',
    targetId: employee._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { reason: input.reason?.trim() || 'Employee reactivated by administrator' },
  });

  return {
    employeeId: employee._id.toHexString(),
    employmentStatus: 'Active',
    accountStatus,
  };
}
