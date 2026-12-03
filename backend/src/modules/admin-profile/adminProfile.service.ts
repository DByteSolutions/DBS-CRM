import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  AuditLogModel,
  SessionModel,
} from '../../models/access/index.js';
import {
  EmployeeModel,
  IEmployee,
  IUser,
  TeamMembershipModel,
  TeamModel,
  UserModel,
} from '../../models/identity/index.js';
import { SystemSettingsModel } from '../../models/index.js';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateBackupCodes,
  generateTotpSecretBase32,
  verifyTotpCode,
} from '../auth/mfa.service.js';
import { hashPassword, verifyPassword } from '../auth/password.service.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import { deriveEmployeeInitials } from '../employees/employeeCreation.service.js';
import {
  ChangeAdminPasswordBody,
  ListAdminLogsQuery,
  UpdateAdminPreferencesBody,
  UpdateAdminProfileBody,
  UpdatePortalSettingsBody,
  UpdateSecurityPreferencesBody,
  UploadImageAssetBody,
} from './adminProfile.validation.js';

const AVATAR_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'avatars');
const BRANDING_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'branding');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_TYPES: Record<string, { ext: string; mime: string }> = {
  'image/png': { ext: 'png', mime: 'image/png' },
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/jpg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/webp': { ext: 'webp', mime: 'image/webp' },
};

const MANDATORY_MFA_ROLES = new Set(['SUPER_ADMIN', 'FINANCE', 'HR']);

type EmployeeLean = IEmployee & { _id: Types.ObjectId };
type UserLean = IUser & { _id: Types.ObjectId };

function detectImageMagic(buffer: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function parseImageBuffer(input: UploadImageAssetBody): {
  buffer: Buffer;
  ext: string;
  mime: string;
} {
  const normalizedMime = input.mimeType.toLowerCase().trim();
  if (!ALLOWED_IMAGE_TYPES[normalizedMime]) {
    throw new ValidationError('Only JPG, JPEG, PNG, and WEBP images are supported.');
  }
  const rawBase64 = input.fileBase64.includes(',')
    ? input.fileBase64.split(',').pop() ?? ''
    : input.fileBase64;
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new ValidationError('Image size must be between 1 byte and 2 MB.');
  }
  const detected = detectImageMagic(buffer);
  if (!detected) {
    throw new ValidationError('Uploaded file signature does not match a valid PNG, JPG, or WEBP image.');
  }
  const spec = ALLOWED_IMAGE_TYPES[detected];
  return { buffer, ext: spec.ext, mime: spec.mime };
}

function parseDeviceLabel(userAgent?: string): { device: string; browser: string } {
  const ua = userAgent || '';
  const device = /iPhone|iPad/i.test(ua)
    ? 'iOS Device'
    : /Android/i.test(ua)
      ? 'Android Device'
      : /Mac OS X|Macintosh/i.test(ua)
        ? 'MacBook / macOS'
        : /Windows/i.test(ua)
          ? 'Windows PC'
          : /Linux/i.test(ua)
            ? 'Linux Workstation'
            : 'Web Client';

  const browser = /Edg\//i.test(ua)
    ? 'Microsoft Edge'
    : /Chrome\//i.test(ua)
      ? 'Google Chrome'
      : /Safari\//i.test(ua) && !/Chrome/i.test(ua)
        ? 'Apple Safari'
        : /Firefox\//i.test(ua)
          ? 'Mozilla Firefox'
          : 'API / Browser';
  return { device, browser };
}

async function resolveAdminContext(actor: AuthenticatedActor) {
  const [user, employee, settings, memberships, allTeamsCount] = await Promise.all([
    UserModel.findOne({ _id: new Types.ObjectId(actor.user.id), isDeleted: false })
      .lean<UserLean | null>()
      .exec(),
    EmployeeModel.findOne({ _id: new Types.ObjectId(actor.employee.id), isDeleted: false })
      .lean<EmployeeLean | null>()
      .exec(),
    SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
      .sort({ version: -1 })
      .lean()
      .exec(),
    TeamMembershipModel.find({ employeeId: new Types.ObjectId(actor.employee.id) })
      .lean()
      .exec(),
    TeamModel.countDocuments({ isDeleted: false }).exec(),
  ]);

  if (!user || !employee) {
    throw new NotFoundError('Administrator profile record was not found.');
  }

  return { user, employee, settings, memberships, allTeamsCount };
}

