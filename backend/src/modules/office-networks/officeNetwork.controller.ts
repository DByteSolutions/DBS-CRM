import { Request, Response } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { resolveTrustedClientIp } from '../../utils/clientIp.js';
import {
  approveOfficeNetwork,
  createOfficeNetwork,
  disableOfficeNetwork,
  getOfficeNetworkById,
  getOfficeNetworkPolicy,
  listOfficeNetworkAudit,
  listOfficeNetworks,
  updateOfficeNetwork,
  updateOfficeNetworkPolicy,
  verifyOfficeNetworkConnection,
} from './officeNetwork.service.js';

export const createOfficeNetworkSchema = z.object({
  name: z.string().trim().min(2).max(140),
  provider: z.string().trim().min(2).max(140),
  officeLocationId: z.string().trim().max(120).optional(),
  publicAddress: z.string().trim().min(3).max(128),
  verificationMethod: z.enum(['TRUSTED_PUBLIC_IP', 'OFFICE_GATEWAY_PROOF']).optional(),
  isDedicated: z.boolean().nullable().optional(),
  isStatic: z.boolean().nullable().optional(),
  sharedNetworkRisk: z.boolean().optional(),
  verificationNotes: z.string().trim().max(1000).optional(),
});

export const updateOfficeNetworkSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  provider: z.string().trim().min(2).max(140).optional(),
  officeLocationId: z.string().trim().max(120).optional(),
  publicAddress: z.string().trim().min(3).max(128).optional(),
  verificationMethod: z.enum(['TRUSTED_PUBLIC_IP', 'OFFICE_GATEWAY_PROOF']).optional(),
  isDedicated: z.boolean().nullable().optional(),
  isStatic: z.boolean().nullable().optional(),
  sharedNetworkRisk: z.boolean().optional(),
  securityReviewCompleted: z.boolean().optional(),
  verificationNotes: z.string().trim().max(1000).optional(),
});

export const approveOfficeNetworkSchema = z.object({
  securityReviewCompleted: z.boolean().optional(),
  isDedicated: z.boolean().nullable().optional(),
  isStatic: z.boolean().nullable().optional(),
  verificationNotes: z.string().trim().max(1000).optional(),
});

export const disableOfficeNetworkSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const updatePolicySchema = z.object({
  enabled: z.boolean().optional(),
  applyToWfo: z.boolean().optional(),
  applyToHybridOfficeDays: z.boolean().optional(),
  allowStandardWfhCheckIn: z.boolean().optional(),
  allowStandardFieldWorkCheckIn: z.boolean().optional(),
  enableManualReverification: z.boolean().optional(),
  failureMessage: z.string().trim().min(5).max(400).optional(),
});

export const listOfficeNetworksController = asyncHandler(async (req: Request, res: Response) => {
  const data = await listOfficeNetworks();
  sendSuccess(req, res, data);
});

export const getOfficeNetworkPolicyController = asyncHandler(async (req: Request, res: Response) => {
  const policy = await getOfficeNetworkPolicy();
  sendSuccess(req, res, policy);
});

export const updateOfficeNetworkPolicyController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const policy = await updateOfficeNetworkPolicy(req.body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, policy, { message: 'Office network attendance policy updated.' });
});

export const listOfficeNetworkAuditController = asyncHandler(async (req: Request, res: Response) => {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  const events = await listOfficeNetworkAudit(limit);
  sendSuccess(req, res, { items: events });
});

export const getOfficeNetworkByIdController = asyncHandler(async (req: Request, res: Response) => {
  const network = await getOfficeNetworkById(req.params.id);
  sendSuccess(req, res, network);
});

export const createOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const created = await createOfficeNetwork(req.body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, created, { statusCode: 201, message: 'Office network candidate created.' });
});

export const updateOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const updated = await updateOfficeNetwork(req.params.id, req.body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, updated, { message: 'Office network updated.' });
});

export const verifyOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const clientIpResult = resolveTrustedClientIp(req);
  const result = await verifyOfficeNetworkConnection(req.params.id, actor, {
    requestId: req.requestId,
    ipAddress: clientIpResult.ip ?? undefined,
    clientIpResult,
  });
  sendSuccess(req, res, result, {
    message: result.matched
      ? 'Your current connection matches the authorized office network.'
      : result.isInternalProxyIp
      ? 'The backend is receiving an internal hosting IP instead of the verified client IP. Office network verification is unavailable.'
      : result.isLocalOrPrivate
      ? 'Local development connection detected. Verify the public office IP through a deployed backend.'
      : 'Your current internet connection does not match this registered office network.',
  });
});

export const approveOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const updated = await approveOfficeNetwork(req.params.id, req.body, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, updated, { message: 'Office network approved and activated.' });
});

export const disableOfficeNetworkController = asyncHandler(async (req: Request, res: Response) => {
  const actor = getTrustedActor(req);
  const updated = await disableOfficeNetwork(req.params.id, req.body?.reason, actor, {
    requestId: req.requestId,
    ipAddress: req.ip,
  });
  sendSuccess(req, res, updated, { message: 'Office network disabled.' });
});
