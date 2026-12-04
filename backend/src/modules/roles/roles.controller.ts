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
  assignRoleToEmployee,
  createCustomRole,
  duplicateRole,
  getAccountEffectivePermissions,
  getCanonicalPermissionRegistry,
  getRoleSummary,
  getRoleById,
  getRoleHistory,
  listRoleAssignments,
  listRoles,
  revokeRoleAssignment,
  updateCustomRole,
  updateRoleStatus,
} from './roles.service.js';
import {
  CreateRoleAssignmentBody,
  CreateRoleBody,
  DuplicateRoleBody,
  ListRoleAssignmentsQuery,
  ListRolesQuery,
  UpdateRoleBody,
  UpdateRoleStatusBody,
} from './roles.validation.js';

export const listRolesController = asyncHandler(async (req: Request, res: Response) => {
  const { items, pagination } = await listRoles(req.query as unknown as ListRolesQuery);
  sendPaginated(req, res, items, pagination);
});

export const getRoleSummaryController = asyncHandler(
  async (req: Request, res: Response) => {
    const summary = await getRoleSummary();
    sendSuccess(req, res, summary);
  }
);

export const getRoleByIdController = asyncHandler(async (req: Request, res: Response) => {
  const role = await getRoleById(req.params.id);
  sendSuccess(req, res, { role });
});

export const createRoleController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const role = await createCustomRole(req.body as CreateRoleBody, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendCreated(req, res, { role }, 'Custom role created successfully.');
});

export const updateRoleController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const role = await updateCustomRole(req.params.id, req.body as UpdateRoleBody, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, { role }, { message: 'Custom role updated successfully.' });
});

export const duplicateRoleController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const role = await duplicateRole(
      req.params.id,
      req.body as DuplicateRoleBody,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendCreated(req, res, { role }, 'Role duplicated successfully.');
  }
);

export const updateRoleStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateRoleStatusBody;
    const role = await updateRoleStatus(req.params.id, body.status, body.reason, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, { role }, { message: 'Role status updated successfully.' });
  }
);

export const getRoleHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const history = await getRoleHistory(req.params.id);
    sendSuccess(req, res, { history });
  }
);

export const getPermissionRegistryController = asyncHandler(
  async (req: Request, res: Response) => {
    sendSuccess(req, res, getCanonicalPermissionRegistry());
  }
);

export const listRoleAssignmentsController = asyncHandler(
  async (req: Request, res: Response) => {
    const { items, pagination } = await listRoleAssignments(
      req.query as unknown as ListRoleAssignmentsQuery
    );
    sendPaginated(req, res, items, pagination);
  }
);

export const createRoleAssignmentController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const assignment = await assignRoleToEmployee(
      req.body as CreateRoleAssignmentBody,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendCreated(req, res, { assignment }, 'Role assigned successfully.');
  }
);

export const deleteRoleAssignmentController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await revokeRoleAssignment(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, { message: 'Role assignment revoked successfully.' });
  }
);

export const getAccountEffectivePermissionsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await getAccountEffectivePermissions(req.params.id);
    sendSuccess(req, res, result);
  }
);
