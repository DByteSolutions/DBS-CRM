import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { Router } from 'express';
import mongoose, { Schema, Types } from 'mongoose';
import { z } from 'zod';
import { AuthenticatedActor } from '@dream-byte/shared';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { env } from '../src/config/env.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  buildPaginationMeta,
} from '../src/api/contracts/response.js';
import { parsePaginationQuery } from '../src/api/contracts/pagination.js';
import { createSortParser } from '../src/api/contracts/sorting.js';
import {
  objectIdParamSchema,
  parseObjectIdParam,
  parseDateRange,
  createSearchParser,
} from '../src/api/contracts/filtering.js';
import { serializeDto, serializeDtoList } from '../src/api/serialization/serialize.js';
import { asyncHandler, getTrustedActor } from '../src/api/controllers/controllerTypes.js';
import { runInTransaction } from '../src/api/services/serviceTypes.js';
import { BaseMongooseRepository } from '../src/api/repositories/repositoryTypes.js';
import { validateRequest } from '../src/middleware/validate.js';
import { createRateLimiter } from '../src/middleware/rateLimiter.js';
import {
  authenticateSession,
  authorizeModule,
  enforceResourceScope,
  authorizeSensitiveAction,
} from '../src/middleware/authPlaceholders.js';
import {
  DuplicateResourceError,
  InvalidStateTransitionError,
  UnsupportedMediaTypeError,
  ConflictError,
  NotFoundError,
} from '../src/errors/AppError.js';

interface TestInfraRecord {
  _id?: Types.ObjectId;
  code: string;
  label: string;
  passwordHash?: string;
}

const TestInfraSchema = new Schema<TestInfraRecord>(
  {
    code: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    passwordHash: { type: String },
  },
  { collection: 'test_api_infra_records' }
);

const TestInfraModel =
  mongoose.models.TestApiInfraRecord ||
  mongoose.model<TestInfraRecord>('TestApiInfraRecord', TestInfraSchema);

class TestInfraRepository extends BaseMongooseRepository<TestInfraRecord> {
  constructor() {
    super(TestInfraModel);
  }
}

