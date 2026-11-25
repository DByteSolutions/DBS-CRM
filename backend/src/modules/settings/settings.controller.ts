import { Request, Response } from 'express';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { sendCreated, sendSuccess } from '../../api/contracts/response.js';
import {
  brandingSettingsSchema,
  holidayCreateSchema,
  holidayUpdateSchema,
  organizationSettingsSchema,
  preferencesUpdateSchema,
  workingScheduleSchema,
} from './settings.validation.js';
import {
  createHoliday,
  deleteHoliday,
  getSettingsHistory,
  getSystemSettings,
  listHolidays,
  SettingsActor,
  updateHoliday,
  updateSettingsSection,
} from './settings.service.js';

function getActor(req: Request): SettingsActor {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee.id,
    actorName: actor.employee.fullName || actor.user.email || 'Administrator',
    roleCode: 'ADMIN',
  };
}

export const getSettingsController = asyncHandler(async (req: Request, res: Response) => {
  const data = await getSystemSettings();
  sendSuccess(req, res, data);
});

export const getOrganizationSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    const { settings } = await getSystemSettings();
    sendSuccess(
      req,
      res,
      { version: settings.version, companyProfile: settings.companyProfile }
    );
  }
);

export const updateOrganizationSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = organizationSettingsSchema.parse(req.body);
    const { expectedVersion, reason, ...fields } = parsed;
    const updated = await updateSettingsSection(
      'companyProfile',
      fields,
      getActor(req),
      req.requestId,
      { expectedVersion, reason }
    );
    sendSuccess(req, res, { settings: updated });
  }
);

export const updateBrandingSettingsController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = brandingSettingsSchema.parse(req.body);
    const { expectedVersion, reason, ...fields } = parsed;
    const updated = await updateSettingsSection('branding', fields, getActor(req), req.requestId, {
      expectedVersion,
      reason,
    });
    sendSuccess(req, res, { settings: updated });
  }
);

export const getPreferencesController = asyncHandler(async (req: Request, res: Response) => {
  const { settings } = await getSystemSettings();
  sendSuccess(
    req,
    res,
    {
      version: settings.version,
      regional: settings.regional,
      crmDefaults: settings.crmDefaults,
      financeDefaults: settings.financeDefaults,
      notifications: settings.notifications,
    }
  );
});

export const updatePreferencesController = asyncHandler(async (req: Request, res: Response) => {
  const parsed = preferencesUpdateSchema.parse(req.body);
  const { expectedVersion, reason, regional, crmDefaults, financeDefaults, notifications } = parsed;
  const actor = getActor(req);

  let latest = (await getSystemSettings()).settings;
  let versionCursor = expectedVersion;

  if (regional) {
    latest = await updateSettingsSection('regional', regional, actor, req.requestId, {
      expectedVersion: versionCursor,
      reason,
    });
    versionCursor = latest.version;
  }
  if (crmDefaults) {
    latest = await updateSettingsSection('crmDefaults', crmDefaults, actor, req.requestId, {
      expectedVersion: versionCursor,
      reason,
    });
    versionCursor = latest.version;
  }
  if (financeDefaults) {
    latest = await updateSettingsSection('financeDefaults', financeDefaults, actor, req.requestId, {
      expectedVersion: versionCursor,
      reason,
    });
    versionCursor = latest.version;
  }
  if (notifications) {
    latest = await updateSettingsSection('notifications', notifications, actor, req.requestId, {
      expectedVersion: versionCursor,
      reason,
    });
  }

  sendSuccess(req, res, { settings: latest });
});

export const getWorkingScheduleController = asyncHandler(
  async (req: Request, res: Response) => {
    const { settings } = await getSystemSettings();
    sendSuccess(
      req,
      res,
      { version: settings.version, workingSchedule: settings.workingSchedule }
    );
  }
);

export const updateWorkingScheduleController = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = workingScheduleSchema.parse(req.body);
    const { expectedVersion, reason, ...fields } = parsed;
    const updated = await updateSettingsSection(
      'workingSchedule',
      fields,
      getActor(req),
      req.requestId,
      { expectedVersion, reason }
    );
    sendSuccess(req, res, { settings: updated });
  }
);

export const listHolidaysController = asyncHandler(async (req: Request, res: Response) => {
  const yearParam = req.query.year ? Number(req.query.year) : undefined;
  const holidays = await listHolidays(Number.isFinite(yearParam) ? yearParam : undefined);
  sendSuccess(req, res, { holidays });
});

export const createHolidayController = asyncHandler(async (req: Request, res: Response) => {
  const parsed = holidayCreateSchema.parse(req.body);
  const holiday = await createHoliday(parsed, getActor(req), req.requestId);
  sendCreated(req, res, { holiday });
});

export const updateHolidayController = asyncHandler(async (req: Request, res: Response) => {
  const parsed = holidayUpdateSchema.parse(req.body);
  const holiday = await updateHoliday(String(req.params.id), parsed, getActor(req), req.requestId);
  sendSuccess(req, res, { holiday });
});

export const deleteHolidayController = asyncHandler(async (req: Request, res: Response) => {
  await deleteHoliday(String(req.params.id), getActor(req), req.requestId);
  sendSuccess(req, res, { deleted: true });
});

export const getSettingsHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getSettingsHistory();
    sendSuccess(req, res, data);
  }
);
