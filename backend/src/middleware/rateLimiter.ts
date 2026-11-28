import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';
import { Request, Response } from 'express';
import { ApiResponse } from '@dream-byte/shared';
import { env } from '../config/env.js';

export interface RateLimiterPolicyOptions {
  windowMs: number;
  max: number;
  message?: string;
  skip?: (req: Request) => boolean;
}

/**
 * Factory for rate-limit middleware.
 * Note: Uses in-memory store for single-instance Step 3.2 foundation.
 * Multi-instance horizontal scaling requires a distributed store (e.g. Redis) in deployment.
 */
export function createRateLimiter(options: RateLimiterPolicyOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: options.skip,
    handler: (req: Request, res: Response) => {
      const payload: ApiResponse = {
        success: false,
        message: options.message ?? 'Too many requests. Please try again later.',
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          details: [],
        },
        meta: {
          requestId: req.requestId,
          timestamp: new Date().toISOString(),
        },
      };
      res.status(429).json(payload);
    },
  });
}

export const generalApiLimiter = createRateLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.NODE_ENV === 'development' ? 100_000 : env.RATE_LIMIT_MAX_REQUESTS,
  message: 'Too many API requests from this IP. Please slow down.',
  skip: () => env.NODE_ENV === 'development',
});

// Differentiated policy definitions for upcoming Step 3.4+ endpoints
export const RATE_LIMIT_POLICIES = {
  generalApi: { windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX_REQUESTS },
  authLogin: { windowMs: 15 * 60 * 1000, max: 10 },
  passwordReset: { windowMs: 2 * 60 * 1000, max: 1 },
  sensitiveAdmin: { windowMs: 15 * 60 * 1000, max: 30 },
} as const;
