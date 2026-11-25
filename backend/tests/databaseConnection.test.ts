import { describe, it, expect, afterAll } from 'vitest';
import { Writable } from 'node:stream';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
  getDatabaseStatus,
  isDatabaseReady,
} from '../src/database/connection.js';
import { verifyDatabaseTopology } from '../src/database/topology.js';
import { sanitizeMongoUriForLog } from '../src/database/databaseErrors.js';
import { createLogger } from '../src/utils/logger.js';
import { startServer, shutdownServer } from '../src/index.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

describe('Phase 3 — Step 3.3: MongoDB Connection & Replica-Set Topology (Real MongoDB)', () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it('Test 1 & 2: Connects to configured local rs0 replica set and verifies topology', async () => {
    const conn = await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });

    expect(conn.readyState).toBe(1);
    expect(isDatabaseReady()).toBe(true);

    const status = getDatabaseStatus();
    expect(status.state).toBe('connected_ready');
    expect(status.transactionsSupported).toBe(true);
    expect(status.topologyType).toBe('replica_set');
    expect(status.replicaSetConfigured).toBe(true);

    const topology = await verifyDatabaseTopology(conn, 'rs0', true);
    expect(topology.reachable).toBe(true);
    expect(topology.replicaSetName).toBe('rs0');
    expect(topology.isWritablePrimary).toBe(true);
    expect(topology.transactionsSupported).toBe(true);
  });

  it('Test 3: Opens and closes a real MongoDB ClientSession cleanly', async () => {
    const conn = getDatabaseConnection();
    const session = await conn.startSession();
    expect(session.id).toBeDefined();
    await session.endSession();
    expect(session.hasEnded).toBe(true);
  });

  it('Test 13: Handles concurrent connectDatabase calls without duplicate connections', async () => {
    await disconnectDatabase();
    const [c1, c2, c3] = await Promise.all([
      connectDatabase({ uri: TEST_URI, dbName: TEST_DB, expectedReplicaSet: 'rs0' }),
      connectDatabase({ uri: TEST_URI, dbName: TEST_DB, expectedReplicaSet: 'rs0' }),
      connectDatabase({ uri: TEST_URI, dbName: TEST_DB, expectedReplicaSet: 'rs0' }),
    ]);

    expect(c1).toBe(c2);
    expect(c2).toBe(c3);
    expect(isDatabaseReady()).toBe(true);
  });

  it('Test 10 & 11: Updates readiness on disconnection and recovers on reconnection', async () => {
    expect(isDatabaseReady()).toBe(true);

    await disconnectDatabase();
    expect(isDatabaseReady()).toBe(false);
    expect(getDatabaseStatus().state).toBe('disconnected');

    await connectDatabase({ uri: TEST_URI, dbName: TEST_DB, expectedReplicaSet: 'rs0' });
    expect(isDatabaseReady()).toBe(true);
    expect(getDatabaseStatus().state).toBe('connected_ready');
  });

  it('Test 12: Gracefully shuts down HTTP server and closes MongoDB connection', async () => {
    const server = startServer(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    expect(server.listening).toBe(true);
    expect(isDatabaseReady()).toBe(true);

    await shutdownServer(server, 'SIGTERM');
    expect(server.listening).toBe(false);
    expect(isDatabaseReady()).toBe(false);
    expect(getDatabaseStatus().readyState).toBe(0);
  });

  it('Test 20: Redacts database URIs and credentials in structured logs', () => {
    const sanitized = sanitizeMongoUriForLog(
      'mongodb://admin:SuperSecretPass123@db.internal:27017/dream_byte_crm_prod?authSource=admin'
    );
    expect(sanitized).toBe('mongodb://db.internal:27017/dream_byte_crm_prod');
    expect(sanitized).not.toContain('SuperSecretPass123');
    expect(sanitized).not.toContain('admin:');

    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk.toString());
        cb();
      },
    });
    const testLogger = createLogger(stream, 'info');
    testLogger.error(
      {
        mongodbUri: 'mongodb://user:Secret999@127.0.0.1:27017/test',
        connectionString: 'mongodb+srv://root:Pass@cluster.example.com',
      },
      'Simulated DB log'
    );
    const out = chunks.join('');
    expect(out).not.toContain('Secret999');
    expect(out).not.toContain('root:Pass');
    expect(out).toContain('[REDACTED]');
  });
});
