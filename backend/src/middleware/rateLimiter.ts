import { PROXY_SIG_HEADER, resolveTrustedClientIp } from '../utils/clientIp.js';
import rateLimit, { ipKeyGenerator, RateLimitRequestHandler } from 'express-rate-limit';
import { Request, Response } from 'express';
import { ApiResponse } from '@dream-byte/shared';
import { env } from '../config/env.js';

// Shared hosting egress addresses must not combine unrelated employees' limits.
// Only validated assertions can replace Express's normal rate-limit identity.
export function rateLimitKey(req: Request): string {
  if (req.header(PROXY_SIG_HEADER)) {
    const client = resolveTrustedClientIp(req);
    if (client.source === 'TRUSTED_PROXY_ASSERTION' && client.ip) return ipKeyGenerator(client.ip);
  }
  return ipKeyGenerator(req.ip || req.socket.remoteAddress || 'unknown');
}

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
    keyGenerator: rateLimitKey,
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

const REALTIME_AND_SESSION_EXEMPT_REGEX =
  /^\/(?:api\/)?v1\/(auth\/(me|csrf)|chat\/stream|chat\/conversations\/[^/]+\/(call-signal|typing))(\?|$)/;

export const generalApiLimiter = createRateLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max:
    env.NODE_ENV === 'development'
      ? 100_000
      : Math.max(env.RATE_LIMIT_MAX_REQUESTS, 2000),
  message: 'Too many API requests from this IP. Please slow down.',
  skip: (req: Request) =>
    env.NODE_ENV === 'development' ||
    REALTIME_AND_SESSION_EXEMPT_REGEX.test(req.originalUrl || req.url),
});

// Differentiated policy definitions for upcoming Step 3.4+ endpoints
export const RATE_LIMIT_POLICIES = {
  generalApi: { windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX_REQUESTS },
  authLogin: { windowMs: 15 * 60 * 1000, max: 10 },
  passwordReset: { windowMs: 2 * 60 * 1000, max: 1 },
  sensitiveAdmin: { windowMs: 15 * 60 * 1000, max: 30 },
} as const;
