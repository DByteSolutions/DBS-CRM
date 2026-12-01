import { Request, Response } from 'express';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { AuthActorContext } from '../leads/lead.service.js';
import * as service from './deal.service.js';

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-deal',
  };
}

export const queryDealsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.queryDeals(
    {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string,
      opportunityType: req.query.opportunityType as string,
      savedFilter: req.query.savedFilter as any,
      stage: req.query.stage as string,
      ownerId: req.query.ownerId as string,
      status: req.query.status as any,
      closingDateRange: req.query.closingDateRange as string,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as any,
    },
    actor
  );
  sendSuccess(req, res, result);
});

export const getDealByIdController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.getDealById(req.params.id, actor);
  sendSuccess(req, res, { deal });
});

export const createDealController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.createDeal(req.body, actor);
  sendCreated(req, res, { deal }, 'Opportunity created successfully');
});

export const updateDealController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.updateDeal(req.params.id, req.body, actor);
  sendSuccess(req, res, { deal }, { message: 'Opportunity updated successfully' });
});

export const changeDealStageController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.changeDealStage(req.params.id, req.body.stage, req.body.notes, actor);
  sendSuccess(req, res, { deal }, { message: `Stage updated to ${deal.stage}` });
});

export const markDealWonController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.markDealWon(req.params.id, req.body.notes, actor);
  sendSuccess(req, res, { deal }, { message: 'Opportunity marked as Closed Won!' });
});

export const markDealLostController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const deal = await service.markDealLost(req.params.id, req.body.reason, actor);
  sendSuccess(req, res, { deal }, { message: 'Opportunity marked as Closed Lost' });
});

export const createClientFromDealController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.createClientFromWonOpportunity(req.params.id, req.body || {}, actor);
  sendSuccess(req, res, result, {
    message: result.alreadyLinked
      ? 'This opportunity is already linked to a client account.'
      : 'Client created and opportunity linked successfully.',
  });
});

export const linkClientController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const clientId = req.body.clientId || req.body.existingClientId;
  const result = await service.linkExistingClient(req.params.id, clientId, actor);
  sendSuccess(
    req,
    res,
    result,
    {
      message: result.alreadyLinked
        ? 'Opportunity is already linked to this client account.'
        : 'Opportunity linked to the existing client account successfully.',
    }
  );
});

export const addDealNoteController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.addDealNote(req.params.id, req.body.text, actor);
  sendSuccess(req, res, result, { message: 'Note added successfully' });
});

export const addDealTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.addDealTask(req.params.id, req.body, actor);
  sendSuccess(req, res, result, { message: 'Task created successfully' });
});

export const getDealKpisController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const kpis = await service.getDealKpis(actor);
  sendSuccess(req, res, { kpis });
});

export const getForecastMetricsController = asyncHandler(async (req: Request, res: Response) => {
  const forecast = await service.getForecastMetrics();
  sendSuccess(req, res, { forecast });
});

export const exportDealsCsvController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const csv = await service.exportDealsCsv(
    {
      search: req.query.search as string,
      opportunityType: req.query.opportunityType as string,
      savedFilter: req.query.savedFilter as any,
      stage: req.query.stage as string,
      ownerId: req.query.ownerId as string,
      status: req.query.status as any,
    },
    actor
  );

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="opportunities_${Date.now()}.csv"`);
  res.status(200).send(csv);
});
