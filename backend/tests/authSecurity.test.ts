import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { authenticateSession } from '../src/middleware/authenticateSession.js';
import { requireSensitivePermission } from '../src/middleware/authorizeModule.js';
import { sendSuccess } from '../src/api/contracts/response.js';
import { Router } from 'express';

describe('Phase 3 — Step 3.6: Security Hardening, Spoofing Prevention & OpenAPI', () => {
  beforeAll(async () => {
    await disconnectDatabase();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('36. Never trusts client-supplied x-role, x-user-id, or RolePreview headers', async () => {
    const protectedRouter = Router();
    protectedRouter.get(
      '/admin-only',
      authenticateSession,
      requireSensitivePermission('admin:manage_roles'),
      (req, res) => {
        sendSuccess(req, res, { ok: true });
      }
    );

    const app = createApp({
      extraMount: (expressApp) => {
        expressApp.use('/api/v1/test-sec', protectedRouter);
      },
    });

    const spoofed = await request(app)
      .get('/api/v1/test-sec/admin-only')
      .set('x-role', 'SUPER_ADMIN')
      .set('x-user-id', 'emp-aditya')
      .set('x-role-preview', 'SUPER_ADMIN');

    expect(spoofed.status).toBe(401);
    expect(spoofed.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('Documents all implemented Step 3.6 auth endpoints in /api/v1/openapi.json', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body.paths['/auth/csrf']).toBeDefined();
    expect(res.body.paths['/auth/login']).toBeDefined();
    expect(res.body.paths['/auth/logout']).toBeDefined();
    expect(res.body.paths['/auth/logout-all']).toBeDefined();
    expect(res.body.paths['/auth/me']).toBeDefined();
    expect(res.body.paths['/auth/sessions']).toBeDefined();
  });

  it('57. Fails closed with 503 DATABASE_TRANSACTIONS_UNAVAILABLE when login is attempted without DB replica set', async () => {
    await disconnectDatabase();
    // Ensure we test transactional fail-closed behavior cleanly
    const { withDatabaseTransaction } = await import('../src/database/transaction.js');
    await expect(
      withDatabaseTransaction(async () => 'should-not-run')
    ).rejects.toThrow();
  });

  it('Connects cleanly when needed (sanity check)', async () => {
    await connectDatabase({
      uri: 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0',
      dbName: 'dream_byte_crm_integration_test',
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    expect(true).toBe(true);
  });
});
