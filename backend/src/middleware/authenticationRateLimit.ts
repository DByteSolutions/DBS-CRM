import { createRateLimiter } from './rateLimiter.js';

/**
 * IP-level rate limiter for login and credential endpoints.
 * Note: Uses in-memory store for single-instance deployment; multi-instance
 * horizontal scaling requires a shared Redis rate-limit store.
 */
export function createLoginIpRateLimiter(
  max = process.env.NODE_ENV === 'production' ? 10 : 500,
  windowMs = 15 * 60 * 1000
) {
  return createRateLimiter({
    windowMs,
    max,
    message: 'Too many login attempts. Please wait before retrying.',
  });
}

export const loginIpRateLimiter = createLoginIpRateLimiter();
