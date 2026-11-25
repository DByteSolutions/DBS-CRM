import { Router, Request, Response } from 'express';
import { ApiResponse } from '@dream-byte/shared';
import { env } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/health', (req: Request, res: Response) => {
  const payload: ApiResponse<{ status: string; environment: string; version: string }> = {
    success: true,
    data: {
      status: 'healthy',
      environment: env.NODE_ENV,
      version: '1.0.0',
    },
    meta: {
      requestId: req.requestId,
      timestamp: new Date().toISOString(),
    },
  };
  res.status(200).json(payload);
});
