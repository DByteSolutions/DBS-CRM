import { Request, Response } from 'express';
import {
  exportAuditLogsToCsv,
  getAuditLogById,
  queryAuditLogs,
} from './audit.service.js';
import { sendPaginated, sendSuccess } from '../../api/contracts/response.js';
import { asyncHandler } from '../../api/controllers/controllerTypes.js';

export const listAuditLogsController = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await queryAuditLogs({
      module: req.query.module as string,
      action: req.query.action as string,
      outcome: req.query.outcome as 'SUCCESS' | 'FAILURE' | 'DENIED',
      actorEmployeeId: req.query.actorEmployeeId as string,
      actorUserId: req.query.actorUserId as string,
      targetResource: req.query.targetResource as string,
      targetId: req.query.targetId as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      search: req.query.search as string,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });

    sendPaginated(req, res, result.items, result.pagination);
  }
);

export const getAuditLogController = asyncHandler(
  async (req: Request, res: Response) => {
    const log = await getAuditLogById(req.params.id);
    sendSuccess(req, res, log);
  }
);

export const exportAuditLogsController = asyncHandler(
  async (req: Request, res: Response) => {
    const csvData = await exportAuditLogsToCsv({
      module: req.query.module as string,
      action: req.query.action as string,
      outcome: req.query.outcome as 'SUCCESS' | 'FAILURE' | 'DENIED',
      actorEmployeeId: req.query.actorEmployeeId as string,
      actorUserId: req.query.actorUserId as string,
      targetResource: req.query.targetResource as string,
      targetId: req.query.targetId as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      search: req.query.search as string,
    });

    const filename = `dbs_crm_audit_log_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csvData);
  }
);
