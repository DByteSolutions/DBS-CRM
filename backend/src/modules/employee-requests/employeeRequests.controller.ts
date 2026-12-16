import { Request, Response } from 'express';
import {
  sendCreated,
  sendPaginated,
  sendSuccess,
} from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import {
  approveEmployeeRequest,
  cancelEmployeeRequest,
  createEmployeeRequest,
  getEmployeeRequestById,
  getRequestHistory,
  getRequestSummary,
  getRequestTypes,
  listEmployeeRequests,
  rejectEmployeeRequest,
  requestMoreInfo,
  updateEmployeeRequest,
} from './employeeRequests.service.js';
import {
  CreateEmployeeRequestBody,
  ListRequestsQuery,
  RejectRequestBody,
  RequestInfoBody,
  ReviewRequestBody,
  UpdateEmployeeRequestBody,
} from './employeeRequests.validation.js';

export const createEmployeeRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as CreateEmployeeRequestBody;
    const result = await createEmployeeRequest(body, actor, {
      requestId: req.requestId,
      ipAddress: req.ip,
    });
    sendCreated(req, res, result, 'Request submitted successfully.');
  }
);

export const listEmployeeRequestsController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const query = req.query as unknown as ListRequestsQuery;
    const { items, pagination } = await listEmployeeRequests(query, actor);
    sendPaginated(req, res, items, pagination);
  }
);

export const getEmployeeRequestSummaryController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const view = (req.query.view as ListRequestsQuery['view']) ?? 'mine';
    const summary = await getRequestSummary(actor, view);
    sendSuccess(req, res, summary);
  }
);

export const getEmployeeRequestTypesController = asyncHandler(
  async (_req: Request, res: Response) => {
    const types = await getRequestTypes();
    sendSuccess(_req, res, types);
  }
);

export const getEmployeeRequestByIdController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const result = await getEmployeeRequestById(req.params.id, actor);
    sendSuccess(req, res, result);
  }
);

export const getRequestHistoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const history = await getRequestHistory(req.params.id, actor);
    sendSuccess(req, res, history);
  }
);

export const approveEmployeeRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = (req.body ?? {}) as ReviewRequestBody;
    const result = await approveEmployeeRequest(
      req.params.id,
      actor,
      { requestId: req.requestId, ipAddress: req.ip },
      body.notes
    );
    sendSuccess(req, res, result, { message: 'Request approved.' });
  }
);

export const rejectEmployeeRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as RejectRequestBody;
    const result = await rejectEmployeeRequest(
      req.params.id,
      actor,
      { requestId: req.requestId, ipAddress: req.ip },
      body.notes
    );
    sendSuccess(req, res, result, { message: 'Request rejected.' });
  }
);

export const requestMoreInfoController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as RequestInfoBody;
    const result = await requestMoreInfo(
      req.params.id,
      actor,
      { requestId: req.requestId, ipAddress: req.ip },
      body.notes
    );
    sendSuccess(req, res, result, { message: 'More information requested.' });
  }
);

export const cancelEmployeeRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = (req.body ?? {}) as { reason?: string };
    const result = await cancelEmployeeRequest(
      req.params.id,
      actor,
      { requestId: req.requestId, ipAddress: req.ip },
      body.reason
    );
    sendSuccess(req, res, result, { message: 'Request cancelled.' });
  }
);

export const updateEmployeeRequestController = asyncHandler(
  async (req: Request, res: Response) => {
    const actor = getTrustedActor(req);
    const body = req.body as UpdateEmployeeRequestBody;
    const result = await updateEmployeeRequest(
      req.params.id,
      body,
      actor,
      { requestId: req.requestId, ipAddress: req.ip }
    );
    sendSuccess(req, res, result, { message: 'Request updated successfully.' });
  }
);
