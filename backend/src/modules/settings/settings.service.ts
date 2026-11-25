import { Types, ClientSession } from 'mongoose';
import {
  AuditLogModel,
  HolidayModel,
  SystemSettingsModel,
} from '../../models/index.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import {
  HolidayDTO,
  SystemSettingsDTO,
  toHolidayDTO,
  toSystemSettingsDTO,
} from './settings.dto.js';

export interface SettingsActor {
  userId: string;
  employeeId?: string;
  actorName: string;
  roleCode: string;
}

const SINGLETON_KEY = 'organization_default';

async function getOrThrowSingleton() {
  const doc = await SystemSettingsModel.findOne({ settingsKey: SINGLETON_KEY })
    .sort({ version: -1 })
    .lean();
  if (!doc) {
    throw new NotFoundError(
      'Canonical organization_default system settings record was not found.'
    );
  }
  return doc;
}

function buildChangeEntries(
  category: string,
  prevObj: Record<string, unknown>,
  nextObj: Record<string, unknown>,
  actorName: string,
  reason?: string
) {
  const now = new Date().toISOString();
  const entries: Array<{
    category: string;
    fieldName: string;
    previousValue: string;
    newValue: string;
    changedBy: string;
    timestamp: string;
    reason?: string;
  }> = [];

  for (const [key, val] of Object.entries(nextObj)) {
    if (val === undefined) continue;
    const prevVal = prevObj[key];
    const prevStr = JSON.stringify(prevVal ?? '');
    const nextStr = JSON.stringify(val);
    if (prevStr !== nextStr) {
      entries.push({
        category,
        fieldName: key,
        previousValue: prevStr,
        newValue: nextStr,
        changedBy: actorName,
        timestamp: now,
        ...(reason ? { reason } : {}),
      });
    }
  }
  return entries;
}

export async function getSystemSettings(): Promise<{
  settings: SystemSettingsDTO;
  holidays: HolidayDTO[];
}> {
  const [doc, holidayDocs] = await Promise.all([
    getOrThrowSingleton(),
    HolidayModel.find({ isDeleted: false }).sort({ date: 1 }).lean(),
  ]);

  return {
    settings: toSystemSettingsDTO(doc),
    holidays: holidayDocs.map((h) =>
      toHolidayDTO(h as unknown as Parameters<typeof toHolidayDTO>[0])
    ),
  };
}

