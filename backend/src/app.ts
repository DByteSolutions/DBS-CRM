import express, { Express, RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { API_PREFIX } from './config/constants.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { requestLoggerMiddleware } from './middleware/requestLogger.js';
import { generalApiLimiter } from './middleware/rateLimiter.js';
import { notFoundMiddleware } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';
import { validateProxyTopologyAtStartup } from './utils/clientIp.js';

export interface CreateAppOptions {
  allowedOrigins?: string[];
  rateLimiter?: RequestHandler;
  extraMount?: (app: Express) => void;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const allowedOrigins = options.allowedOrigins ?? env.FRONTEND_ORIGINS;

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  validateProxyTopologyAtStartup();

  // Request ID & HTTP Security Headers
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    compression({
      filter: (req, res) => {
        if (
          req.headers.accept === 'text/event-stream' ||
          (req.originalUrl || req.url).includes('/chat/stream')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );

  // Strict CORS Allowlist (No wildcards with credentials)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          // Non-browser / same-origin server-to-server requests
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS_ORIGIN_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-Id',
        'X-DBS-Client',
        'X-CSRF-Token',
      ],
    })
  );

  // Cookie & Body parsing with strict size limits
  app.use(cookieParser());
  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: env.BODY_LIMIT }));

  // Structured Request Logging
  app.use(requestLoggerMiddleware);

  // Rate limiting on API routes
  app.use(API_PREFIX, options.rateLimiter ?? generalApiLimiter);

  // Versioned & Core API Routes
  app.use(API_PREFIX, apiRouter);

  // Optional hook for isolated test routes
  if (options.extraMount) {
    options.extraMount(app);
  }

  // Standardized 404 & Error Handler
  app.use(notFoundMiddleware);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
