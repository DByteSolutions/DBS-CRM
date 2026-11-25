import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import defaultApp from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

describe('Phase 3 — Step 3.3: Database Readiness & Liveness Endpoints', () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it('Test 14: Reports liveness on /api/health and 503 on /api/v1/ready when database is disconnected', async () => {
    await disconnectDatabase();

    const health = await request(defaultApp).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const ready = await request(defaultApp).get('/api/v1/ready');
    expect(ready.status).toBe(503);
    expect(ready.body.success).toBe(false);
    expect(ready.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(ready.body)).not.toContain('mongodb://');
    expect(JSON.stringify(ready.body)).not.toContain('127.0.0.1');
  });

  it('Test 14: Reports 200 ready on /api/v1/ready when connected to rs0 replica set', async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });

    const ready = await request(defaultApp).get('/api/v1/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.success).toBe(true);
    expect(ready.body.data.ready).toBe(true);
    expect(ready.body.data.database.state).toBe('connected_ready');
    expect(ready.body.data.database.transactionsSupported).toBe(true);
    expect(ready.body.meta.requestId).toBeTruthy();
  });

  it('Test 14: Reports 503 DATABASE_TRANSACTIONS_UNAVAILABLE when replica set does not match', async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'wrong_rs_name',
      requireReplicaSet: true,
    });

    const ready = await request(defaultApp).get('/api/v1/ready');
    expect(ready.status).toBe(503);
    expect(ready.body.success).toBe(false);
    expect(ready.body.error.code).toBe('DATABASE_TRANSACTIONS_UNAVAILABLE');
  });
});