export async function updateSettingsSection<T extends Record<string, unknown>>(
  section:
    | 'companyProfile'
    | 'branding'
    | 'regional'
    | 'workingSchedule'
    | 'crmDefaults'
    | 'financeDefaults'
    | 'notifications',
  payload: T,
  actor: SettingsActor,
  requestId: string,
  options?: { expectedVersion?: number; reason?: string }
): Promise<SystemSettingsDTO> {
  return withDatabaseTransaction(async (session: ClientSession) => {
    const current = await SystemSettingsModel.findOne({ settingsKey: SINGLETON_KEY })
      .sort({ version: -1 })
      .session(session);

    if (!current) {
      throw new NotFoundError(
        'Canonical organization_default system settings record was not found.'
      );
    }

    if (
      options?.expectedVersion !== undefined &&
      current.version !== options.expectedVersion
    ) {
      throw new ConflictError(
        `Settings were modified by another administrator (expected v${options.expectedVersion}, current v${current.version}). Please refresh and try again.`
      );
    }

    const currentSection = (current[section] as unknown as Record<string, unknown>) ?? {};
    const updateFields: Record<string, unknown> = {};
    const cleanPayload: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(payload)) {
      if (value !== undefined) {
        updateFields[`${section}.${key}`] = value;
        cleanPayload[key] = value;
      }
    }

    if (section === 'workingSchedule' && Array.isArray(cleanPayload.workingDays)) {
      const days = cleanPayload.workingDays as number[];
      const uniqueDays = [...new Set(days)].sort((a, b) => a - b);
      const offDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !uniqueDays.includes(d));
      updateFields['workingSchedule.workingDays'] = uniqueDays;
      updateFields['workingSchedule.weeklyOffDays'] = offDays;
      cleanPayload.workingDays = uniqueDays;
    }

    if (Object.keys(updateFields).length === 0) {
      return toSystemSettingsDTO(current.toObject());
    }

    const changeEntries = buildChangeEntries(
      section,
      currentSection,
      cleanPayload,
      actor.actorName,
      options?.reason
    );

    const updated = await SystemSettingsModel.findOneAndUpdate(
      { _id: current._id, version: current.version },
      {
        $set: {
          ...updateFields,
          updatedBy: Types.ObjectId.isValid(actor.userId)
            ? new Types.ObjectId(actor.userId)
            : null,
        },
        $inc: { version: 1 },
        ...(changeEntries.length > 0
          ? { $push: { changeHistory: { $each: changeEntries, $position: 0, $slice: 200 } } }
          : {}),
      },
      { returnDocument: 'after', runValidators: true, session }
    );

    if (!updated) {
      throw new ConflictError(
        'Concurrent settings update detected. Please refresh and try again.'
      );
    }

    await AuditLogModel.create(
      [
        {
          actorUserId: Types.ObjectId.isValid(actor.userId)
            ? new Types.ObjectId(actor.userId)
            : null,
          actorEmployeeId: null,
          module: 'settings',
          action: 'SYSTEM_SETTINGS_UPDATED',
          targetResource: 'SystemSettings',
          targetId: String(updated._id),
          requestId,
          authorizedContext: {
            primaryRole: actor.roleCode,
            roleIds: [actor.roleCode],
          },
          sanitizedChanges: {
            section,
            version: updated.version,
            changedFields: Object.keys(cleanPayload),
            reason: options?.reason ?? null,
          },
        },
      ],
      { session }
    );

    return toSystemSettingsDTO(updated.toObject());
  });
}

export async function listHolidays(year?: number): Promise<HolidayDTO[]> {
  const filter: Record<string, unknown> = { isDeleted: false };
  if (year) {
    filter.year = year;
  }
  const docs = await HolidayModel.find(filter).sort({ date: 1 }).lean();
  return docs.map((h) => toHolidayDTO(h as unknown as Parameters<typeof toHolidayDTO>[0]));
}

export async function createHoliday(
  payload: { date: string; name: string; isMandatory?: boolean; description?: string; reason?: string },
  actor: SettingsActor,
  requestId: string
): Promise<HolidayDTO> {
  return withDatabaseTransaction(async (session: ClientSession) => {
    const existing = await HolidayModel.findOne({
      date: payload.date,
      isDeleted: false,
    }).session(session);

    if (existing) {
      throw new ConflictError(
        `A holiday is already scheduled on ${payload.date} (${existing.name}).`
      );
    }

    const year = Number(payload.date.slice(0, 4));
    const [created] = await HolidayModel.create(
      [
        {
          date: payload.date,
          name: payload.name,
          isMandatory: payload.isMandatory ?? true,
          description: payload.description,
          year,
          isDeleted: false,
        },
      ],
      { session }
    );

    await AuditLogModel.create(
      [
        {
          actorUserId: Types.ObjectId.isValid(actor.userId)
            ? new Types.ObjectId(actor.userId)
            : null,
          actorEmployeeId: null,
          module: 'settings',
          action: 'HOLIDAY_CREATED',
          targetResource: 'Holiday',
          targetId: String(created._id),
          requestId,
          authorizedContext: {
            primaryRole: actor.roleCode,
            roleIds: [actor.roleCode],
          },
          sanitizedChanges: { date: payload.date, name: payload.name, reason: payload.reason ?? null },
        },
      ],
      { session }
    );

    return toHolidayDTO(created.toObject() as unknown as Parameters<typeof toHolidayDTO>[0]);
  });
}

