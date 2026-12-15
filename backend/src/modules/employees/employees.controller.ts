import { Request, Response } from 'express';
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from '../../api/contracts/response.js';
import {
  asyncHandler,
  getTrustedActor,
} from '../../api/controllers/controllerTypes.js';
import {
  bulkUpdateEmployeeStatus,
  bulkUpdateEmployeeTeam,
  createCanonicalEmployee,
  getEmployeeDirectoryById,
  getEmployeeDirectorySummary,
  listEmployeeDirectory,
  listHrRecords,
  updateEmployeeDirectoryById,
  upsertHrRecord,
} from './employees.service.js';
import {
  BulkUpdateEmployeeStatusBody,
  BulkUpdateEmployeeTeamBody,
  CreateEmployeeBody,
  DeactivateEmployeeBody,
  ListEmployeesQuery,
  ReactivateEmployeeBody,
  ResetEmployeePasswordBody,
  UpdateEmployeeAdminProfileBody,
  UpdateEmployeeDirectoryBody,
  UpdateEmployeePermissionsBody,
  UploadEmployeeAvatarBody,
  UpsertHrRecordBody,
} from './employees.validation.js';
import {
  deactivateEmployeeAdmin,
  deleteEmployeeAvatar,
  getEmployeeAdminProfile,
  getEmployeeAvatarFile,
  getEmployeePermissionsConfig,
  reactivateEmployeeAdmin,
  resetEmployeePassword,
  resendActivationEmail,
  updateEmployeeAdminProfile,
  updateEmployeePermissions,
  uploadEmployeeAvatar,
} from './employeeAdmin.service.js';
import { deleteEmployeePermanentlyAdmin } from './employeeDeletion.service.js';

export const createEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as CreateEmployeeBody;
    const employee = await createCanonicalEmployee(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendCreated(req, res, { employee }, 'Canonical employee created successfully.');
  }
);

export const listEmployeesController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListEmployeesQuery;
    const { items, pagination } = await listEmployeeDirectory(query);
    sendPaginated(req, res, items, pagination);
  }
);

export const getEmployeeByIdController = asyncHandler(
  async (req: Request, res: Response) => {
    const employee = await getEmployeeDirectoryById(req.params.id);
    sendSuccess(req, res, { employee });
  }
);

export const updateEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateEmployeeDirectoryBody;
    const employee = await updateEmployeeDirectoryById(
      req.params.id,
      body,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendSuccess(req, res, { employee }, { message: 'Employee directory updated.' });
  }
);

export const getEmployeeSummaryController = asyncHandler(
  async (req: Request, res: Response) => {
    const summary = await getEmployeeDirectorySummary();
    sendSuccess(req, res, summary);
  }
);

export const bulkUpdateEmployeeStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as BulkUpdateEmployeeStatusBody;
    const result = await bulkUpdateEmployeeStatus(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Bulk employee status update completed.' });
  }
);

export const bulkUpdateEmployeeTeamController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as BulkUpdateEmployeeTeamBody;
    const result = await bulkUpdateEmployeeTeam(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Bulk employee team update completed.' });
  }
);

export const listHrRecordsController = asyncHandler(
  async (req: Request, res: Response) => {
    const records = await listHrRecords();
    sendSuccess(req, res, { records });
  }
);

export const upsertHrRecordController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpsertHrRecordBody;
    const record = await upsertHrRecord(req.params.id, body, actor);
    sendSuccess(req, res, { record }, { message: 'HR record saved.' });
  }
);

export const getEmployeeAdminProfileController = asyncHandler(
  async (req: Request, res: Response) => {
    const profile = await getEmployeeAdminProfile(req.params.id);
    sendSuccess(req, res, profile);
  }
);

export const updateEmployeeAdminProfileController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateEmployeeAdminProfileBody;
    const profile = await updateEmployeeAdminProfile(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, profile, { message: 'Employee profile updated successfully.' });
  }
);

export const uploadEmployeeAvatarController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UploadEmployeeAvatarBody;
    const result = await uploadEmployeeAvatar(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee avatar uploaded.' });
  }
);

export const getEmployeeAvatarController = asyncHandler(
  async (req: Request, res: Response) => {
    const file = await getEmployeeAvatarFile(req.params.id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.status(200).send(file.buffer);
  }
);

export const deleteEmployeeAvatarController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await deleteEmployeeAvatar(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee avatar removed.' });
  }
);

export const getEmployeePermissionsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getEmployeePermissionsConfig(req.params.id);
    sendSuccess(req, res, result);
  }
);

export const updateEmployeePermissionsController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateEmployeePermissionsBody;
    const result = await updateEmployeePermissions(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee permissions updated.' });
  }
);

export const resetEmployeePasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as ResetEmployeePasswordBody;
    const result = await resetEmployeePassword(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee password reset completed.' });
  }
);

export const deactivateEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as DeactivateEmployeeBody;
    const result = await deactivateEmployeeAdmin(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee deactivated successfully.' });
  }
);

export const reactivateEmployeeController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as ReactivateEmployeeBody;
    const result = await reactivateEmployeeAdmin(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee reactivated successfully.' });
  }
);

export const resendActivationEmailController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await resendActivationEmail(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Activation email resent successfully.' });
  }
);

export const deleteEmployeePermanentlyController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await deleteEmployeePermanentlyAdmin(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Employee and associated CRM data permanently deleted.' });
  }
);
