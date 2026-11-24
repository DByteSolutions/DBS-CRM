import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';
import { ApiResponse } from '@dream-byte/shared';

const app = express();

app.use(helmet());
app.use(cors({
  origin: env.FRONTEND_ORIGIN,
  credentials: true,
}));
app.use(express.json());

// Health check endpoint for deployment & infrastructure verification
app.get('/api/health', (_req, res) => {
  const payload: ApiResponse<{ status: string; environment: string; version: string }> = {
    success: true,
    data: {
      status: 'healthy',
      environment: env.NODE_ENV,
      version: '1.0.0',
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
  res.json(payload);
});

// Centralized error handler
app.use(errorHandler);

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.PORT, () => {
    logger.info(`Dream Byte CRM Backend server initialized on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

export default app;