export async function updateHoliday(
  id: string,
  payload: { date?: string; name?: string; isMandatory?: boolean; description?: string; reason?: string },
  actor: SettingsActor,
  requestId: string
): Promise<HolidayDTO> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid holiday ID.');
  }

  return withDatabaseTransaction(async (session: ClientSession) => {
    const existing = await HolidayModel.findOne({ _id: id, isDeleted: false }).session(session);
    if (!existing) {
      throw new NotFoundError('Holiday not found.');
    }

    if (payload.date && payload.date !== existing.date) {
      const collision = await HolidayModel.findOne({
        date: payload.date,
        isDeleted: false,
        _id: { $ne: existing._id },
      }).session(session);
      if (collision) {
        throw new ConflictError(
          `Another holiday is already scheduled on ${payload.date} (${collision.name}).`
        );
      }
      existing.date = payload.date;
      existing.year = Number(payload.date.slice(0, 4));
    }

    if (payload.name !== undefined) existing.name = payload.name;
    if (payload.isMandatory !== undefined) existing.isMandatory = payload.isMandatory;
    if (payload.description !== undefined) existing.description = payload.description;

    await existing.save({ session });

    await AuditLogModel.create(
      [
        {
          actorUserId: Types.ObjectId.isValid(actor.userId)
            ? new Types.ObjectId(actor.userId)
            : null,
          actorEmployeeId: null,
          module: 'settings',
          action: 'HOLIDAY_UPDATED',
          targetResource: 'Holiday',
          targetId: String(existing._id),
          requestId,
          authorizedContext: {
            primaryRole: actor.roleCode,
            roleIds: [actor.roleCode],
          },
          sanitizedChanges: { date: existing.date, name: existing.name, reason: payload.reason ?? null },
        },
      ],
      { session }
    );

    return toHolidayDTO(existing.toObject() as unknown as Parameters<typeof toHolidayDTO>[0]);
  });
}

export async function deleteHoliday(
  id: string,
  actor: SettingsActor,
  requestId: string,
  reason?: string
): Promise<void> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid holiday ID.');
  }

  await withDatabaseTransaction(async (session: ClientSession) => {
    const existing = await HolidayModel.findOne({ _id: id, isDeleted: false }).session(session);
    if (!existing) {
      throw new NotFoundError('Holiday not found.');
    }

    existing.isDeleted = true;
    existing.deletedAt = new Date();
    await existing.save({ session });

    await AuditLogModel.create(
      [
        {
          actorUserId: Types.ObjectId.isValid(actor.userId)
            ? new Types.ObjectId(actor.userId)
            : null,
          actorEmployeeId: null,
          module: 'settings',
          action: 'HOLIDAY_DELETED',
          targetResource: 'Holiday',
          targetId: String(existing._id),
          requestId,
          authorizedContext: {
            primaryRole: actor.roleCode,
            roleIds: [actor.roleCode],
          },
          sanitizedChanges: { date: existing.date, name: existing.name, reason: reason ?? null },
        },
      ],
      { session }
    );
  });
}

export async function getSettingsHistory() {
  const doc = await getOrThrowSingleton();
  const audits = await AuditLogModel.find({
    module: 'settings',
    targetResource: { $in: ['SystemSettings', 'Holiday'] },
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  return {
    changeHistory: doc.changeHistory ?? [],
    auditEvents: audits.map((a) => ({
      id: String(a._id),
      action: a.action,
      targetResource: a.targetResource,
      targetId: a.targetId,
      actorRole: a.authorizedContext?.primaryRole ?? 'unknown',
      requestId: a.requestId,
      timestamp:
        a.createdAt instanceof Date ? a.createdAt.toISOString() : String(a.createdAt ?? ''),
      sanitizedChanges: a.sanitizedChanges ?? {},
    })),
  };
}
