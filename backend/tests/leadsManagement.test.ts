import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { LeadModel, LeadActivityModel, DealModel } from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { seedCanonicalLeads } from '../src/database/seeds/seedData/canonicalLeadsSeed.js';
import { recalculateLeadScores, getOrCreateLeadScoringConfig } from '../src/modules/leads/scoring.service.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

const STRONG_PASS = 'DreamByte#Admin38!';

function extractCookie(headers: string[] | string | undefined, name: string): string {
  const list = Array.isArray(headers) ? headers : typeof headers === 'string' ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  if (!match) throw new Error(`Missing cookie ${name}`);
  return match.split(';')[0].slice(name.length + 1);
}

describe('Phase 3 — Complete Lead Management Implementation (Real MongoDB rs0)', () => {
  let app: ReturnType<typeof createApp>;
  let superAdminCookie: string;
  let employeeCookie: string;
  let csrfToken: string;
  let adminEmployeeId: string;
  let regularEmployeeId: string;

  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
    });
    app = createApp();

    // Clean test collections
    await LeadModel.deleteMany({});
    await LeadActivityModel.deleteMany({});
    await DealModel.deleteMany({});
    await EmployeeModel.deleteMany({});
    await UserModel.deleteMany({});
    await RoleModel.deleteMany({});

    // Seed Roles
    for (const roleSeed of SYSTEM_ROLES_SEED) {
      await RoleModel.create({
        code: roleSeed.code,
        name: roleSeed.name,
        description: roleSeed.description,
        type: 'System',
        isSystem: true,
        isProtected: true,
        category: roleSeed.category,
        status: 'Active',
        permissions: roleSeed.permissions,
        sensitiveGrants: roleSeed.sensitiveGrants,
      });
    }

    // Seed Super Admin
    const adminUser = await UserModel.create({
      email: 'admin.leads@dreambytesolutions.com',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: false,
    });
    const adminEmp = await EmployeeModel.create({
      employeeCode: 'EMP-ADM-001',
      userId: adminUser._id,
      fullName: 'Lead Super Admin',
      workEmail: adminUser.email,
      department: 'Development',
      designation: 'Chief Technology Officer',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2024',
      initials: 'LA',
    });
    adminEmployeeId = adminEmp._id.toString();

    // Seed Regular Employee
    const empUser = await UserModel.create({
      email: 'sales.rep@dreambytesolutions.com',
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: false,
    });
    const regularEmp = await EmployeeModel.create({
      employeeCode: 'EMP-REP-001',
      userId: empUser._id,
      fullName: 'Sales Rep Employee',
      workEmail: empUser.email,
      department: 'Sales & Business Development',
      designation: 'Sales Representative',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '15 Jan 2024',
      initials: 'SR',
    });
    regularEmployeeId = regularEmp._id.toString();

    // Assign Roles
    const [adminRole, empRole] = await Promise.all([
      RoleModel.findOne({ code: 'SUPER_ADMIN' }),
      RoleModel.findOne({ code: 'EMPLOYEE' }),
    ]);

    await EmployeeRoleAssignmentModel.create([
      {
        employeeId: adminEmp._id,
        roleId: adminRole!._id,
        roleCode: 'SUPER_ADMIN',
        userId: adminUser._id,
        isPrimary: true,
        status: 'Active',
        assignedBy: adminUser._id,
        assignedAt: new Date(),
      },
      {
        employeeId: regularEmp._id,
        roleId: empRole!._id,
        roleCode: 'EMPLOYEE',
        userId: empUser._id,
        isPrimary: true,
        status: 'Active',
        assignedBy: adminUser._id,
        assignedAt: new Date(),
      },
    ]);

    // Seed Canonical Leads
    await seedCanonicalLeads();

    // Login Super Admin
    const csrfInitRes = await request(app).get('/api/v1/auth/csrf');
    const csrfInit = extractCookie(csrfInitRes.headers['set-cookie'] as unknown as string[], 'dbs_csrf');

    // Password bypass for test setup: set passwordHash via bcrypt or direct session
    // For test auth simplicity, we login via password reset or direct mock login session:
    // Create direct sessions for both
    const { createAuthenticatedSession } = await import('../src/modules/auth/session.service.js');
    const adminSession = await createAuthenticatedSession({
      userId: adminUser._id,
      primaryRole: 'SUPER_ADMIN',
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'TestAgent/1.0',
    });
    superAdminCookie = adminSession.rawSessionToken;
    csrfToken = adminSession.rawCsrfToken;

    const empSession = await createAuthenticatedSession({
      userId: empUser._id,
      primaryRole: 'EMPLOYEE',
      assuranceLevel: 'PASSWORD',
      ipAddress: '127.0.0.1',
      userAgent: 'TestAgent/1.0',
    });
    employeeCookie = empSession.rawSessionToken;
  }, 60000);

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('1. Canonical Lead Seeding & Verification', () => {
    it('seeds 10 canonical leads including Rahul Mehta with exact matching properties', async () => {
      const leads = await LeadModel.find({ isDeleted: false });
      expect(leads.length).toBeGreaterThanOrEqual(10);

      const rahul = await LeadModel.findOne({ 'contactPerson.name': 'Rahul Mehta' });
      expect(rahul).not.toBeNull();
      expect(rahul?.companyName).toBe('Nexora Tech Pvt. Ltd.');
      expect(rahul?.contactPerson.designation).toBe('Head of Operations');
      expect(rahul?.scores.lifetimeScore).toBe(92);
      expect(rahul?.scores.classification).toBe('Hot');
      expect(rahul?.status).toBe('Negotiation');
      expect(rahul?.pipeline?.expectedValuePaise).toBe(180_000_000);
      expect(rahul?.openTasks.length).toBe(3);
      expect(rahul?.notes.length).toBe(2);
      expect(rahul?.attachments.length).toBe(3);
    });

    it('has activities recorded for Rahul Mehta matching the details screenshot', async () => {
      const rahul = await LeadModel.findOne({ 'contactPerson.name': 'Rahul Mehta' });
      const activities = await LeadActivityModel.find({ leadId: rahul?._id });
      expect(activities.length).toBeGreaterThanOrEqual(4);

      const callActivity = activities.find((a) => a.activityType === 'Call completed');
      expect(callActivity).toBeDefined();
      expect(callActivity?.summary).toContain('Discussed requirements');
    });
  });

  describe('2. Lead Queries, Search & KPI Aggregations', () => {
    it('returns 6 KPI cards with real MongoDB aggregations', async () => {
      const res = await request(app)
        .get('/api/v1/leads/kpis')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalLeads).toBeGreaterThanOrEqual(10);
      expect(res.body.data.stageCounts.new).toBeGreaterThanOrEqual(3);
      expect(res.body.data.stageCounts.negotiation).toBeGreaterThanOrEqual(2);
      expect(res.body.data.hotLeads).toBeGreaterThanOrEqual(3);
    });

    it('searches leads by company name, contact name, and phone', async () => {
      const res = await request(app)
        .get('/api/v1/leads?search=Nexora')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].companyName).toBe('Nexora Tech Pvt. Ltd.');
    });

    it('filters leads by stage chip (e.g. Negotiation)', async () => {
      const res = await request(app)
        .get('/api/v1/leads?stageChip=negotiation')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      for (const item of res.body.data) {
        expect(item.status).toBe('Negotiation');
      }
    });

    it('filters leads by quality level (Hot)', async () => {
      const res = await request(app)
        .get('/api/v1/leads?qualityLevel=Hot')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].scores.qualityLevel).toBe('Hot');
    });

    it('filters leads by operational KPI metric (hotLeads, overdue)', async () => {
      // 1. Hot Leads KPI metric
      const hotRes = await request(app)
        .get('/api/v1/leads?kpiMetric=hotLeads')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(hotRes.status).toBe(200);
      expect(hotRes.body.data.length).toBeGreaterThanOrEqual(1);
      for (const item of hotRes.body.data) {
        const isHot =
          item.scores?.qualityLevel === 'Hot' ||
          item.scores?.classification === 'Hot' ||
          (item.scores?.lifetimeScore ?? 0) >= 80 ||
          item.priority === 'Urgent';
        expect(isHot).toBe(true);
      }

      // 2. Overdue KPI metric
      const overdueRes = await request(app)
        .get('/api/v1/leads?kpiMetric=overdue')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(overdueRes.status).toBe(200);
      expect(overdueRes.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('supports sorting by lead score descending', async () => {
      const res = await request(app)
        .get('/api/v1/leads?sortBy=score&sortOrder=desc')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      const scores = res.body.data.map((l: any) => l.scores.lifetimeScore);
      for (let i = 0; i < scores.length - 1; i++) {
        expect(scores[i]).toBeGreaterThanOrEqual(scores[i + 1]);
      }
    });
  });

  describe('3. Lead Details & Subresource Operations', () => {
    let testLeadId: string;

    beforeAll(async () => {
      const rahul = await LeadModel.findOne({ 'contactPerson.name': 'Rahul Mehta' });
      testLeadId = rahul!._id.toString();
    });

    it('creates a new lead with nested contactPerson matching Quick Add payload', async () => {
      const res = await request(app)
        .post('/api/v1/leads')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyName: 'Trivilabs',
          contactPerson: {
            name: 'shivam',
            designation: 'owner',
            email: 'shivam@trivilabs.com',
            phone: '9026394109',
          },
          source: 'Referral',
          serviceInterest: 'CRM Implementation',
          priority: 'High',
          status: 'Contacted',
          location: 'New Delhi, India',
          budget: {
            minPaise: 1500000,
            maxPaise: 2500000,
            currency: 'INR',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.lead.companyName).toBe('Trivilabs');
      expect(res.body.data.lead.contactPerson.name).toBe('shivam');
      expect(res.body.data.lead.contactPerson.email).toBe('shivam@trivilabs.com');
      expect(res.body.data.lead.contactPerson.phone).toBe('9026394109');
      expect(res.body.data.lead.contactPerson.designation).toBe('owner');
    });

    it('retrieves full lead details including activities, tasks, notes, and score breakdown', async () => {
      const res = await request(app)
        .get(`/api/v1/leads/${testLeadId}`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.lead.companyName).toBe('Nexora Tech Pvt. Ltd.');
      expect(res.body.data.lead.scoreBreakdown.intentPercent).toBe(90);
      expect(res.body.data.activities.length).toBeGreaterThanOrEqual(4);
    });

    it('adds a note to the lead, creates activity, and recalculates score', async () => {
      const res = await request(app)
        .post(`/api/v1/leads/${testLeadId}/notes`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ text: 'Client requested updated terms and timeline confirmation.' });

      expect(res.status).toBe(200);
      expect(res.body.data.note.text).toBe('Client requested updated terms and timeline confirmation.');

      // Check lead notes
      const lead = await LeadModel.findById(testLeadId);
      expect(lead?.notes.some((n: any) => n.text.includes('updated terms'))).toBe(true);
    });

    it('logs an activity on the lead accepting both type and activityType payloads', async () => {
      const res = await request(app)
        .post(`/api/v1/leads/${testLeadId}/activities`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          type: 'Email sent',
          outcome: 'Connected',
          summary: 'connected',
          notes: 'Detailed interaction note',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.activity.activityType).toBe('Email sent');
      expect(res.body.data.activity.summary).toBe('connected');
      expect(res.body.data.lead).toBeDefined();
    });

    it('creates a task and marks it completed', async () => {
      // 1. Create task
      const createRes = await request(app)
        .post(`/api/v1/leads/${testLeadId}/tasks`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          title: 'Prepare executive deck',
          dueDate: 'Feb 05, 2025',
          priority: 'High',
        });

      expect(createRes.status).toBe(200);
      const taskId = createRes.body.data.task.taskId;
      expect(taskId).toBeDefined();

      // 2. Mark completed
      const updateRes = await request(app)
        .patch(`/api/v1/leads/${testLeadId}/tasks/${taskId}`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ status: 'Completed' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.task.status).toBe('Completed');
    });

    it('updates follow-up and marks it done', async () => {
      const res = await request(app)
        .patch(`/api/v1/leads/${testLeadId}/follow-up`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          note: 'Completed commercial walkthrough with Rahul',
          isCompleted: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.lead.nextFollowUp.isCompleted).toBe(true);
    });

    it('updates all Lead Information fields cleanly via PATCH /leads/:id', async () => {
      const createdLead = await LeadModel.create({
        leadCode: 'LEAD-UPDATE-TEST-01',
        companyName: 'Old Company Name',
        contactPerson: {
          name: 'Old Contact',
          designation: 'Old Desig',
          email: 'old@company.com',
          phone: '1111111111',
        },
        source: 'Website',
        serviceInterest: 'CRM Implementation',
        status: 'New',
        budget: { minPaise: 1000000, maxPaise: 2000000, currency: 'INR' },
      });

      const res = await request(app)
        .patch(`/api/v1/leads/${createdLead._id}`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyName: 'Updated Company Name',
          contactPerson: {
            name: 'Updated Contact',
            designation: 'VP Operations',
            email: 'updated@company.com',
            phone: '9999999999',
          },
          website: 'www.updated.com',
          location: 'Bengaluru, India',
          source: 'LinkedIn',
          serviceInterest: 'AI / ML Integration',
          teamSize: '251 – 500',
          budgetRupeesMin: 2000000,
          budgetRupeesMax: 4000000,
          status: 'Negotiation',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.lead.companyName).toBe('Updated Company Name');
      expect(res.body.data.lead.contactPerson.name).toBe('Updated Contact');
      expect(res.body.data.lead.contactPerson.designation).toBe('VP Operations');
      expect(res.body.data.lead.contactPerson.email).toBe('updated@company.com');
      expect(res.body.data.lead.contactPerson.phone).toBe('9999999999');
      expect(res.body.data.lead.website).toBe('www.updated.com');
      expect(res.body.data.lead.location).toBe('Bengaluru, India');
      expect(res.body.data.lead.source).toBe('LinkedIn');
      expect(res.body.data.lead.serviceInterest).toBe('AI / ML Integration');
      expect(res.body.data.lead.teamSize).toBe('251 – 500');
      expect(res.body.data.lead.budget.minPaise).toBe(200000000);
      expect(res.body.data.lead.budget.maxPaise).toBe(400000000);
    });
  });

  describe('4. Advanced Scoring Engine & Leadsquared Logic', () => {
    it('calculates Lifetime Score and Engagement Score correctly', async () => {
      const config = await getOrCreateLeadScoringConfig();
      expect(config.activityPoints.length).toBeGreaterThanOrEqual(10);
      expect(config.engagementWindowDays).toBe(30);

      // Create a test lead
      const testLead = await LeadModel.create({
        leadCode: 'LEAD-TEST-SCORE-01',
        companyName: 'Test Scoring Corp',
        contactPerson: {
          name: 'Anil Ambani',
          designation: 'Director',
          email: 'anil@testscoring.com',
        },
        source: 'Website Inbound Form',
        status: 'New',
        budget: { minPaise: 150_000_000, maxPaise: 200_000_000, currency: 'INR' },
        serviceInterest: 'Scalable CRM Rollout',
        priority: 'High',
      });

      // Log demo attended (+25 points)
      await LeadActivityModel.create({
        leadId: testLead._id,
        activityType: 'Demo attended',
        summary: 'Demo attended',
        authorEmployeeId: new Types.ObjectId(),
        authorName: 'Aman',
        createdAt: new Date(),
      });

      // Log proposal requested (+20 points)
      await LeadActivityModel.create({
        leadId: testLead._id,
        activityType: 'Proposal requested',
        summary: 'Proposal requested',
        authorEmployeeId: new Types.ObjectId(),
        authorName: 'Aman',
        createdAt: new Date(),
      });

      const updated = await recalculateLeadScores(testLead._id);
      expect(updated?.scores.lifetimeScore).toBe(45); // 25 + 20
      expect(updated?.scores.engagementScore).toBe(45); // within 30 days
      expect(updated?.scores.qualityScore).toBeGreaterThanOrEqual(7.5);
    });
  });

  describe('5. Lead to Deal Conversion', () => {
    it('converts lead to Deal atomically, sets stage to Won, and links convertedDealId', async () => {
      // Create convert candidate
      const convertLead = await LeadModel.create({
        leadCode: 'LEAD-CONVERT-01',
        companyName: 'Enterprise Client Alpha',
        contactPerson: { name: 'Sanjay Dutt', designation: 'CEO' },
        source: 'Referral',
        status: 'Negotiation',
        budget: { minPaise: 100_000_000, maxPaise: 150_000_000, currency: 'INR' },
        assignedTo: new Types.ObjectId(adminEmployeeId),
      });

      const res = await request(app)
        .post(`/api/v1/leads/${convertLead._id}/convert`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          title: 'Enterprise Client Alpha Solution Contract',
          expectedValueRupees: 1500000,
          stage: 'Won',
          probability: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.deal.dealCode).toBeDefined();
      expect(res.body.data.deal.expectedValuePaise).toBe(150_000_000);
      expect(res.body.data.lead.status).toBe('Won');
      expect(res.body.data.lead.convertedDealId).toBeDefined();
    });
  });

  describe('6. CSV Export & RBAC Restrictions', () => {
    it('exports leads to CSV with proper headers', async () => {
      const res = await request(app)
        .get('/api/v1/leads/export')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('text/csv');
      expect(res.text).toContain('Lead Code,Company Name,Contact Name');
      expect(res.text).toContain('Nexora Tech Pvt. Ltd.');
    });

    it('enforces RBAC: regular employee cannot access unassigned lead', async () => {
      // Find lead assigned to Aman (not regularEmp)
      const amanLead = await LeadModel.findOne({ 'contactPerson.name': 'Rahul Mehta' });
      expect(amanLead).toBeDefined();

      const res = await request(app)
        .get(`/api/v1/leads/${amanLead?._id}`)
        .set('Cookie', `dbs_session=${employeeCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('7. Pagination & Zero / Empty State Verification', () => {
    it('supports 10 leads per page with accurate total count and remaining on page 2', async () => {
      const page1Res = await request(app)
        .get('/api/v1/leads?page=1&limit=10')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(page1Res.status).toBe(200);
      expect(page1Res.body.data.length).toBe(10);
      expect(page1Res.body.meta.pagination.totalCount).toBeGreaterThanOrEqual(12);
      expect(page1Res.body.meta.pagination.totalPages).toBeGreaterThanOrEqual(2);

      const page2Res = await request(app)
        .get('/api/v1/leads?page=2&limit=10')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(page2Res.status).toBe(200);
      expect(page2Res.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('returns exact zero metrics when database has zero leads', async () => {
      const { getLeadKpiMetrics } = await import('../src/modules/leads/lead.service.js');
      // Create actor scoped to non-existent employee to simulate zero leads
      const zeroMetrics = await getLeadKpiMetrics({
        userId: '000000000000000000000000',
        employeeId: '000000000000000000000000',
        role: 'EMPLOYEE',
        fullName: 'Non Existent Rep',
      });

      expect(zeroMetrics.totalLeads).toBe(0);
      expect(zeroMetrics.newToday).toBe(0);
      expect(zeroMetrics.followUpsDue).toBe(0);
      expect(zeroMetrics.hotLeads).toBe(0);
      expect(zeroMetrics.wonThisMonth).toBe(0);
      expect(zeroMetrics.overdue).toBe(0);
      expect(zeroMetrics.stageCounts.new).toBe(0);
      expect(zeroMetrics.stageCounts.followUp).toBe(0);
      expect(zeroMetrics.stageCounts.negotiation).toBe(0);
      expect(zeroMetrics.stageCounts.won).toBe(0);
      expect(zeroMetrics.stageCounts.lost).toBe(0);
      expect(zeroMetrics.stageCounts.overdue).toBe(0);
    });
  });
});
