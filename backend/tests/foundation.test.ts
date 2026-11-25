import { describe, it, expect } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { z } from 'zod';
import {
  PERMISSION_MODULE_IDS,
  AuthenticatedActor,
  AuditEvent,
  formatINRFromPaise,
} from '@dream-byte/shared';
import defaultApp, { createApp } from '../src/app.js';
import { parseEnv } from '../src/config/env.js';
import { createLogger } from '../src/utils/logger.js';
import { validateRequest, paginationQuerySchema } from '../src/middleware/validate.js';
import { createRateLimiter } from '../src/middleware/rateLimiter.js';
import {
  authenticateSession,
  authorizeModule,
  enforceResourceScope,
  authorizeSensitiveAction,
  requireConversationMembership,
} from '../src/middleware/authPlaceholders.js';
import { ConflictError } from '../src/errors/AppError.js';
import { startServer, shutdownServer } from '../src/index.js';

describe('Phase 3 — Step 3.2: Express Backend Foundation', () => {
  it('1. Imports default Express app cleanly', () => {
    expect(defaultApp).toBeDefined();
    expect(typeof defaultApp).toBe('function');
  });

  it('2. Preserves GET /api/health and exposes /api/v1/health', async () => {
    const res1 = await request(defaultApp).get('/api/health');
    expect(res1.status).toBe(200);
    expect(res1.body.success).toBe(true);
    expect(res1.body.data).toMatchObject({
      status: 'healthy',
      version: '1.0.0',
    });
    expect(res1.body.meta.requestId).toBeTruthy();
    expect(res1.body.meta.timestamp).toBeTruthy();

    const res2 = await request(defaultApp).get('/api/v1/health');
    expect(res2.status).toBe(200);
    expect(res2.body.success).toBe(true);
    expect(res2.body.data.status).toBe('healthy');
  });

  it('3. Returns standardized 404 JSON error for unknown routes', async () => {
    const res = await request(defaultApp).get('/api/v1/non-existent-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.meta.requestId).toBeTruthy();
    expect(res.body.meta.timestamp).toBeTruthy();
  });

  it('4 & 5. Validates invalid request body and invalid pagination query parameters', async () => {
    const app = createApp({
      extraMount: (instance) => {
        instance.post(
          '/api/v1/_test/validate',
          validateRequest({
            body: z.object({ email: z.string().email(), count: z.number().int().positive() }).strict(),
            query: paginationQuerySchema,
          }),
          (req, res) => {
            res.json({ success: true, data: { body: req.body, query: req.query } });
          }
        );
      },
    });

    const badBody = await request(app)
      .post('/api/v1/_test/validate?page=1&limit=20')
      .send({ email: 'not-an-email', count: -5, unknownField: true });

    expect(badBody.status).toBe(400);
    expect(badBody.body.success).toBe(false);
    expect(badBody.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(badBody.body.error.details)).toBe(true);
    expect(badBody.body.error.details.length).toBeGreaterThanOrEqual(2);

    const badQuery = await request(app)
      .post('/api/v1/_test/validate?page=0&limit=999')
      .send({ email: 'valid@dreambytesolutions.com', count: 1 });

    expect(badQuery.status).toBe(400);
    expect(badQuery.body.error.code).toBe('VALIDATION_ERROR');
    expect(badQuery.body.error.details.some((d: { location: string }) => d.location === 'query')).toBe(true);
  });

  it('6. Returns standardized AppError & safe fallback for unexpected errors', async () => {
    const app = createApp({
      extraMount: (instance) => {
        instance.get('/api/v1/_test/conflict', (_req, _res, next) => {
          next(new ConflictError('Duplicate invoice number.'));
        });
        instance.get('/api/v1/_test/crash', (_req, _res, next) => {
          next(new Error('Simulated internal failure'));
        });
      },
    });

    const conflictRes = await request(app).get('/api/v1/_test/conflict');
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.success).toBe(false);
    expect(conflictRes.body.error.code).toBe('CONFLICT');

    const crashRes = await request(app).get('/api/v1/_test/crash');
    expect(crashRes.status).toBe(500);
    expect(crashRes.body.success).toBe(false);
    expect(crashRes.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(crashRes.body.stack).toBeUndefined();
  });

  it('7 & 8. Generates safe UUID request IDs and propagates valid incoming X-Request-Id', async () => {
    const resGenerated = await request(defaultApp).get('/api/health');
    const generatedId = resGenerated.headers['x-request-id'];
    expect(generatedId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(resGenerated.body.meta.requestId).toBe(generatedId);

    const customId = 'req-trace-abc-12345';
    const resPropagated = await request(defaultApp)
      .get('/api/health')
      .set('x-request-id', customId);
    expect(resPropagated.headers['x-request-id']).toBe(customId);
    expect(resPropagated.body.meta.requestId).toBe(customId);

    // Rejects unsafe/oversized request IDs and replaces them
    const resUnsafe = await request(defaultApp)
      .get('/api/health')
      .set('x-request-id', 'bad-header<script>alert(1)</script>');
    expect(resUnsafe.headers['x-request-id']).not.toContain('<script>');
    expect(resUnsafe.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('9. Redacts sensitive credentials, tokens, PAN, Aadhaar, and bank details in structured logs', () => {
    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk.toString());
        cb();
      },
    });

    const testLogger = createLogger(stream, 'info');
    testLogger.info(
      {
        requestId: 'req-12345678',
        headers: {
          authorization: 'Bearer secret-jwt',
          cookie: 'dbs_session=rawtoken123',
        },
        password: 'MySecretPassword#1',
        resetToken: 'reset-abc-999',
        pan: 'ABCDE1234F',
        aadhaar: '1234-5678-9012',
        bankAccount: '998877665544',
      },
      'Sensitive payload check'
    );

    const output = chunks.join('');
    expect(output).not.toContain('MySecretPassword#1');
    expect(output).not.toContain('Bearer secret-jwt');
    expect(output).not.toContain('dbs_session=rawtoken123');
    expect(output).not.toContain('reset-abc-999');
    expect(output).not.toContain('ABCDE1234F');
    expect(output).not.toContain('1234-5678-9012');
    expect(output).not.toContain('998877665544');
    expect(output).toContain('[REDACTED]');
  });

  it('10 & 11. Enforces explicit CORS allowlist and blocks disallowed origins', async () => {
    const allowedRes = await request(defaultApp)
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const blockedRes = await request(defaultApp)
      .get('/api/health')
      .set('Origin', 'https://malicious.example.com');

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.body.error.code).toBe('PERMISSION_DENIED');
  });

  it('12. Returns standardized 429 response when rate limit is exceeded', async () => {
    const strictLimiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
      message: 'Rate limit test triggered.',
    });
    const app = createApp({ rateLimiter: strictLimiter });

    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await request(app).get('/api/health')).status).toBe(200);

    const third = await request(app).get('/api/health');
    expect(third.status).toBe(429);
    expect(third.body.success).toBe(false);
    expect(third.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(third.body.meta.requestId).toBeTruthy();
  });

  it('13 & 17. Validates environment configuration and fails closed on wildcard or invalid port', () => {
    const valid = parseEnv({
      NODE_ENV: 'production',
      PORT: '8080',
      FRONTEND_ORIGIN: 'https://crm.dreambytesolutions.com',
    });
    expect(valid.PORT).toBe(8080);
    expect(valid.FRONTEND_ORIGINS).toEqual(['https://crm.dreambytesolutions.com']);

    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        PORT: '5000',
        FRONTEND_ORIGIN: '*',
      })
    ).toThrow();

    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        PORT: '99999',
        FRONTEND_ORIGIN: 'http://localhost:3000',
      })
    ).toThrow();
  });

  it('14. Enforces default-deny on auth/RBAC/chat-membership boundary contracts', async () => {
    const app = createApp({
      extraMount: (instance) => {
        instance.get('/api/v1/_test/protected', authenticateSession, (_req, res) => {
          res.json({ success: true });
        });
        instance.get(
          '/api/v1/_test/chat/:conversationId',
          (req, _res, next) => {
            // Simulate SUPER_ADMIN actor trying to access private chat without membership
            const superAdminActor: AuthenticatedActor = {
              user: {
                id: 'u-1',
                email: 'aditya.admin@dreambytesolutions.com',
                primaryRole: 'SUPER_ADMIN',
                status: 'ACTIVE',
                isEmailVerified: true,
                mfaEnabled: false,
              },
              employee: {
                id: 'emp-aditya',
                employeeCode: 'EMP-DBS-001',
                fullName: 'Aditya Sharma',
                workEmail: 'aditya.admin@dreambytesolutions.com',
                department: 'Development',
                designation: 'Chief Technology Officer',
                employmentStatus: 'Active',
              },
              roleAssignments: [],
              effectiveGrants: {
                modules: {
                  chat: { actions: ['view'], scope: 'all' },
                },
                sensitiveGrants: ['admin:view_dashboard'],
              },
              session: {
                sessionId: 'sess-1',
                issuedAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 3600_000).toISOString(),
                idleExpiresAt: new Date(Date.now() + 1800_000).toISOString(),
              },
            };
            req.actor = superAdminActor;
            next();
          },
          authorizeModule('chat', 'view'),
          enforceResourceScope('chat', 'own'),
          requireConversationMembership(async () => false),
          (_req, res) => res.json({ success: true })
        );
        instance.post(
          '/api/v1/_test/reverse-payment',
          (req, _res, next) => {
            req.actor = {
              user: {
                id: 'u-fin',
                email: 'vikram.m@dreambytesolutions.com',
                primaryRole: 'FINANCE',
                status: 'ACTIVE',
                isEmailVerified: true,
                mfaEnabled: false,
              },
              employee: {
                id: 'emp-vikram',
                employeeCode: 'EMP-DBS-008',
                fullName: 'Vikram Malhotra',
                workEmail: 'vikram.m@dreambytesolutions.com',
                department: 'Finance',
                designation: 'Finance & Accounts Lead',
                employmentStatus: 'Active',
              },
              roleAssignments: [],
              effectiveGrants: { modules: {}, sensitiveGrants: ['finance:record_payment'] },
              session: {
                sessionId: 'sess-2',
                issuedAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 3600_000).toISOString(),
                idleExpiresAt: new Date(Date.now() + 1800_000).toISOString(),
              },
            };
            next();
          },
          authorizeSensitiveAction('finance:reverse_payment'),
          (_req, res) => res.json({ success: true })
        );
      },
    });

    const unauth = await request(app).get('/api/v1/_test/protected');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('AUTHENTICATION_REQUIRED');

    const superAdminChat = await request(app).get('/api/v1/_test/chat/conv-private-1');
    expect(superAdminChat.status).toBe(403);
    expect(superAdminChat.body.error.code).toBe('PERMISSION_DENIED');

    const financeReverse = await request(app).post('/api/v1/_test/reverse-payment');
    expect(financeReverse.status).toBe(403);
    expect(financeReverse.body.error.code).toBe('PERMISSION_DENIED');
  });

  it('15 & 16. Aligns all 24 shared permission module IDs with frontend permissionRegistry and shared helpers', () => {
    const registryPath = path.resolve(
      process.cwd(),
      '../frontend/src/lib/permissionRegistry.ts'
    );
    const registrySource = fs.readFileSync(registryPath, 'utf8');
    const registrySection = registrySource.split('export const SENSITIVE_PERMISSIONS_REGISTRY')[0];
    const registryIds = [...registrySection.matchAll(/id:\s*'([^']+)'/g)]
      .map((m) => m[1])
      .sort();
    const sharedIds = [...PERMISSION_MODULE_IDS].sort();

    expect(sharedIds.length).toBe(24);
    expect(sharedIds).toEqual(registryIds);

    expect(formatINRFromPaise(11800000)).toBe('₹1,18,000');

    const sampleAudit: AuditEvent = {
      eventId: 'evt-1',
      actorUserId: 'u-1',
      actorEmployeeId: 'emp-aditya',
      module: 'settings',
      action: 'UPDATE',
      targetResource: 'system_settings',
      timestamp: new Date().toISOString(),
      requestId: 'req-12345678',
      authorizedContext: {
        primaryRole: 'SUPER_ADMIN',
        roleIds: ['SUPER_ADMIN'],
      },
    };
    expect(sampleAudit.module).toBe('settings');
  });

  it('18. Supports clean server startup on ephemeral port and graceful shutdown', async () => {
    const server = startServer(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    expect(server.listening).toBe(true);
    await shutdownServer(server, 'SIGTERM');
    expect(server.listening).toBe(false);
  });
});
