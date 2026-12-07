import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/database/connection.js';
import { withDatabaseTransaction } from '../src/database/transaction.js';
import { UserModel, EmployeeModel } from '../src/models/identity/index.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  RoleModel,
  SessionModel,
} from '../src/models/access/index.js';
import { OutboxEventModel } from '../src/models/events/outbox.model.js';
import {
  exportAuditLogsToCsv,
  queryAuditLogs,
  recordAuditEvent,
  sanitizeAuditData,
} from '../src/modules/audit/audit.service.js';
import {
  claimNextOutboxEvent,
  createOutboxEvent,
  getOutboxStats,
  markEventFailure,
  markEventSuccess,
  retryDeadLetterEvent,
} from '../src/modules/events/outbox.service.js';
import {
  OutboxWorker,
  registerEventHandler,
} from '../src/modules/events/outbox.worker.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import {
  encryptTotpSecret,
  generateTotpCodeForStep,
  generateTotpSecretBase32,
} from '../src/modules/auth/mfa.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';
const STRONG_PASS = 'DreamByte#Admin38!';

function extractCookie(headers: string[] | string | undefined, name: string): string {
  const list = Array.isArray(headers) ? headers : typeof headers === 'string' ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Step 3.11: Audit Logs & Reliable Event Infrastructure (Real MongoDB rs0)', () => {
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });

    await Promise.all([
      UserModel.init(),
      EmployeeModel.init(),
      RoleModel.init(),
      EmployeeRoleAssignmentModel.init(),
      SessionModel.init(),
      AuditLogModel.init(),
      OutboxEventModel.init(),
    ]);

    app = createApp();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      RoleModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      SessionModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
      OutboxEventModel.deleteMany({}),
    ]);
  });

  describe('1. Centralized Audit Logging Service', () => {
    it('sanitizes metadata by stripping forbidden secrets, tokens, passwords and encryption keys', () => {
      const sensitiveInput = {
        employeeName: 'Rohan Sharma',
        role: 'HR',
        password: 'PlainTextPassword123!',
        passwordHash: '$argon2id$...',
        rawToken: 'secret_raw_token',
        setupToken: 'dbs_setup_12345',
        sessionToken: 'session_secret',
        csrfToken: 'csrf_secret',
        totpSecretEncrypted: 'iv.tag.ciphertext',
        encryptionKey: '0123456789abcdef',
        nested: {
          secret: 'top_secret',
          safeField: 'Visible note',
        },
      };

      const sanitized = sanitizeAuditData(sensitiveInput);
      expect(sanitized).toBeDefined();
      expect(sanitized?.employeeName).toBe('Rohan Sharma');
      expect(sanitized?.role).toBe('HR');
      expect(sanitized?.password).toBeUndefined();
      expect(sanitized?.passwordHash).toBeUndefined();
      expect(sanitized?.rawToken).toBeUndefined();
      expect(sanitized?.setupToken).toBeUndefined();
      expect(sanitized?.sessionToken).toBeUndefined();
      expect(sanitized?.csrfToken).toBeUndefined();
      expect(sanitized?.totpSecretEncrypted).toBeUndefined();
      expect(sanitized?.encryptionKey).toBeUndefined();
      expect((sanitized?.nested as Record<string, unknown>)?.secret).toBeUndefined();
      expect((sanitized?.nested as Record<string, unknown>)?.safeField).toBe('Visible note');
    });

    it('records audit events with actor attribution, outcome, and indexed fields', async () => {
      const empId = new Types.ObjectId();
      const userId = new Types.ObjectId();

      await EmployeeModel.create({
        _id: empId,
        employeeCode: 'EMP-DBS-001',
        fullName: 'Deepansh Tyagi',
        workEmail: 'deepansh@dreambytesolutions.com',
        designation: 'CEO',
        department: 'Development',
        employmentStatus: 'Active',
        location: 'Bengaluru',
        joinDate: '2024-01-01',
        initials: 'DT',
        skills: ['Management'],
      });

      const success = await recordAuditEvent({
        actorUserId: userId,
        actorEmployeeId: empId,
        module: 'settings',
        action: 'SETTINGS_UPDATED',
        targetResource: 'SystemSettings',
        targetId: 'organization_default',
        requestId: 'req-test-audit-01',
        primaryRole: 'SUPER_ADMIN',
        outcome: 'SUCCESS',
        metadata: {
          changedField: 'workingHours',
          previousValue: '9.0',
          newValue: '8.5',
        },
      });

      expect(success).toBe(true);

      const saved = await AuditLogModel.findOne({ requestId: 'req-test-audit-01' }).lean().exec();
      expect(saved).toBeDefined();
      expect(saved?.module).toBe('settings');
      expect(saved?.action).toBe('SETTINGS_UPDATED');
      expect(saved?.outcome).toBe('SUCCESS');
      expect(saved?.actorName).toContain('Deepansh Tyagi (EMP-DBS-001)');
      expect(saved?.sanitizedChanges?.changedField).toBe('workingHours');
    });

    it('queries audit logs with pagination, filtering by module, action, and search', async () => {
      // Seed 5 audit records across modules
      await AuditLogModel.create([
        {
          module: 'auth',
          action: 'LOGIN_SUCCEEDED',
          targetResource: 'users',
          requestId: 'req-1',
          outcome: 'SUCCESS',
          authorizedContext: { primaryRole: 'SUPER_ADMIN' },
        },
        {
          module: 'auth',
          action: 'LOGIN_FAILED',
          targetResource: 'users',
          requestId: 'req-2',
          outcome: 'FAILURE',
          authorizedContext: { primaryRole: 'SYSTEM' },
        },
        {
          module: 'accounts',
          action: 'ACCOUNT_PROVISIONED',
          targetResource: 'users',
          targetId: 'usr-target-123',
          requestId: 'req-3',
          outcome: 'SUCCESS',
          authorizedContext: { primaryRole: 'SUPER_ADMIN' },
        },
        {
          module: 'settings',
          action: 'HOLIDAY_CREATED',
          targetResource: 'Holiday',
          requestId: 'req-4',
          outcome: 'SUCCESS',
          authorizedContext: { primaryRole: 'SUPER_ADMIN' },
        },
        {
          module: 'permissions',
          action: 'ROLE_ASSIGNED',
          targetResource: 'employee_role_assignments',
          requestId: 'req-5',
          outcome: 'SUCCESS',
          authorizedContext: { primaryRole: 'SUPER_ADMIN' },
        },
      ]);

      // Filter by module 'auth'
      const authResult = await queryAuditLogs({ module: 'auth' });
      expect(authResult.items.length).toBe(2);
      expect(authResult.pagination.totalCount).toBe(2);

      // Filter by action 'LOGIN_FAILED'
      const failedResult = await queryAuditLogs({ action: 'LOGIN_FAILED' });
      expect(failedResult.items.length).toBe(1);
      expect(failedResult.items[0].requestId).toBe('req-2');

      // Search by targetId
      const searchResult = await queryAuditLogs({ search: 'usr-target-123' });
      expect(searchResult.items.length).toBe(1);
      expect(searchResult.items[0].action).toBe('ACCOUNT_PROVISIONED');

      // Pagination
      const pageResult = await queryAuditLogs({ page: 1, limit: 2 });
      expect(pageResult.items.length).toBe(2);
      expect(pageResult.pagination.totalPages).toBe(3);
    });

    it('exports audit logs to CSV with formatted headers and escaped quotes', async () => {
      await AuditLogModel.create({
        module: 'settings',
        action: 'SETTINGS_UPDATED',
        targetResource: 'SystemSettings',
        targetId: 'organization_default',
        requestId: 'req-csv-export',
        actorName: 'Admin "Special" User',
        outcome: 'SUCCESS',
        authorizedContext: { primaryRole: 'SUPER_ADMIN', ipAddress: '127.0.0.1' },
        sanitizedChanges: { note: 'Updated with "quoted" description' },
      });

      const csv = await exportAuditLogsToCsv({ module: 'settings' });
      expect(csv).toContain('Event ID');
      expect(csv).toContain('SETTINGS_UPDATED');
      expect(csv).toContain('SystemSettings');
      expect(csv).toContain('Admin ""Special"" User');
    });
  });

  describe('2. Transactional Outbox & Reliable Event Processing', () => {
    it('creates outbox events transactionally and rolls back if database transaction aborts', async () => {
      // Intentional abort
      try {
        await withDatabaseTransaction(
          async (dbSession) => {
            await createOutboxEvent(
              {
                eventType: 'EMPLOYEE_INVITATION_EMAIL',
                aggregateType: 'User',
                aggregateId: 'usr-abort-test',
                payload: { email: 'abort@test.com' },
              },
              dbSession
            );
            throw new Error('Simulated business failure after event write');
          },
          { requestId: 'req-tx-abort' }
        );
      } catch {
        // Expected
      }

      // Event must not exist
      const abortedEvent = await OutboxEventModel.findOne({ aggregateId: 'usr-abort-test' }).exec();
      expect(abortedEvent).toBeNull();

      // Successful commit
      await withDatabaseTransaction(
        async (dbSession) => {
          await createOutboxEvent(
            {
              eventType: 'EMPLOYEE_INVITATION_EMAIL',
              aggregateType: 'User',
              aggregateId: 'usr-commit-test',
              payload: { email: 'committed@test.com' },
            },
            dbSession
          );
        },
        { requestId: 'req-tx-commit' }
      );

      const committedEvent = await OutboxEventModel.findOne({ aggregateId: 'usr-commit-test' }).exec();
      expect(committedEvent).toBeDefined();
      expect(committedEvent?.status).toBe('PENDING');
      expect(committedEvent?.retryCount).toBe(0);
    });

    it('atomically claims pending events and prevents race conditions with concurrent workers', async () => {
      const event = await createOutboxEvent({
        eventType: 'ROLE_ASSIGNMENT_CHANGED',
        aggregateType: 'Employee',
        aggregateId: 'emp-1',
        payload: { role: 'SALES_MANAGER' },
      });

      // Worker 1 claims event
      const claimedByWorker1 = await claimNextOutboxEvent('worker-1', 30_000);
      expect(claimedByWorker1).toBeDefined();
      expect(claimedByWorker1?.eventId).toBe(event.eventId);
      expect(claimedByWorker1?.status).toBe('PROCESSING');
      expect(claimedByWorker1?.lockedBy).toBe('worker-1');

      // Worker 2 attempts to claim next event; none available because it is locked
      const claimedByWorker2 = await claimNextOutboxEvent('worker-2', 30_000);
      expect(claimedByWorker2).toBeNull();
    });

    it('reclaims stale locks when worker crashes (crash recovery)', async () => {
      const event = await createOutboxEvent({
        eventType: 'TASK_ASSIGNED',
        aggregateType: 'Task',
        aggregateId: 'task-crash-test',
        payload: { taskCode: 'TSK-001' },
      });

      // Claim with past expiration (simulates a crashed worker whose lock expired)
      await OutboxEventModel.updateOne(
        { eventId: event.eventId },
        {
          status: 'PROCESSING',
          lockedAt: new Date(Date.now() - 10000),
          lockedBy: 'worker-crashed',
          lockExpiresAt: new Date(Date.now() - 5000),
        }
      );

      // Worker 2 reclaims the stale event
      const recoveredByWorker2 = await claimNextOutboxEvent('worker-healthy', 60_000);
      expect(recoveredByWorker2).toBeDefined();
      expect(recoveredByWorker2?.eventId).toBe(event.eventId);
      expect(recoveredByWorker2?.lockedBy).toBe('worker-healthy');
    });

    it('applies exponential backoff on failure and transitions to DEAD_LETTER after maxRetries', async () => {
      const event = await createOutboxEvent({
        eventType: 'SECURITY_ALERT',
        aggregateType: 'User',
        aggregateId: 'usr-fail-test',
        payload: { alert: 'Suspicious IP' },
        maxRetries: 3,
      });

      const workerId = 'worker-retry-test';

      // Attempt 1 fails
      await claimNextOutboxEvent(workerId);
      const fail1 = await markEventFailure(event.eventId, workerId, 'Network timeout attempt 1', 100);
      expect(fail1?.status).toBe('FAILED');
      expect(fail1?.retryCount).toBe(1);
      expect(fail1?.errorHistory.length).toBe(1);

      // Attempt 2 fails
      // Reset nextRetryAt to past to simulate time passed
      await OutboxEventModel.updateOne({ eventId: event.eventId }, { nextRetryAt: new Date(Date.now() - 1000) });
      await claimNextOutboxEvent(workerId);
      const fail2 = await markEventFailure(event.eventId, workerId, 'Network timeout attempt 2', 100);
      expect(fail2?.status).toBe('FAILED');
      expect(fail2?.retryCount).toBe(2);

      // Attempt 3 reaches maxRetries (3) -> DEAD_LETTER
      await OutboxEventModel.updateOne({ eventId: event.eventId }, { nextRetryAt: new Date(Date.now() - 1000) });
      await claimNextOutboxEvent(workerId);
      const fail3 = await markEventFailure(event.eventId, workerId, 'Fatal service unreachable', 100);
      expect(fail3?.status).toBe('DEAD_LETTER');
      expect(fail3?.retryCount).toBe(3);
    });

    it('allows an administrator to replay a DEAD_LETTER event', async () => {
      const event = await createOutboxEvent({
        eventType: 'EMPLOYEE_INVITATION_EMAIL',
        aggregateType: 'User',
        aggregateId: 'usr-replay-test',
        payload: { email: 'replay@test.com' },
        maxRetries: 1,
      });

      await claimNextOutboxEvent('worker-test');
      await markEventFailure(event.eventId, 'worker-test', 'Failed attempt');

      const deadEvent = await OutboxEventModel.findOne({ eventId: event.eventId }).exec();
      expect(deadEvent?.status).toBe('DEAD_LETTER');

      // Operator replay
      const replayed = await retryDeadLetterEvent(event.eventId);
      expect(replayed.status).toBe('PENDING');

      // Now available for claiming again
      const claimedAfterReplay = await claimNextOutboxEvent('worker-fresh');
      expect(claimedAfterReplay?.eventId).toBe(event.eventId);
    });

    it('processes batch events with OutboxWorker and executes registered handlers', async () => {
      let handledCount = 0;
      registerEventHandler('CUSTOM_TEST_EVENT', async (evt) => {
        if (evt.payload.failOnce && evt.retryCount === 0) {
          throw new Error('Handler simulated error');
        }
        handledCount++;
      });

      await createOutboxEvent({
        eventType: 'CUSTOM_TEST_EVENT',
        aggregateType: 'Test',
        aggregateId: 'agg-1',
        payload: { msg: 'Hello 1' },
      });
      await createOutboxEvent({
        eventType: 'CUSTOM_TEST_EVENT',
        aggregateType: 'Test',
        aggregateId: 'agg-2',
        payload: { msg: 'Hello 2' },
      });

      const worker = new OutboxWorker({ batchSize: 5 });
      const processed = await worker.processBatch();

      expect(processed).toBe(2);
      expect(handledCount).toBe(2);

      const stats = await getOutboxStats();
      expect(stats.completed).toBe(2);
      expect(stats.pending).toBe(0);
    });
  });

  describe('3. Super Admin Audit & Event APIs', () => {
    let adminCookie: string;
    let csrfToken: string;
    let employeeCookie: string;

    beforeEach(async () => {
      const passwordHash = await hashPassword(STRONG_PASS);
      const totpSecret = generateTotpSecretBase32();
      const totpEncrypted = encryptTotpSecret(totpSecret);

      const [adminUser, regUser] = await UserModel.create([
        {
          email: 'admin@dreambytesolutions.com',
          passwordHash,
          primaryRole: 'SUPER_ADMIN',
          status: 'ACTIVE',
          isEmailVerified: true,
          totpEnabled: true,
          totpSecretEncrypted: totpEncrypted,
        },
        {
          email: 'employee@dreambytesolutions.com',
          passwordHash,
          primaryRole: 'EMPLOYEE',
          status: 'ACTIVE',
          isEmailVerified: true,
          totpEnabled: false,
        },
      ]);

      const [adminEmp, regEmp] = await EmployeeModel.create([
        {
          employeeCode: 'EMP-DBS-001',
          fullName: 'Super Admin',
          workEmail: 'admin@dreambytesolutions.com',
          designation: 'CEO',
          department: 'Development',
          employmentStatus: 'Active',
          location: 'Bengaluru',
          joinDate: '2024-01-01',
          initials: 'SA',
          skills: ['Management'],
          userId: adminUser._id,
        },
        {
          employeeCode: 'EMP-DBS-002',
          fullName: 'Regular Employee',
          workEmail: 'employee@dreambytesolutions.com',
          designation: 'Software Engineer',
          department: 'Development',
          employmentStatus: 'Active',
          location: 'Bengaluru',
          joinDate: '2024-01-01',
          initials: 'RE',
          skills: ['TypeScript'],
          userId: regUser._id,
        },
      ]);

      await UserModel.updateOne({ _id: adminUser._id }, { employeeId: adminEmp._id });
      await UserModel.updateOne({ _id: regUser._id }, { employeeId: regEmp._id });

      const [superRole, empRole] = await RoleModel.create([
        {
          code: 'SUPER_ADMIN',
          name: 'Super Administrator',
          description: 'Full governance',
          isSystem: true,
          status: 'Active',
          permissions: new Map([
            ['super_admin', { actions: ['view', 'manage'], scope: 'all' }],
            ['audit_logs', { actions: ['view', 'export', 'manage'], scope: 'all' }],
          ]),
        },
        {
          code: 'EMPLOYEE',
          name: 'Employee',
          description: 'Standard access',
          isSystem: true,
          status: 'Active',
          permissions: new Map([
            ['dashboard', { actions: ['view'], scope: 'all' }],
          ]),
        },
      ]);

      await EmployeeRoleAssignmentModel.create([
        {
          employeeId: adminEmp._id,
          roleId: superRole._id,
          roleCode: 'SUPER_ADMIN',
          userId: adminUser._id,
          isPrimary: true,
          status: 'Active',
          assignedBy: adminUser._id,
          assignedAt: new Date(),
        },
        {
          employeeId: regEmp._id,
          roleId: empRole._id,
          roleCode: 'EMPLOYEE',
          userId: regUser._id,
          isPrimary: true,
          status: 'Active',
          assignedBy: adminUser._id,
          assignedAt: new Date(),
        },
      ]);

      // Fetch CSRF token
      const csrfRes = await request(app).get('/api/v1/auth/csrf');
      const csrfInit = csrfRes.body.data.csrfToken as string;

      // Admin Login with MFA
      const adminCode = generateTotpCodeForStep(totpSecret, Math.floor(Date.now() / 1000 / 30));
      const adminLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', `dbs_csrf=${csrfInit}`)
        .set('X-CSRF-Token', csrfInit)
        .send({
          email: 'admin@dreambytesolutions.com',
          password: STRONG_PASS,
          totpCode: adminCode,
        });

      expect(adminLoginRes.status).toBe(200);
      adminCookie = extractCookie(adminLoginRes.headers['set-cookie'] as unknown as string[] | undefined, 'dbs_session');
      csrfToken = extractCookie(adminLoginRes.headers['set-cookie'] as unknown as string[] | undefined, 'dbs_csrf');

      // Regular Employee Login
      const empLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', `dbs_csrf=${csrfInit}`)
        .set('X-CSRF-Token', csrfInit)
        .send({
          email: 'employee@dreambytesolutions.com',
          password: STRONG_PASS,
        });

      expect(empLoginRes.status).toBe(200);
      employeeCookie = extractCookie(empLoginRes.headers['set-cookie'] as unknown as string[] | undefined, 'dbs_session');
    });

    it('allows Super Admin to list audit logs and denies regular employee with 403', async () => {
      // Super Admin succeeds
      const adminRes = await request(app)
        .get('/api/v1/admin/audit')
        .set('Cookie', `dbs_session=${adminCookie}`);

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.success).toBe(true);
      expect(Array.isArray(adminRes.body.data)).toBe(true);

      // Regular employee forbidden
      const empRes = await request(app)
        .get('/api/v1/admin/audit')
        .set('Cookie', `dbs_session=${employeeCookie}`);

      expect(empRes.status).toBe(403);
      expect(empRes.body.error.code).toBe('PERMISSION_DENIED');
    });

    it('exports audit logs as CSV for authorized Super Admin', async () => {
      const exportRes = await request(app)
        .get('/api/v1/admin/audit/export')
        .set('Cookie', `dbs_session=${adminCookie}`);

      expect(exportRes.status).toBe(200);
      expect(exportRes.headers['content-type']).toContain('text/csv');
      expect(exportRes.headers['content-disposition']).toContain('attachment; filename=');
    });

    it('returns outbox stats and allows retrying a dead-letter event', async () => {
      // Create a dead letter event
      const event = await createOutboxEvent({
        eventType: 'EMPLOYEE_INVITATION_EMAIL',
        aggregateType: 'User',
        aggregateId: 'usr-dead-api-test',
        payload: { email: 'dead@test.com' },
        maxRetries: 1,
      });

      await claimNextOutboxEvent('worker-api');
      await markEventFailure(event.eventId, 'worker-api', 'Simulated failure');

      // Check stats
      const statsRes = await request(app)
        .get('/api/v1/admin/events/stats')
        .set('Cookie', `dbs_session=${adminCookie}`);

      expect(statsRes.status).toBe(200);
      expect(statsRes.body.data.deadLetter).toBe(1);

      // Retry event
      const retryRes = await request(app)
        .post(`/api/v1/admin/events/${event.eventId}/retry`)
        .set('Cookie', `dbs_session=${adminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken);

      expect(retryRes.status).toBe(200);
      expect(retryRes.body.data.status).toBe('PENDING');

      // Confirm stats updated: the dead-letter event moved back to PENDING.
      // Other earlier tests in this suite may leave their own PENDING events,
      // so assert the delta rather than an absolute count.
      const updatedStats = await getOutboxStats();
      expect(updatedStats.deadLetter).toBe(0);
      expect(updatedStats.pending).toBe((statsRes.body.data.pending as number) + 1);
    });
  });
});
