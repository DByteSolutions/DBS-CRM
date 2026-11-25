import { Router, Request, Response } from 'express';
import { ApiResponse } from '@dream-byte/shared';
import { checkSystemReadiness, SystemReadinessReport } from '../database/readiness.js';

export const readinessRouter = Router();

readinessRouter.get('/ready', async (req: Request, res: Response) => {
  const report = await checkSystemReadiness();

  if (report.ready) {
    const payload: ApiResponse<SystemReadinessReport> = {
      success: true,
      message: 'Service and database replica set are ready.',
      data: report,
      meta: {
        requestId: req.requestId,
        timestamp: new Date().toISOString(),
      },
    };
    res.status(200).json(payload);
    return;
  }

  const errorCode =
    report.database.state === 'connected_transactions_unavailable'
      ? 'DATABASE_TRANSACTIONS_UNAVAILABLE'
      : 'SERVICE_UNAVAILABLE';

  const payload: ApiResponse<SystemReadinessReport> = {
    success: false,
    message: 'Service is not ready for database operations.',
    data: report,
    error: {
      code: errorCode,
      details: {
        databaseState: report.database.state,
        transactionsSupported: report.database.transactionsSupported,
      },
    },
    meta: {
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
    },
  };
  res.status(503).json(payload);
});