export async function getAdminProfileOverview(actor: AuthenticatedActor) {
  const { user, employee, settings, memberships, allTeamsCount } =
    await resolveAdminContext(actor);

  const isSuperAdmin = user.primaryRole === 'SUPER_ADMIN';
  const orgName =
    (settings as { companyProfile?: { displayName?: string } } | null)?.companyProfile
      ?.displayName || 'Dream Byte Solutions';

  return {
    profile: {
      userId: user._id.toHexString(),
      employeeId: employee._id.toHexString(),
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      email: user.email,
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
      designation: employee.designation,
      department: employee.department,
      primaryRole: user.primaryRole,
      roleDisplay: actor.roleAssignments[0]?.roleName || user.primaryRole,
      accountStatus: user.status,
      joinDate: employee.joinDate,
      memberSince: user.createdAt?.toISOString() ?? employee.createdAt?.toISOString(),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      initials: employee.initials,
      avatarUrl: employee.avatarUrl ?? '',
      organizationName: orgName,
      mfaEnabled: Boolean(user.totpEnabled),
      mfaMandatory: MANDATORY_MFA_ROLES.has(user.primaryRole),
    },
    summary: {
      role: actor.roleAssignments[0]?.roleName || user.primaryRole,
      accessLevel: isSuperAdmin ? 'Full System Access' : 'Role-Scoped Access',
      managedTeams: isSuperAdmin
        ? `All Teams (${allTeamsCount})`
        : `${memberships.length} Assigned Team(s)`,
      managedDepartments: isSuperAdmin ? 'All Departments' : employee.department,
      canManagePortalSettings:
        isSuperAdmin || Boolean(actor.effectiveGrants.modules.settings?.actions.includes('edit')),
    },
  };
}

export async function updateMyAdminProfile(
  actor: AuthenticatedActor,
  input: UpdateAdminProfileBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const existing = await EmployeeModel.findOne({
    _id: new Types.ObjectId(actor.employee.id),
    isDeleted: false,
  })
    .lean<EmployeeLean | null>()
    .exec();

  if (!existing) {
    throw new NotFoundError('Employee profile not found.');
  }

  const updates: Record<string, unknown> = {};
  if (input.fullName !== undefined) {
    updates.fullName = input.fullName.trim();
    updates.initials = deriveEmployeeInitials(input.fullName.trim());
  }
  if (input.workPhone !== undefined) updates.workPhone = input.workPhone.trim();
  if (input.alternatePhone !== undefined) updates.alternatePhone = input.alternatePhone.trim();
  if (input.dateOfBirth !== undefined) updates.dateOfBirth = input.dateOfBirth.trim();
  if (input.gender !== undefined) updates.gender = input.gender.trim();
  if (input.address !== undefined) updates.address = input.address;

  if (Object.keys(updates).length > 0) {
    await EmployeeModel.updateOne({ _id: existing._id }, { $set: updates }).exec();
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'EMPLOYEE_DIRECTORY_UPDATED',
    targetResource: 'admin_profile',
    targetId: existing._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { note: 'Administrator updated personal profile information' },
  });

  return getAdminProfileOverview(actor);
}

