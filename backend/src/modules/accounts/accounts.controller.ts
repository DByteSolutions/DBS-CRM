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
  deleteAdminAccount,
  getAdminAccountDetail,
  getAdminAccountsSummary,
  listAdminAccounts,
  provisionAdminAccount,
  resendAdminAccountInvite,
  resetAdminAccountPassword,
  revokeAdminAccountSessions,
  updateAdminAccountRole,
  updateAdminAccountStatus,
} from './accounts.service.js';
import {
  DeleteAccountBody,
  ListAccountsQuery,
  ProvisionAccountBody,
  RevokeAccountSessionsBody,
  UpdateAccountRoleBody,
  UpdateAccountStatusBody,
} from './accounts.validation.js';

export const listAdminAccountsController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListAccountsQuery;
    const { items, pagination } = await listAdminAccounts(query);
    sendPaginated(req, res, items, pagination);
  }
);

export const getAdminAccountsSummaryController = asyncHandler(
  async (req: Request, res: Response) => {
    const summary = await getAdminAccountsSummary();
    sendSuccess(req, res, summary);
  }
);

export const resendAdminAccountInviteController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await resendAdminAccountInvite(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, {
      message:
        'Invitation token regenerated. Email delivery is not configured; share the setup link through an approved secure channel.',
    });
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

export const deleteAdminAccountController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as DeleteAccountBody;
    const result = await deleteAdminAccount(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, {
      message: 'Account deleted successfully.',
    });
  }
);

export const resetAdminAccountPasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await resetAdminAccountPassword(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, {
      message: result.deliveryConfigured
        ? 'Password reset email sent successfully.'
        : 'Password reset token generated. Email delivery is not configured; share the setup link through an approved secure channel.',
    });
  }
);

export const updateAdminAccountRoleController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateAccountRoleBody;
    const result = await updateAdminAccountRole(req.params.id, body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendSuccess(req, res, result, {
      message: 'Account role updated successfully.',
    });
  }
);
