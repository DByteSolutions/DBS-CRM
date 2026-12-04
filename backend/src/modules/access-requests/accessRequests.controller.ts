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
  approveAccessRequest,
  createAccessRequest,
  getAccessRequestSummary,
  listAccessRequests,
  rejectAccessRequest,
  requestAccessRequestChanges,
} from './accessRequests.service.js';
import {
  CreateAccessRequestBody,
  ListAccessRequestsQuery,
  ReviewAccessRequestBody,
} from './accessRequests.validation.js';

export const createAccessRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as CreateAccessRequestBody;
    const result = await createAccessRequest(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendCreated(req, res, result, 'Access request submitted.');
  }
);

export const listAccessRequestsController = asyncHandler(
  async (req: Request, res: Response) => {
    const query = req.query as unknown as ListAccessRequestsQuery;
    const { items, pagination } = await listAccessRequests(query);
    sendPaginated(req, res, items, pagination);
  }
);

export const getAccessRequestSummaryController = asyncHandler(
  async (req: Request, res: Response) => {
    const summary = await getAccessRequestSummary();
    sendSuccess(req, res, summary);
  }
);

export const approveAccessRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = (req.body ?? {}) as ReviewAccessRequestBody;
    const result = await approveAccessRequest(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    }, body.notes);
    sendSuccess(req, res, result, { message: 'Access request approved.' });
  }
);

export const rejectAccessRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = (req.body ?? {}) as ReviewAccessRequestBody;
    const result = await rejectAccessRequest(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    }, body.notes);
    sendSuccess(req, res, result, { message: 'Access request rejected.' });
  }
);

export const requestAccessRequestChangesController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = (req.body ?? {}) as ReviewAccessRequestBody;
    const result = await requestAccessRequestChanges(req.params.id, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    }, body.notes);
    sendSuccess(req, res, result, { message: 'Changes requested on access request.' });
  }
);
