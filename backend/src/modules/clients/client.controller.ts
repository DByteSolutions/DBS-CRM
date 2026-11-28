import { Request, Response } from 'express';
import { sendSuccess, sendCreated } from '../../api/contracts/response.js';
import { asyncHandler, getTrustedActor } from '../../api/controllers/controllerTypes.js';
import { AuthActorContext } from '../leads/lead.service.js';
import * as service from './client.service.js';

function toActorContext(req: Request): AuthActorContext {
  const actor = getTrustedActor(req);
  return {
    userId: actor.user.id,
    employeeId: actor.employee?.id,
    role: actor.user.primaryRole,
    fullName: actor.employee?.fullName || actor.user.email,
    requestId: req.requestId || 'req-client',
  };
}

export const queryClientsController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const result = await service.queryClients(
    {
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string,
      accountType: req.query.accountType as string,
      savedView: req.query.savedView as any,
      status: req.query.status as string,
      accountHealth: req.query.accountHealth as string,
      industry: req.query.industry as string,
      location: req.query.location as string,
      ownerName: req.query.ownerName as string,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as any,
    },
    actor
  );
  sendSuccess(req, res, result);
});

export const getClientKpisController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const kpis = await service.getClientKpis(actor);
  sendSuccess(req, res, { kpis });
});

export const getClientByIdController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.getClientById(req.params.id, actor);
  sendSuccess(req, res, { client });
});

export const createClientController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.createClient(req.body, actor);
  sendCreated(req, res, { client }, 'Client account created successfully');
});

export const updateClientController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.updateClient(req.params.id, req.body, actor);
  sendSuccess(req, res, { client }, { message: 'Client account updated successfully' });
});

export const updateClientStatusController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.updateClientStatus(
    req.params.id,
    req.body.status,
    req.body.notes,
    actor
  );
  sendSuccess(req, res, { client }, { message: `Account status updated to ${client.status}` });
});

export const addClientContactController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.addClientContact(req.params.id, req.body, actor);
  sendSuccess(req, res, { client }, { message: 'Contact added successfully' });
});

export const addClientNoteController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.addClientNote(req.params.id, req.body.text, actor);
  sendSuccess(req, res, { client }, { message: 'Note added successfully' });
});

export const addClientTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.addClientTask(req.params.id, req.body, actor);
  sendSuccess(req, res, { client }, { message: 'Task added successfully' });
});

export const toggleClientTaskController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const client = await service.toggleClientTask(req.params.id, req.params.taskId, actor);
  sendSuccess(req, res, { client }, { message: 'Task status updated' });
});

export const exportClientsCsvController = asyncHandler(async (req: Request, res: Response) => {
  const actor = toActorContext(req);
  const csvData = await service.exportClientsCsv(
    {
      search: req.query.search as string,
      accountType: req.query.accountType as string,
      savedView: req.query.savedView as any,
      status: req.query.status as string,
      accountHealth: req.query.accountHealth as string,
      industry: req.query.industry as string,
      location: req.query.location as string,
      ownerName: req.query.ownerName as string,
    },
    actor
  );

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="clients-accounts.csv"');
  res.status(200).send(csvData);
});