describe('Phase 3 — Step 3.5: Core API Infrastructure & Shared Request/Response Patterns', () => {
  const repo = new TestInfraRepository();

  function buildTestRouter() {
    const router = Router();

    router.get('/ok', (req, res) => {
      sendSuccess(req, res, { hello: 'world' }, { message: 'Fetched successfully' });
    });

    router.post('/created', (req, res) => {
      sendCreated(req, res, { id: 'abc-123' });
    });

    router.get('/paginated', (req, res) => {
      const pagination = parsePaginationQuery(req.query);
      const items = [{ id: '1', name: 'Sample' }];
      sendPaginated(
        req,
        res,
        items,
        buildPaginationMeta(pagination.page, pagination.limit, 1)
      );
    });

    router.post(
      '/validated',
      validateRequest({
        body: z.object({ title: z.string().min(3) }),
      }),
      (req, res) => {
        sendSuccess(req, res, req.body);
      }
    );

    router.get(
      '/items/:id',
      validateRequest({ params: objectIdParamSchema }),
      (req, res) => {
        sendSuccess(req, res, { id: req.params.id });
      }
    );

    router.get('/errors/:kind', (req, _res, next) => {
      switch (req.params.kind) {
        case 'duplicate':
          return next(new DuplicateResourceError('Record already exists'));
        case 'conflict':
          return next(new ConflictError('Version conflict'));
        case 'transition':
          return next(new InvalidStateTransitionError('Cannot jump Draft -> Paid'));
        case 'media':
          return next(new UnsupportedMediaTypeError('Expected application/json'));
        case 'not-found':
          return next(new NotFoundError('Missing record'));
        case 'unhandled':
          return next(new Error('Sensitive DB host 10.0.0.42 crashed'));
        default:
          return next();
      }
    });

    router.get(
      '/async-boom',
      asyncHandler(async () => {
        throw new ConflictError('Async rejection captured');
      })
    );

    router.get('/protected', authenticateSession, (req, res) => {
      const actor = getTrustedActor(req);
      sendSuccess(req, res, { userId: actor.user.id });
    });

    router.get(
      '/rbac-module',
      authorizeModule('invoices', 'create'),
      (req, res) => {
        sendSuccess(req, res, { ok: true });
      }
    );

    router.get(
      '/rbac-scope',
      enforceResourceScope('leads', 'all'),
      (req, res) => {
        sendSuccess(req, res, { ok: true });
      }
    );

    router.get(
      '/rbac-sensitive',
      authorizeSensitiveAction('finance:void_invoice'),
      (req, res) => {
        sendSuccess(req, res, { ok: true });
      }
    );

    const strictLimiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
    });
    router.get('/limited', strictLimiter, (req, res) => {
      sendSuccess(req, res, { ok: true });
    });

    return router;
  }

  beforeAll(async () => {
    await disconnectDatabase();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await TestInfraModel.deleteMany({});
    }
    await disconnectDatabase();
  });

  it('1. GET /api/health and GET /api/v1/health return 200 with standard envelope', async () => {
    const app = createApp();
    const resA = await request(app).get('/api/health');
    const resB = await request(app).get('/api/v1/health');

    expect(resA.status).toBe(200);
    expect(resA.body.success).toBe(true);
    expect(resA.body.meta.requestId).toBeTruthy();
    expect(resA.body.meta.timestamp).toBeTruthy();

    expect(resB.status).toBe(200);
    expect(resB.body.success).toBe(true);
  });

  it('2. GET /api/v1/ready returns 503 SERVICE_UNAVAILABLE when disconnected', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/ready');

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('4. Propagates incoming X-Request-Id and generates one when omitted', async () => {
    const app = createApp();
    const customId = 'req-step35-trace-001';

    const withHeader = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', customId);
    expect(withHeader.headers['x-request-id']).toBe(customId);
    expect(withHeader.body.meta.requestId).toBe(customId);

    const withoutHeader = await request(app).get('/api/v1/health');
    expect(withoutHeader.headers['x-request-id']).toBeTruthy();
    expect(withoutHeader.body.meta.requestId).toBe(
      withoutHeader.headers['x-request-id']
    );
  });

  it('5 & 6. sendSuccess, sendCreated, and sendPaginated emit canonical envelopes', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const okRes = await request(app).get('/api/v1/test-infra/ok');
    expect(okRes.status).toBe(200);
    expect(okRes.body).toMatchObject({
      success: true,
      message: 'Fetched successfully',
      data: { hello: 'world' },
    });

    const createdRes = await request(app).post('/api/v1/test-infra/created');
    expect(createdRes.status).toBe(201);
    expect(createdRes.body.success).toBe(true);
    expect(createdRes.body.data).toEqual({ id: 'abc-123' });

    const pageRes = await request(app).get(
      '/api/v1/test-infra/paginated?page=1&limit=10'
    );
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data).toEqual([{ id: '1', name: 'Sample' }]);
    expect(pageRes.body.meta.pagination).toEqual({
      page: 1,
      limit: 10,
      totalCount: 1,
      totalPages: 1,
    });
  });

  it('7. Formats standard error codes (409, 415, 422, 404)', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const dup = await request(app).get('/api/v1/test-infra/errors/duplicate');
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_RESOURCE');

    const conflict = await request(app).get('/api/v1/test-infra/errors/conflict');
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CONFLICT');

    const transition = await request(app).get('/api/v1/test-infra/errors/transition');
    expect(transition.status).toBe(422);
    expect(transition.body.error.code).toBe('INVALID_STATE_TRANSITION');

    const media = await request(app).get('/api/v1/test-infra/errors/media');
    expect(media.status).toBe(415);
    expect(media.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const notFound = await request(app).get('/api/v1/test-infra/errors/not-found');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');
  });

  it('8. Returns 400 VALIDATION_ERROR for invalid request bodies', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const res = await request(app)
      .post('/api/v1/test-infra/validated')
      .send({ title: 'ab' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('9. Applies pagination defaults (1, 20) and rejects limit > 100', () => {
    expect(parsePaginationQuery({})).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(parsePaginationQuery({ page: '2', limit: '25' })).toEqual({
      page: 2,
      limit: 25,
      skip: 25,
    });
    expect(() => parsePaginationQuery({ limit: 101 })).toThrow();
    expect(() => parsePaginationQuery({ page: 0 })).toThrow();
  });

  it('10 & 11. Sorting allowlist appends _id tie-breaker and rejects injection/unknown fields', () => {
    const parseSort = createSortParser(['createdAt', 'fullName'], {
      field: 'createdAt',
      order: 'desc',
    });

    expect(parseSort({})).toEqual({
      field: 'createdAt',
      order: 'desc',
      mongoSort: { createdAt: -1, _id: -1 },
    });

    expect(parseSort({ sortBy: 'fullName', sortOrder: 'asc' })).toEqual({
      field: 'fullName',
      order: 'asc',
      mongoSort: { fullName: 1, _id: 1 },
    });

    expect(() => parseSort({ sortBy: '$where' })).toThrow();
    expect(() => parseSort({ sortBy: 'user.passwordHash' })).toThrow();
    expect(() => parseSort({ sortBy: 'secretField' })).toThrow();
    expect(() => parseSort({ sortOrder: 'random' })).toThrow();
  });

  it('12 & 13. Date range validation and regex-safe bounded search parsing', () => {
    const validRange = parseDateRange({
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2026-01-31T23:59:59.000Z',
    });
    expect(validRange.startDate).toBeInstanceOf(Date);
    expect(validRange.endDate).toBeInstanceOf(Date);

    expect(() =>
      parseDateRange({
        startDate: '2026-02-10T00:00:00.000Z',
        endDate: '2026-01-01T00:00:00.000Z',
      })
    ).toThrow();

    const parseSearch = createSearchParser({ maxLength: 50 });
    expect(parseSearch({ search: 'a.*+?^${}()|[]\\b' })).toEqual({
      raw: 'a.*+?^${}()|[]\\b',
      escaped: 'a\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\b',
    });

    expect(() => parseSearch({ search: 'x'.repeat(51) })).toThrow();
  });

  it('14. Rejects invalid ObjectId route parameters with 400 VALIDATION_ERROR', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const bad = await request(app).get('/api/v1/test-infra/items/not-an-objectid');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');

    const validId = new Types.ObjectId().toHexString();
    expect(parseObjectIdParam(validId)).toBe(validId);
    const good = await request(app).get(`/api/v1/test-infra/items/${validId}`);
    expect(good.status).toBe(200);
  });

  it('15 & 16. Enforces default-deny auth and authorization without trusting client headers', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const unauth = await request(app)
      .get('/api/v1/test-infra/protected')
      .set('x-role', 'super_admin');
    expect(unauth.status).toBe(401);
    expect(unauth.body.error.code).toBe('AUTHENTICATION_REQUIRED');

    const modDeny = await request(app).get('/api/v1/test-infra/rbac-module');
    expect(modDeny.status).toBe(401);

    // Simulate a partial actor lacking grants
    const partialApp = createApp({
      extraMount: (app) => {
        const router = Router();
        router.use((req, _res, next) => {
          req.actor = {
            user: {
              id: 'usr-1',
              email: 'user@dreambyte.in',
              primaryRole: 'EMPLOYEE',
              status: 'ACTIVE',
              isEmailVerified: true,
              mfaEnabled: false,
            },
            employee: {
              id: 'emp-1',
              employeeCode: 'EMP-DBS-099',
              fullName: 'Test User',
              workEmail: 'user@dreambyte.in',
              department: 'Sales',
              designation: 'Executive',
              employmentStatus: 'Active',
            },
            roleAssignments: [],
            effectiveGrants: {
              modules: {
                leads: { actions: ['view'], scope: 'own' },
              },
              sensitiveGrants: [],
            },
            session: {
              sessionId: 'sess-1',
              issuedAt: new Date().toISOString(),
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
              idleExpiresAt: new Date(Date.now() + 1800_000).toISOString(),
            },
          } as AuthenticatedActor;
          next();
        });
        router.use(buildTestRouter());
        app.use('/api/v1/test-infra', router);
      },
    });

    const forbiddenMod = await request(partialApp).get(
      '/api/v1/test-infra/rbac-module'
    );
    expect(forbiddenMod.status).toBe(403);
    expect(forbiddenMod.body.error.code).toBe('PERMISSION_DENIED');

    const forbiddenScope = await request(partialApp).get(
      '/api/v1/test-infra/rbac-scope'
    );
    expect(forbiddenScope.status).toBe(403);

    const forbiddenSensitive = await request(partialApp).get(
      '/api/v1/test-infra/rbac-sensitive'
    );
    expect(forbiddenSensitive.status).toBe(403);
  });

  it('17. Sanitizes unhandled internal errors so internal details never leak in production', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const mutableEnv = env as { NODE_ENV: 'development' | 'production' | 'test' };
    const previousEnv = mutableEnv.NODE_ENV;
    mutableEnv.NODE_ENV = 'production';
    try {
      const res = await request(app).get('/api/v1/test-infra/errors/unhandled');
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('10.0.0.42');
      expect(res.body.error.details).toBeUndefined();
    } finally {
      mutableEnv.NODE_ENV = previousEnv;
    }
  });

  it('18. Rejects payloads exceeding configured body limit', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const oversized = 'a'.repeat(1_200_000);
    const res = await request(app)
      .post('/api/v1/test-infra/validated')
      .send({ title: oversized });

    expect([413, 500]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });

  it('19. Enforces CORS policy for allowed vs disallowed origins', async () => {
    const app = createApp();
    const allowedOrigin = env.FRONTEND_ORIGIN.split(',')[0].trim();

    const okCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', allowedOrigin);
    expect(okCors.headers['access-control-allow-origin']).toBe(allowedOrigin);

    const badCors = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil-attacker.example.com');
    expect(badCors.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('20. Rate limiter returns 429 RATE_LIMIT_EXCEEDED after threshold', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const r1 = await request(app).get('/api/v1/test-infra/limited');
    const r2 = await request(app).get('/api/v1/test-infra/limited');
    const r3 = await request(app).get('/api/v1/test-infra/limited');

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('21. GET /api/v1/openapi.json returns valid OpenAPI 3.0.3 JSON spec', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/health']).toBeDefined();
    expect(res.body.paths['/ready']).toBeDefined();
    expect(res.body.paths['/openapi.json']).toBeDefined();
    expect(Array.isArray(res.body['x-planned-modules'])).toBe(true);
    expect(res.body['x-planned-modules'].length).toBeGreaterThan(0);
  });

  it('22. asyncHandler forwards rejected promises to centralized error middleware', async () => {
    const app = createApp({
      extraMount: (app) => {
        app.use('/api/v1/test-infra', buildTestRouter());
      },
    });

    const res = await request(app).get('/api/v1/test-infra/async-boom');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.message).toBe('Async rejection captured');
  });

  it('23. Safe serialization maps _id -> id and strips secrets/confidential fields', () => {
    const oid = new Types.ObjectId();
    const dto = serializeDto({
      _id: oid,
      __v: 2,
      code: 'REC-001',
      passwordHash: '$2b$12$secret',
      nested: {
        tokenHash: 'abc',
        mfaSecret: 'xyz',
        visible: true,
      },
    });

    expect(dto.id).toBe(oid.toHexString());
    expect('_id' in dto).toBe(false);
    expect('__v' in dto).toBe(false);
    expect('passwordHash' in dto).toBe(false);
    expect((dto.nested as Record<string, unknown>).tokenHash).toBeUndefined();
    expect((dto.nested as Record<string, unknown>).mfaSecret).toBeUndefined();
    expect((dto.nested as Record<string, unknown>).visible).toBe(true);

    const list = serializeDtoList([{ _id: oid, label: 'Row', apiKey: 'secret' }]);
    expect(list).toHaveLength(1);
    expect('apiKey' in list[0]).toBe(false);
  });

  describe('Real MongoDB rs0 Readiness & Transactional Repository Integration', () => {
    beforeAll(async () => {
      await connectDatabase({
        uri: 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0',
        dbName: 'dream_byte_crm_integration_test',
        expectedReplicaSet: 'rs0',
        requireReplicaSet: true,
      });
      await TestInfraModel.init();
    });

    beforeEach(async () => {
      await TestInfraModel.deleteMany({});
    });

    it('3. GET /api/v1/ready returns 200 when connected to replica set rs0', async () => {
      const app = createApp();
      const res = await request(app).get('/api/v1/ready');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.ready).toBe(true);
      expect(res.body.data.database.transactionsSupported).toBe(true);
    });

    it('24. runInTransaction + BaseMongooseRepository commits atomically across session', async () => {
      const result = await runInTransaction(
        { requestId: 'tx-commit-test' },
        async (txCtx) => {
          const created = await repo.create(
            { code: 'TX-OK-1', label: 'Committed Row', passwordHash: 'secret' },
            txCtx
          );
          const found = await repo.findById(String(created._id), txCtx);
          return found;
        }
      );

      expect(result).not.toBeNull();
      expect(result?.code).toBe('TX-OK-1');
      expect(await TestInfraModel.countDocuments({ code: 'TX-OK-1' })).toBe(1);
    });

    it('25. runInTransaction + BaseMongooseRepository rolls back completely on failure', async () => {
      await expect(
        runInTransaction({ requestId: 'tx-rollback-test' }, async (txCtx) => {
          await repo.create(
            { code: 'TX-ROLLBACK-1', label: 'Should Roll Back' },
            txCtx
          );
          throw new ConflictError('Simulated mid-transaction failure');
        })
      ).rejects.toThrow('Simulated mid-transaction failure');

      expect(await TestInfraModel.countDocuments({ code: 'TX-ROLLBACK-1' })).toBe(0);
    });
  });
});
