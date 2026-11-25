import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import mongoose, { Schema } from 'mongoose';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseConnection,
} from '../src/database/connection.js';
import { withDatabaseTransaction } from '../src/database/transaction.js';
import {
  DatabaseTransactionsUnavailableError,
  isTransientTransactionError,
} from '../src/database/databaseErrors.js';
import { ValidationError } from '../src/errors/AppError.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

// Isolated temporary test-only models (NOT CRM production schemas)
const AlphaSchema = new Schema({ key: { type: String, required: true, unique: true }, value: String });
const BetaSchema = new Schema({ alphaKey: { type: String, required: true }, note: String });

const TestAlpha =
  mongoose.models.Step33TestAlpha || mongoose.model('Step33TestAlpha', AlphaSchema, '_step33_test_alpha');
const TestBeta =
  mongoose.models.Step33TestBeta || mongoose.model('Step33TestBeta', BetaSchema, '_step33_test_beta');

describe('Phase 3 — Step 3.3: MongoDB ACID Transactions & Rollback (Real MongoDB)', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await TestAlpha.init();
    await TestBeta.init();
  });

  beforeEach(async () => {
    await TestAlpha.deleteMany({});
    await TestBeta.deleteMany({});
  });

  afterAll(async () => {
    await TestAlpha.deleteMany({});
    await TestBeta.deleteMany({});
    await disconnectDatabase();
  });

  it('Test 18: Operates strictly inside isolated integration test database', () => {
    const conn = getDatabaseConnection();
    expect(conn.db?.databaseName).toBe(TEST_DB);
  });

  it('Test 4 & 6: Commits multi-document and multi-collection writes atomically', async () => {
    const result = await withDatabaseTransaction(async (session) => {
      await TestAlpha.create([{ key: 'tx-ok-1', value: 'alpha' }], { session });
      await TestBeta.create([{ alphaKey: 'tx-ok-1', note: 'beta' }], { session });
      return 'committed';
    });

    expect(result).toBe('committed');
    expect(await TestAlpha.countDocuments({ key: 'tx-ok-1' })).toBe(1);
    expect(await TestBeta.countDocuments({ alphaKey: 'tx-ok-1' })).toBe(1);
  });

  it('Test 5, 7 & 8: Rolls back all writes across collections on failure and cleans up session', async () => {
    await expect(
      withDatabaseTransaction(async (session) => {
        await TestAlpha.create([{ key: 'tx-fail-1', value: 'should-rollback' }], { session });
        await TestBeta.create([{ alphaKey: 'tx-fail-1', note: 'should-also-rollback' }], { session });
        throw new Error('Simulated mid-transaction failure');
      })
    ).rejects.toThrow('Simulated mid-transaction failure');

    expect(await TestAlpha.countDocuments({ key: 'tx-fail-1' })).toBe(0);
    expect(await TestBeta.countDocuments({ alphaKey: 'tx-fail-1' })).toBe(0);
  });

  it('Test 15: Propagates AppError without retrying', async () => {
    let attempts = 0;
    await expect(
      withDatabaseTransaction(async () => {
        attempts += 1;
        throw new ValidationError('Invalid test input');
      })
    ).rejects.toBeInstanceOf(ValidationError);

    expect(attempts).toBe(1);
  });

  it('Test 16: Retries transient transaction errors up to limit without duplicating committed data', async () => {
    expect(isTransientTransactionError({ errorLabels: ['TransientTransactionError'] })).toBe(true);
    expect(isTransientTransactionError({ code: 112 })).toBe(true); // WriteConflict
    expect(isTransientTransactionError({ code: 11000 })).toBe(false); // DuplicateKey is permanent
    expect(isTransientTransactionError(new ValidationError('no retry'))).toBe(false);

    let attempts = 0;
    const outcome = await withDatabaseTransaction(
      async (session) => {
        attempts += 1;
        await TestAlpha.create([{ key: 'tx-retry-1', value: `attempt-${attempts}` }], { session });
        if (attempts === 1) {
          const transientErr = Object.assign(new Error('Simulated WriteConflict'), {
            errorLabels: ['TransientTransactionError'],
          });
          throw transientErr;
        }
        return attempts;
      },
      { maxRetries: 2 }
    );

    expect(outcome).toBe(2);
    expect(await TestAlpha.countDocuments({ key: 'tx-retry-1' })).toBe(1);
  });

  it('Test 17: Rejects transactions that exceed configured timeout', async () => {
    await expect(
      withDatabaseTransaction(
        async (session) => {
          await new Promise((resolve) => setTimeout(resolve, 25));
          await TestAlpha.create([{ key: 'tx-timeout-1', value: 'late' }], { session });
        },
        { timeoutMs: 5, maxRetries: 0 }
      )
    ).rejects.toThrow('timeout');

    expect(await TestAlpha.countDocuments({ key: 'tx-timeout-1' })).toBe(0);
  });

  it('Test 9 & 19: Fails closed with 503 DATABASE_TRANSACTIONS_UNAVAILABLE and zero sequential fallbacks when transactions are unavailable', async () => {
    // Simulate mismatched replica set topology -> connected_transactions_unavailable
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'nonexistent_rs_for_test',
      requireReplicaSet: true,
    });

    let callbackExecuted = false;
    await expect(
      withDatabaseTransaction(async (session) => {
        callbackExecuted = true;
        await TestAlpha.create([{ key: 'tx-unavail-1', value: 'never' }], { session });
      })
    ).rejects.toBeInstanceOf(DatabaseTransactionsUnavailableError);

    expect(callbackExecuted).toBe(false);
    expect(await TestAlpha.countDocuments({ key: 'tx-unavail-1' })).toBe(0);

    // Restore valid rs0 connection
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
  });
});