export async function uploadMyAdminAvatar(
  actor: AuthenticatedActor,
  input: UploadImageAssetBody,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ avatarUrl: string }> {
  const { buffer, ext } = parseImageBuffer(input);
  await fs.mkdir(AVATAR_UPLOAD_ROOT, { recursive: true });

  const existingFiles = await fs.readdir(AVATAR_UPLOAD_ROOT).catch(() => []);
  for (const file of existingFiles) {
    if (file.startsWith(`${actor.employee.id}-`)) {
      await fs.unlink(path.join(AVATAR_UPLOAD_ROOT, file)).catch(() => {});
    }
  }

  const fileKey = `${actor.employee.id}-${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(AVATAR_UPLOAD_ROOT, fileKey), buffer);

  // Uses existing employee avatar endpoint so all avatar consumers work seamlessly
  const avatarUrl = `/api/v1/employees/${actor.employee.id}/avatar?v=${Date.now()}`;
  await EmployeeModel.updateOne(
    { _id: new Types.ObjectId(actor.employee.id) },
    { $set: { avatarUrl } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'EMPLOYEE_DIRECTORY_UPDATED',
    targetResource: 'admin_profile',
    targetId: actor.employee.id,
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { avatarUpdated: true, ext },
  });

  return { avatarUrl };
}

export async function removeMyAdminAvatar(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ avatarUrl: string }> {
  const existingFiles = await fs.readdir(AVATAR_UPLOAD_ROOT).catch(() => []);
  for (const file of existingFiles) {
    if (file.startsWith(`${actor.employee.id}-`)) {
      await fs.unlink(path.join(AVATAR_UPLOAD_ROOT, file)).catch(() => {});
    }
  }
  await EmployeeModel.updateOne(
    { _id: new Types.ObjectId(actor.employee.id) },
    { $set: { avatarUrl: '' } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'EMPLOYEE_DIRECTORY_UPDATED',
    targetResource: 'admin_profile',
    targetId: actor.employee.id,
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { avatarRemoved: true },
  });

  return { avatarUrl: '' };
}

export async function getAdminSecurityOverview(actor: AuthenticatedActor) {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+passwordHash')
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const [sessions, recentFailedLogins] = await Promise.all([
    SessionModel.find({
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActivityAt: -1 })
      .limit(20)
      .lean()
      .exec(),
    AuditLogModel.countDocuments({
      actorUserId: user._id,
      action: 'LOGIN_FAILED',
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    }).exec(),
  ]);

  const mfaEnabled = Boolean(user.totpEnabled);
  const mfaMandatory = MANDATORY_MFA_ROLES.has(user.primaryRole);
  const hasPassword = Boolean(user.passwordHash);
  const hasRecovery = Boolean(
    user.recoveryOptions?.recoveryEmail || user.recoveryOptions?.recoveryPhone
  );
  const noUnusualActivity = recentFailedLogins < 3;

  // Transparently calculated from actual security signals (4 signals * 25%)
  const signals = [hasPassword, mfaEnabled, hasRecovery, noUnusualActivity];
  const scorePercent = Math.round(
    (signals.filter(Boolean).length / signals.length) * 100
  );

  return {
    mfa: {
      enabled: mfaEnabled,
      mandatory: mfaMandatory,
      policyMessage: mfaMandatory
        ? `MFA is required for ${user.primaryRole} accounts.`
        : 'MFA is optional for your role.',
    },
    securityPreferences: {
      notifyNewLogins: user.securityPreferences?.notifyNewLogins ?? true,
      requireMfaAllLogins: mfaMandatory
        ? true
        : (user.securityPreferences?.requireMfaAllLogins ?? false),
    },
    recoveryOptions: {
      recoveryEmail: user.recoveryOptions?.recoveryEmail ?? '',
      recoveryEmailVerified: Boolean(user.recoveryOptions?.recoveryEmailVerified),
      recoveryPhone: user.recoveryOptions?.recoveryPhone ?? '',
      recoveryPhoneVerified: Boolean(user.recoveryOptions?.recoveryPhoneVerified),
    },
    securityStatus: {
      scorePercent,
      strongPassword: hasPassword,
      mfaConfigured: mfaEnabled,
      recoveryConfigured: hasRecovery,
      noUnusualActivity,
      recentFailedLogins,
    },
    activeSessions: sessions.map((s) => {
      const parsed = parseDeviceLabel((s as { userAgent?: string }).userAgent);
      return {
        id: (s._id as Types.ObjectId).toHexString(),
        device: parsed.device,
        browser: parsed.browser,
        ipAddress: (s as { ipAddress?: string }).ipAddress || 'Unknown',
        lastActivityAt: (s as { lastActivityAt?: Date }).lastActivityAt?.toISOString() ?? '',
        expiresAt: (s as { expiresAt?: Date }).expiresAt?.toISOString() ?? '',
        assuranceLevel: (s as { assuranceLevel?: string }).assuranceLevel ?? 'PASSWORD',
        isCurrent: (s._id as Types.ObjectId).toHexString() === actor.session.sessionId,
      };
    }),
  };
}

export async function changeMyAdminPassword(
  actor: AuthenticatedActor,
  input: ChangeAdminPasswordBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (input.newPassword !== input.confirmPassword) {
    throw new ValidationError('New password and confirmation password do not match.');
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+passwordHash')
    .lean<UserLean | null>()
    .exec();

  if (!user || !user.passwordHash) {
    throw new NotFoundError('User password credentials not found.');
  }

  const currentValid = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!currentValid) {
    throw new PermissionDeniedError('Current password is incorrect.');
  }

  const sameAsOld = await verifyPassword(user.passwordHash, input.newPassword);
  if (sameAsOld) {
    throw new ValidationError('New password must be different from your current password.');
  }

  const newHash = await hashPassword(input.newPassword);
  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash: newHash,
        failedLoginAttempts: 0,
        lockoutUntil: null,
      },
    }
  ).exec();

  let revokedOtherCount = 0;
  if (input.revokeOtherSessions) {
    const res = await SessionModel.updateMany(
      {
        userId: user._id,
        _id: { $ne: new Types.ObjectId(actor.session.sessionId) },
        revokedAt: null,
      },
      { $set: { revokedAt: new Date(), revokedReason: 'PASSWORD_CHANGED' } }
    ).exec();
    revokedOtherCount = res.modifiedCount ?? 0;
  }

  await recordAuditEvent({
    actorUserId: user._id.toHexString(),
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'PASSWORD_CHANGED',
    targetResource: 'admin_profile',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { revokedOtherCount },
  });

  return { changed: true, revokedOtherCount };
}

export async function enrollMyAdminMfa(actor: AuthenticatedActor) {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const secretBase32 = generateTotpSecretBase32();
  const encrypted = encryptTotpSecret(secretBase32);

  await UserModel.updateOne(
    { _id: user._id },
    { $set: { pendingTotpSecretEncrypted: encrypted } }
  ).exec();

  return {
    secretBase32,
    otpauthUri: buildOtpAuthUri({ email: user.email, secretBase32 }),
  };
}

export async function verifyMyAdminMfa(
  actor: AuthenticatedActor,
  code: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+pendingTotpSecretEncrypted +totpSecretEncrypted')
    .lean<UserLean | null>()
    .exec();

  if (!user || !user.pendingTotpSecretEncrypted) {
    throw new ValidationError('No pending MFA enrollment found. Start enrollment first.');
  }

  const secretBase32 = decryptTotpSecret(user.pendingTotpSecretEncrypted);
  const step = verifyTotpCode({ secretBase32, code });
  if (step === null) {
    throw new ValidationError('Invalid or expired 6-digit authenticator code.');
  }

  const { rawCodes, hashes } = generateBackupCodes(8);

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        totpEnabled: true,
        totpSecretEncrypted: user.pendingTotpSecretEncrypted,
        lastTotpStep: step,
        backupCodesHash: hashes,
      },
      $unset: { pendingTotpSecretEncrypted: '' },
    }
  ).exec();

  await SessionModel.updateOne(
    { _id: new Types.ObjectId(actor.session.sessionId) },
    { $set: { assuranceLevel: 'MFA_VERIFIED' } }
  ).exec();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'MFA_ENROLLED',
    targetResource: 'admin_profile',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
  });

  return { enabled: true, backupCodes: rawCodes };
}

export async function disableMyAdminMfa(
  actor: AuthenticatedActor,
  input: { currentPassword: string; code: string },
  ctx: { requestId: string; ipAddress?: string }
) {
  if (MANDATORY_MFA_ROLES.has(actor.user.primaryRole)) {
    throw new PermissionDeniedError(
      `Two-factor authentication is mandatory for ${actor.user.primaryRole} accounts and cannot be disabled.`
    );
  }

  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+passwordHash +totpSecretEncrypted +lastTotpStep')
    .lean<UserLean | null>()
    .exec();

  if (!user || !user.passwordHash || !user.totpEnabled || !user.totpSecretEncrypted) {
    throw new ValidationError('Two-factor authentication is not currently enabled.');
  }

  const pwOk = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!pwOk) {
    throw new PermissionDeniedError('Current password is incorrect.');
  }

  const secretBase32 = decryptTotpSecret(user.totpSecretEncrypted);
  const step = verifyTotpCode({
    secretBase32,
    code: input.code,
    lastUsedStep: user.lastTotpStep,
  });
  if (step === null) {
    throw new ValidationError('Invalid 6-digit authenticator code.');
  }

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: { totpEnabled: false },
      $unset: {
        totpSecretEncrypted: '',
        pendingTotpSecretEncrypted: '',
        backupCodesHash: '',
      },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: user._id.toHexString(),
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'SETTINGS_UPDATED',
    targetResource: 'admin_profile',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { mfaDisabled: true },
  });

  return { enabled: false };
}

export async function updateMySecurityPreferences(
  actor: AuthenticatedActor,
  input: UpdateSecurityPreferencesBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .select('+passwordHash')
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const isChangingRecovery =
    input.recoveryEmail !== undefined || input.recoveryPhone !== undefined;
  if (isChangingRecovery) {
    if (!input.currentPasswordForRecovery) {
      throw new ValidationError(
        'Current password verification is required to update recovery options.'
      );
    }
    const ok = await verifyPassword(user.passwordHash, input.currentPasswordForRecovery);
    if (!ok) {
      throw new PermissionDeniedError('Current password verification failed.');
    }
  }

  const mfaMandatory = MANDATORY_MFA_ROLES.has(user.primaryRole);
  const updates: Record<string, unknown> = {};
  if (input.notifyNewLogins !== undefined) {
    updates['securityPreferences.notifyNewLogins'] = input.notifyNewLogins;
  }
  if (input.requireMfaAllLogins !== undefined) {
    updates['securityPreferences.requireMfaAllLogins'] = mfaMandatory
      ? true
      : input.requireMfaAllLogins;
  }
  if (input.recoveryEmail !== undefined) {
    updates['recoveryOptions.recoveryEmail'] = input.recoveryEmail.trim().toLowerCase();
    updates['recoveryOptions.recoveryEmailVerified'] = Boolean(input.recoveryEmail.trim());
  }
  if (input.recoveryPhone !== undefined) {
    updates['recoveryOptions.recoveryPhone'] = input.recoveryPhone.trim();
    updates['recoveryOptions.recoveryPhoneVerified'] = Boolean(input.recoveryPhone.trim());
  }

  if (Object.keys(updates).length > 0) {
    await UserModel.updateOne({ _id: user._id }, { $set: updates }).exec();
  }

  await recordAuditEvent({
    actorUserId: user._id.toHexString(),
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'SETTINGS_UPDATED',
    targetResource: 'admin_profile',
    targetId: user._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { securityPreferencesUpdated: true },
  });

  return getAdminSecurityOverview(actor);
}

export async function getMyAdminPreferences(actor: AuthenticatedActor) {
  const user = await UserModel.findOne({
    _id: new Types.ObjectId(actor.user.id),
    isDeleted: false,
  })
    .lean<UserLean | null>()
    .exec();

  if (!user) {
    throw new NotFoundError('User account not found.');
  }

  const prefs = user.preferences ?? {};
  return {
    notifications: {
      enabled: prefs.notifications?.enabled ?? true,
      projectTaskUpdates: prefs.notifications?.projectTaskUpdates ?? true,
      teamEmployeeUpdates: prefs.notifications?.teamEmployeeUpdates ?? true,
      systemSecurityAlerts: true, // Always enabled for security-critical alerts
    },
    emailAlerts: {
      dailySummary: prefs.emailAlerts?.dailySummary ?? true,
      projectUpdates: prefs.emailAlerts?.projectUpdates ?? true,
      employeeHrUpdates: prefs.emailAlerts?.employeeHrUpdates ?? false,
      securityAlerts: true,
    },
    inApp: {
      mentionsAssignments: prefs.inApp?.mentionsAssignments ?? true,
      approvalsRequests: prefs.inApp?.approvalsRequests ?? true,
      announcements: prefs.inApp?.announcements ?? false,
    },
    display: {
      language: prefs.display?.language ?? 'English (India)',
      timezone: 'Asia/Kolkata',
      dateFormat: prefs.display?.dateFormat ?? 'DD MMM, YYYY',
      currencyDisplay: 'INR',
      theme: prefs.display?.theme ?? 'light',
    },
    dashboardDefault: prefs.dashboardDefault ?? '/dashboard',
    tableDensity: prefs.tableDensity ?? 'comfortable',
  };
}

export async function updateMyAdminPreferences(
  actor: AuthenticatedActor,
  input: UpdateAdminPreferencesBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const updates: Record<string, unknown> = {};
  if (input.notifications) {
    if (input.notifications.enabled !== undefined) {
      updates['preferences.notifications.enabled'] = input.notifications.enabled;
    }
    if (input.notifications.projectTaskUpdates !== undefined) {
      updates['preferences.notifications.projectTaskUpdates'] =
        input.notifications.projectTaskUpdates;
    }
    if (input.notifications.teamEmployeeUpdates !== undefined) {
      updates['preferences.notifications.teamEmployeeUpdates'] =
        input.notifications.teamEmployeeUpdates;
    }
    updates['preferences.notifications.systemSecurityAlerts'] = true;
  }
  if (input.emailAlerts) {
    if (input.emailAlerts.dailySummary !== undefined) {
      updates['preferences.emailAlerts.dailySummary'] = input.emailAlerts.dailySummary;
    }
    if (input.emailAlerts.projectUpdates !== undefined) {
      updates['preferences.emailAlerts.projectUpdates'] = input.emailAlerts.projectUpdates;
    }
    if (input.emailAlerts.employeeHrUpdates !== undefined) {
      updates['preferences.emailAlerts.employeeHrUpdates'] =
        input.emailAlerts.employeeHrUpdates;
    }
    updates['preferences.emailAlerts.securityAlerts'] = true;
  }
  if (input.inApp) {
    if (input.inApp.mentionsAssignments !== undefined) {
      updates['preferences.inApp.mentionsAssignments'] = input.inApp.mentionsAssignments;
    }
    if (input.inApp.approvalsRequests !== undefined) {
      updates['preferences.inApp.approvalsRequests'] = input.inApp.approvalsRequests;
    }
    if (input.inApp.announcements !== undefined) {
      updates['preferences.inApp.announcements'] = input.inApp.announcements;
    }
  }
  if (input.display) {
    if (input.display.language !== undefined) {
      updates['preferences.display.language'] = input.display.language;
    }
    if (input.display.dateFormat !== undefined) {
      updates['preferences.display.dateFormat'] = input.display.dateFormat;
    }
    if (input.display.theme !== undefined) {
      updates['preferences.display.theme'] = input.display.theme;
    }
    // Enforce CRM standards
    updates['preferences.display.timezone'] = 'Asia/Kolkata';
    updates['preferences.display.currencyDisplay'] = 'INR';
  }
  if (input.dashboardDefault !== undefined) {
    updates['preferences.dashboardDefault'] = input.dashboardDefault;
  }
  if (input.tableDensity !== undefined) {
    updates['preferences.tableDensity'] = input.tableDensity;
  }

  if (Object.keys(updates).length > 0) {
    await UserModel.updateOne(
      { _id: new Types.ObjectId(actor.user.id) },
      { $set: updates }
    ).exec();
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'admin_profile',
    action: 'SETTINGS_UPDATED',
    targetResource: 'admin_profile',
    targetId: actor.user.id,
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { personalPreferencesUpdated: true },
  });

  return getMyAdminPreferences(actor);
}

export async function getPortalSettingsOverview() {
  const doc = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
    .sort({ version: -1 })
    .lean()
    .exec();

  if (!doc) {
    throw new NotFoundError('Canonical organization_default system settings record was not found.');
  }

  const typed = doc as {
    companyProfile?: {
      displayName?: string;
      email?: string;
      phone?: string;
      officeAddress?: string;
      website?: string;
    };
    branding?: {
      appDisplayName?: string;
      portalLogoUrl?: string;
    };
    regional?: {
      timezone?: string;
      currency?: string;
      currencySymbol?: string;
    };
  };

  return {
    organizationName: typed.companyProfile?.displayName ?? 'Dream Byte Solutions',
    portalName: typed.branding?.appDisplayName ?? 'Dream Byte Solutions CRM',
    supportEmail: typed.companyProfile?.email ?? '',
    phone: typed.companyProfile?.phone ?? '',
    businessAddress: typed.companyProfile?.officeAddress ?? '',
    website: typed.companyProfile?.website ?? '',
    portalLogoUrl: typed.branding?.portalLogoUrl ?? '',
    timezone: typed.regional?.timezone ?? 'Asia/Kolkata',
    currency: `${typed.regional?.currency ?? 'INR'} (${typed.regional?.currencySymbol ?? '₹'})`,
    regionalSetting: 'India (INR - ₹)',
  };
}

export async function updatePortalSettingsOverview(
  actor: AuthenticatedActor,
  input: UpdatePortalSettingsBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' })
    .sort({ version: -1 })
    .exec();

  if (!doc) {
    throw new NotFoundError('Canonical organization_default system settings record was not found.');
  }

  await withDatabaseTransaction(async (dbSession) => {
    const sets: Record<string, unknown> = {
      updatedBy: new Types.ObjectId(actor.user.id),
    };
    if (input.organizationName !== undefined) {
      sets['companyProfile.displayName'] = input.organizationName;
      sets['branding.companyName'] = input.organizationName;
    }
    if (input.portalName !== undefined) {
      sets['branding.appDisplayName'] = input.portalName;
    }
    if (input.supportEmail !== undefined) {
      sets['companyProfile.email'] = input.supportEmail;
    }
    if (input.phone !== undefined) {
      sets['companyProfile.phone'] = input.phone;
    }
    if (input.businessAddress !== undefined) {
      sets['companyProfile.officeAddress'] = input.businessAddress;
    }
    if (input.website !== undefined) {
      sets['companyProfile.website'] = input.website;
    }

    await SystemSettingsModel.updateOne(
      { _id: doc._id },
      { $set: sets, $inc: { version: 1 } },
      { session: dbSession }
    ).exec();

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'settings',
        action: 'SETTINGS_UPDATED',
        targetResource: 'settings',
        targetId: doc._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { portalSettingsUpdated: true },
      },
      dbSession
    );
  });

  return getPortalSettingsOverview();
}

export async function uploadPortalBrandingLogo(
  actor: AuthenticatedActor,
  input: UploadImageAssetBody,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ portalLogoUrl: string }> {
  const { buffer, ext } = parseImageBuffer(input);
  await fs.mkdir(BRANDING_UPLOAD_ROOT, { recursive: true });

  const existingFiles = await fs.readdir(BRANDING_UPLOAD_ROOT).catch(() => []);
  for (const file of existingFiles) {
    if (file.startsWith('portal-logo-')) {
      await fs.unlink(path.join(BRANDING_UPLOAD_ROOT, file)).catch(() => {});
    }
  }

  const fileKey = `portal-logo-${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(BRANDING_UPLOAD_ROOT, fileKey), buffer);

  const portalLogoUrl = `/api/v1/admin/profile/portal-settings/logo?v=${Date.now()}`;
  await SystemSettingsModel.updateOne(
    { settingsKey: 'organization_default' },
    { $set: { 'branding.portalLogoUrl': portalLogoUrl, updatedBy: new Types.ObjectId(actor.user.id) } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'settings',
    action: 'SETTINGS_UPDATED',
    targetResource: 'settings',
    targetId: 'organization_default',
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { portalLogoUpdated: true, ext },
  });

  return { portalLogoUrl };
}

