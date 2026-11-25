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
  getAdminAccountDetail,
  listAdminAccounts,
  provisionAdminAccount,
  revokeAdminAccountSessions,
  updateAdminAccountStatus,
} from './accounts.service.js';
import {
  ListAccountsQuery,
  ProvisionAccountBody,
  RevokeAccountSessionsBody,
  UpdateAccountStatusBody,
} from './accounts.validation.js';

export const listAdminAccountsController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListAccountsQuery;
    const { items, pagination } = await listAdminAccounts(query);
    sendPaginated(req, res, items, pagination);
  }
);

export const getAdminAccountDetailController = asyncHandler(
  async (req: Request, res: Response) => {
    const detail = await getAdminAccountDetail(req.params.id);
    sendSuccess(req, res, detail);
  }
);

export const provisionAdminAccountController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as ProvisionAccountBody;
    const result = await provisionAdminAccount(body, actor, {
      requestId: req.requestId,
    });
    sendCreated(req, res, result, 'Employee CRM account provisioned.');
  }
);

export const updateAdminAccountStatusController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateAccountStatusBody;
    const result = await updateAdminAccountStatus(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, {
      message: 'Account status updated successfully.',
    });
  }
);

export const revokeAdminAccountSessionsController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as RevokeAccountSessionsBody;
    const result = await revokeAdminAccountSessions(
      req.params.id,
      body.reason,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendSuccess(req, res, result, {
      message: 'Active account sessions revoked.',
    });
  }
);
