import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ProspectModel, CaptureSourceModel } from '../src/models/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { createAuthenticatedSession } from '../src/modules/auth/session.service.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

describe('Meta (Facebook / Instagram) Lead Ads Webhook Integration', () => {
  let app: ReturnType<typeof createApp>;
  let authCookie: string;
  let csrfToken: string;

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
    });
    app = createApp();

    await ProspectModel.deleteMany({});
    await CaptureSourceModel.deleteMany({});
    await EmployeeModel.deleteMany({});
    await UserModel.deleteMany({});
    await RoleModel.deleteMany({});

    // Seed roles
    for (const r of SYSTEM_ROLES_SEED) {
      await RoleModel.create(r);
    }

    // Seed test admin user & employee
    const adminUser = await UserModel.create({
      email: 'deepansh@dreambytesolutions.com',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: false,
    });

    const adminEmp = await EmployeeModel.create({
      employeeCode: 'EMP-ADM-01',
      userId: adminUser._id,
      fullName: 'Deepansh Tyagi',
      workEmail: adminUser.email,
      workPhone: '+919999900001',
      department: 'Development',
      designation: 'Managing Director',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2024',
      initials: 'DT',
    });

    // Assign role
    const adminRole = await RoleModel.findOne({ code: 'SUPER_ADMIN' });
    await EmployeeRoleAssignmentModel.create({
      employeeId: adminEmp._id,
      roleId: adminRole!._id,
      roleCode: 'SUPER_ADMIN',
      userId: adminUser._id,
      isPrimary: true,
      status: 'Active',
      assignedBy: adminUser._id,
      assignedAt: new Date(),
    });

    const session = await createAuthenticatedSession({
      userId: adminUser._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'test-agent',
    });

    authCookie = `dbs_session=${session.rawSessionToken}`;
    csrfToken = session.rawCsrfToken;
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('1. Meta Webhook Handshake Verification (GET /webhooks/meta)', () => {
    it('returns challenge string on valid verify token and subscribe mode', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/webhooks/meta')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'dreambyte_meta_secret_2026',
          'hub.challenge': '1158201444',
        });

      expect(res.status).toBe(200);
      expect(res.text).toBe('1158201444');
    });

    it('rejects with 403 on invalid verify token', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/webhooks/meta')
        .query({
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong_invalid_token',
          'hub.challenge': '1158201444',
        });

      expect(res.status).toBe(403);
      expect(res.text).toContain('Forbidden');
    });
  });

  describe('2. Meta Webhook Ingestion (POST /webhooks/meta)', () => {
    it('successfully ingests a lead payload into MongoDB with duplicate detection', async () => {
      const res = await request(app)
        .post('/api/v1/data-collection/webhooks/meta')
        .send({
          object: 'page',
          entry: [
            {
              id: '100208444444444',
              time: 1716982400,
              changes: [
                {
                  field: 'leadgen',
                  value: {
                    ad_id: '120208111111111',
                    form_id: '120208222222222',
                    leadgen_id: '120208333333333',
                    created_time: 1716982390,
                    page_id: '100208444444444',
                    // Simulated field payload embedded
                    full_name: 'Rajesh Sharma',
                    phone_number: '+91 9876543210',
                    email: 'rajesh.sharma@example.com',
                    company_name: 'Apex Logistics Pvt Ltd',
                    city: 'Bengaluru',
                    service: 'CRM Implementation',
                    campaign_name: 'Meta Real Estate Scale 2026',
                  },
                },
              ],
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('EVENT_RECEIVED');
      expect(res.body.prospectCode).toMatch(/^DC-/);
      expect(res.body.isDuplicate).toBe(false);

      // Verify in DB
      const prospect = await ProspectModel.findOne({ prospectCode: res.body.prospectCode });
      expect(prospect).not.toBeNull();
      expect(prospect?.contactPerson.name).toBe('Rajesh Sharma');
      expect(prospect?.companyName).toBe('Apex Logistics Pvt Ltd');
      expect(prospect?.source).toBe('Meta / Facebook Ads');
      expect(prospect?.location).toBe('Bengaluru');
      expect(prospect?.sourceDetails?.campaignName).toBe('Meta Real Estate Scale 2026');
      expect(prospect?.verificationStatus).toBe('Pending');
      expect(prospect?.assignedOwnerName).toBe('Deepansh Tyagi');
    });

    it('flags incoming lead as duplicate if phone or email matches existing prospect', async () => {
      const res = await request(app)
        .post('/api/v1/data-collection/webhooks/meta')
        .send({
          full_name: 'Rajesh Sharma',
          phone_number: '+91 9876543210', // same phone as previous test
          email: 'different.email@example.com',
          company_name: 'Apex Logistics',
          campaign_name: 'Second Retargeting Ad',
        });

      expect(res.status).toBe(200);
      expect(res.body.isDuplicate).toBe(true);

      const dupRecord = await ProspectModel.findOne({ prospectCode: res.body.prospectCode });
      expect(dupRecord?.isDuplicate).toBe(true);
      expect(dupRecord?.status).toBe('Potential Duplicate');
      expect(dupRecord?.duplicateDetails?.matchedField).toBe('phone');
    });
  });

  describe('3. Meta Integration Status & Lead Simulation (Authenticated)', () => {
    it('returns Meta configuration status, webhook URL, and lead counts', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/webhooks/meta/status')
        .set('Cookie', authCookie);

      expect(res.status).toBe(200);
      expect(res.body.data.webhookUrl).toContain('/api/v1/data-collection/webhooks/meta');
      expect(res.body.data.verifyToken).toBe('dreambyte_meta_secret_2026');
      expect(res.body.data.totalMetaLeads).toBeGreaterThanOrEqual(2);
    });

    it('allows simulating a Meta lead via authenticated endpoint', async () => {
      const res = await request(app)
        .post('/api/v1/data-collection/webhooks/meta/simulate')
        .set('Cookie', authCookie)
        .set('x-csrf-token', csrfToken)
        .send({
          full_name: 'Ananya Deshmukh',
          phone_number: '+91 9822334455',
          email: 'ananya@scaleup.in',
          company_name: 'ScaleUp Technologies',
          city: 'Pune',
          service: 'Enterprise Sales Automation',
          campaign_name: 'Meta High-Growth Tech Campaign',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.success).toBe(true);
      expect(res.body.data.prospect.contactPerson.name).toBe('Ananya Deshmukh');
      expect(res.body.data.prospect.source).toBe('Meta / Facebook Ads');
    });
  });
});