export async function getPortalBrandingLogoFile(): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  const files = await fs.readdir(BRANDING_UPLOAD_ROOT).catch(() => []);
  const match = files.find((f) => f.startsWith('portal-logo-'));
  if (!match) {
    throw new NotFoundError('Portal branding logo not found.');
  }
  const ext = path.extname(match).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const buffer = await fs.readFile(path.join(BRANDING_UPLOAD_ROOT, match));
  return { buffer, mimeType };
}

export async function removePortalBrandingLogo(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ portalLogoUrl: string }> {
  const files = await fs.readdir(BRANDING_UPLOAD_ROOT).catch(() => []);
  for (const file of files) {
    if (file.startsWith('portal-logo-')) {
      await fs.unlink(path.join(BRANDING_UPLOAD_ROOT, file)).catch(() => {});
    }
  }

  await SystemSettingsModel.updateOne(
    { settingsKey: 'organization_default' },
    { $set: { 'branding.portalLogoUrl': '', updatedBy: new Types.ObjectId(actor.user.id) } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'settings',
    action: 'SETTINGS_UPDATED',
    targetResource: 'settings',
    targetId: 'organization_default',
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { portalLogoRemoved: true },
  });

  return { portalLogoUrl: '' };
}

export async function revokeMySessionById(
  actor: AuthenticatedActor,
  sessionId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  if (!Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError('Invalid session identifier.');
  }
  if (sessionId === actor.session.sessionId) {
    throw new ConflictError('Cannot revoke your current active session from here; use Sign Out instead.');
  }

  const target = await SessionModel.findOne({
    _id: new Types.ObjectId(sessionId),
    userId: new Types.ObjectId(actor.user.id),
    revokedAt: null,
  }).exec();

  if (!target) {
    throw new NotFoundError('Active session not found.');
  }

  await SessionModel.updateOne(
    { _id: target._id },
    { $set: { revokedAt: new Date(), revokedReason: 'USER_REVOKED_SESSION' } }
  ).exec();

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'SESSION_REVOKED',
    targetResource: 'sessions',
    targetId: sessionId,
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
  });

  return { revokedSessionId: sessionId };
}

export async function revokeAllOtherMySessions(
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
) {
  const res = await SessionModel.updateMany(
    {
      userId: new Types.ObjectId(actor.user.id),
      _id: { $ne: new Types.ObjectId(actor.session.sessionId) },
      revokedAt: null,
    },
    { $set: { revokedAt: new Date(), revokedReason: 'USER_REVOKED_OTHER_SESSIONS' } }
  ).exec();

  const revokedCount = res.modifiedCount ?? 0;

  await recordSecurityAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    action: 'SESSION_REVOKED',
    targetResource: 'sessions',
    targetId: actor.user.id,
    requestId: ctx.requestId,
    ipAddress: ctx.ipAddress,
  });

  return { revokedCount };
}

export async function getMyLoginHistory(
  actor: AuthenticatedActor,
  query: ListAdminLogsQuery
) {
  const filter: Record<string, unknown> = {
    actorUserId: new Types.ObjectId(actor.user.id),
    action: { $in: ['LOGIN_SUCCEEDED', 'LOGIN_FAILED'] },
  };
  if (query.result && query.result !== 'ALL') {
    filter.outcome = query.result;
  }
  if (query.days) {
    filter.createdAt = { $gte: new Date(Date.now() - query.days * 24 * 60 * 60 * 1000) };
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total, totalLogins30d] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean()
      .exec(),
    AuditLogModel.countDocuments(filter).exec(),
    AuditLogModel.countDocuments({
      actorUserId: new Types.ObjectId(actor.user.id),
      action: 'LOGIN_SUCCEEDED',
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    }).exec(),
  ]);

  return {
    items: items.map((item) => ({
      id: (item._id as Types.ObjectId).toHexString(),
      timestamp: (item as { createdAt?: Date }).createdAt?.toISOString() ?? '',
      ipAddress: (item as { ipAddress?: string }).ipAddress || 'Internal',
      device: 'Web Session',
      browser: 'Authenticated Client',
      result: (item as { action?: string }).action === 'LOGIN_SUCCEEDED' ? 'Success' : 'Failed',
    })),
    total,
    page: query.page,
    limit: query.limit,
    totalLogins30d,
  };
}

export async function getMyAdminActivity(
  actor: AuthenticatedActor,
  query: ListAdminLogsQuery
) {
  const filter: Record<string, unknown> = {
    actorUserId: new Types.ObjectId(actor.user.id),
    action: { $nin: ['LOGIN_SUCCEEDED', 'LOGIN_FAILED'] },
  };
  if (query.search) {
    const safe = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { action: { $regex: safe, $options: 'i' } },
      { targetResource: { $regex: safe, $options: 'i' } },
      { reason: { $regex: safe, $options: 'i' } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean()
      .exec(),
    AuditLogModel.countDocuments(filter).exec(),
  ]);

  return {
    items: items.map((item) => ({
      id: (item._id as Types.ObjectId).toHexString(),
      action: String((item as { action?: string }).action ?? ''),
      target: String(
        (item as { targetResource?: string }).targetResource ||
          (item as { targetId?: string }).targetId ||
          'System'
      ),
      reason: String((item as { reason?: string }).reason ?? ''),
      timestamp: (item as { createdAt?: Date }).createdAt?.toISOString() ?? '',
      status: (item as { outcome?: string }).outcome === 'ALLOWED' ? 'Success' : 'Denied',
    })),
    total,
    page: query.page,
    limit: query.limit,
  };
}
