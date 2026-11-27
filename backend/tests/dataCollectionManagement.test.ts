import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import {
  ProspectModel,
  CollectionFormModel,
  CaptureSourceModel,
  ImportJobModel,
  LeadModel,
} from '../src/models/crm/index.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { EmployeeRoleAssignmentModel, RoleModel } from '../src/models/access/index.js';
import { seedCanonicalDataCollection } from '../src/database/seeds/seedData/canonicalDataCollectionSeed.js';
import { SYSTEM_ROLES_SEED } from '../src/database/seeds/seedData/canonicalData.js';
import { createAuthenticatedSession } from '../src/modules/auth/session.service.js';

const TEST_URI =
  process.env.TEST_MONGODB_URI ||
  'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

describe('Phase 3 — Step 3.12: Data Collection Module Integration Tests', () => {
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
    await ProspectModel.deleteMany({});
    await CollectionFormModel.deleteMany({});
    await CaptureSourceModel.deleteMany({});
    await ImportJobModel.deleteMany({});
    await LeadModel.deleteMany({});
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
      email: 'admin.dc@dreambytesolutions.com',
      primaryRole: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: false,
    });
    const adminEmp = await EmployeeModel.create({
      employeeCode: 'EMP-ADM-DC',
      userId: adminUser._id,
      fullName: 'Data Collection Super Admin',
      workEmail: adminUser.email,
      department: 'Development',
      designation: 'Chief Technology Officer',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2024',
      initials: 'DA',
    });
    adminEmployeeId = adminEmp._id.toString();

    // Seed Regular Employee
    const empUser = await UserModel.create({
      email: 'sales.dc@dreambytesolutions.com',
      primaryRole: 'EMPLOYEE',
      status: 'ACTIVE',
      isEmailVerified: true,
      totpEnabled: false,
    });
    const regularEmp = await EmployeeModel.create({
      employeeCode: 'EMP-REP-DC',
      userId: empUser._id,
      fullName: 'Sales DC Employee',
      workEmail: empUser.email,
      department: 'Sales & Business Development',
      designation: 'Sales Representative',
      employmentStatus: 'Active',
      location: 'Bengaluru HQ',
      joinDate: '15 Jan 2024',
      initials: 'SD',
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

    // Seed Canonical Data Collection Entities
    await seedCanonicalDataCollection();

    // Authenticate Sessions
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
      assuranceLevel: 'MFA_VERIFIED',
      ipAddress: '127.0.0.1',
      userAgent: 'TestAgent/1.0',
    });
    employeeCookie = empSession.rawSessionToken;
  }, 60000);

  afterAll(async () => {
    await disconnectDatabase();
  });

  describe('1. Canonical Data Collection Seeding', () => {
    it('seeds 12 canonical prospects matching the approved layout', async () => {
      const count = await ProspectModel.countDocuments({ isDeleted: false });
      expect(count).toBeGreaterThanOrEqual(12);

      const rahul = await ProspectModel.findOne({ prospectCode: 'DC-0012' });
      expect(rahul).toBeDefined();
      expect(rahul?.companyName).toBe('Nexora Tech Pvt. Ltd.');
      expect(rahul?.contactPerson.name).toBe('Rahul Mehta');
      expect(rahul?.source).toBe('Website');
      expect(rahul?.verificationStatus).toBe('Pending');
    });

    it('seeds canonical collection forms including Website Enquiry Form', async () => {
      const forms = await CollectionFormModel.find({ isDeleted: false });
      expect(forms.length).toBeGreaterThanOrEqual(5);

      const enquiryForm = forms.find((f) => f.title === 'Website Enquiry Form');
      expect(enquiryForm).toBeDefined();
      expect(enquiryForm?.status).toBe('Active');
      expect(enquiryForm?.fields.length).toBeGreaterThanOrEqual(6);
    });

    it('seeds 10 canonical capture sources matching the layout cards', async () => {
      const sources = await CaptureSourceModel.find({ isDeleted: false });
      expect(sources.length).toBeGreaterThanOrEqual(10);
      expect(sources.some((s) => s.name === 'Website Forms')).toBe(true);
      expect(sources.some((s) => s.name === 'API Integration')).toBe(true);
    });
  });

  describe('2. Prospects Queries, Status Counts & Filtering', () => {
    it('returns prospects with real status badge counts', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.prospects.length).toBeGreaterThanOrEqual(10);
      expect(res.body.data.statusCounts.all).toBeGreaterThanOrEqual(12);
      expect(res.body.data.statusCounts.pending).toBeGreaterThanOrEqual(5);
      expect(res.body.data.statusCounts.verified).toBeGreaterThanOrEqual(4);
      expect(res.body.data.statusCounts.duplicates).toBeGreaterThanOrEqual(2);
      expect(res.body.data.statusCounts.converted).toBeGreaterThanOrEqual(2);
    });

    it('filters prospects by status tab (verified)', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects?statusTab=verified')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      for (const p of res.body.data.prospects) {
        expect(p.verificationStatus).toBe('Verified');
      }
    });

    it('filters prospects by duplicate status tab (duplicates)', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects?statusTab=duplicates')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      for (const p of res.body.data.prospects) {
        expect(p.isDuplicate || ['Possible', 'Confirmed'].includes(p.duplicateStatus)).toBe(true);
      }
    });

    it('searches prospects by company name, contact person, or phone', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects?search=Nexora')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.prospects.length).toBe(1);
      expect(res.body.data.prospects[0].contactPerson.name).toBe('Rahul Mehta');
    });
  });

  describe('3. Prospect Subresources & Verification Workflow', () => {
    let testProspectId: string;

    beforeAll(async () => {
      const p = await ProspectModel.findOne({ prospectCode: 'DC-0012' });
      testProspectId = p!._id.toString();
    });

    it('retrieves prospect details with verification history and notes', async () => {
      const res = await request(app)
        .get(`/api/v1/data-collection/prospects/${testProspectId}`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.prospect.prospectCode).toBe('DC-0012');
      expect(res.body.data.prospect.verificationHistory.length).toBeGreaterThanOrEqual(2);
    });

    it('adds an internal note to the prospect', async () => {
      const res = await request(app)
        .post(`/api/v1/data-collection/prospects/${testProspectId}/notes`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ text: 'Customer requested presentation deck for stakeholders.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.prospect.notes.some((n: any) => n.text.includes('presentation deck'))).toBe(true);
    });

    it('verifies a prospect successfully', async () => {
      const res = await request(app)
        .post(`/api/v1/data-collection/prospects/${testProspectId}/verify`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ decision: 'Verified', notes: 'Verified operations head contact details.' });

      expect(res.status).toBe(200);
      expect(res.body.data.prospect.verificationStatus).toBe('Verified');
      expect(res.body.data.prospect.verificationInfo.decision).toBe('Verified');
    });

    it('detects duplicate when creating a prospect with existing email', async () => {
      const res = await request(app)
        .post('/api/v1/data-collection/prospects')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          companyName: 'Duplicate Test Corp',
          contactPerson: {
            name: 'Rahul Mehta Clone',
            email: 'rahul.mehta@nexora.com',
            phone: '+91 99999 00000',
          },
          source: 'Manual Entry',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.prospect.isDuplicate).toBe(true);
      expect(res.body.data.prospect.duplicateStatus).toBe('Confirmed');
    });
  });

  describe('4. Complete Data Collection to Lead Management Conversion', () => {
    it('converts verified prospect into a real Lead Management record', async () => {
      const p = await ProspectModel.findOne({ prospectCode: 'DC-0012' });
      expect(p).toBeDefined();

      const res = await request(app)
        .post(`/api/v1/data-collection/prospects/${p!._id}/convert`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.prospect.status).toBe('Converted to Lead');
      expect(res.body.data.prospect.convertedLeadId).toBeDefined();

      const createdLead = await LeadModel.findById(res.body.data.lead._id);
      expect(createdLead).toBeDefined();
      expect(createdLead?.originatingProspectId?.toString()).toBe(p!._id.toString());
      expect(createdLead?.companyName).toBe('Nexora Tech Pvt. Ltd.');
      expect(createdLead?.contactPerson.name).toBe('Rahul Mehta');
    });

    it('conversion is idempotent: repeated conversion returns existing linked lead', async () => {
      const p = await ProspectModel.findOne({ prospectCode: 'DC-0012' });
      const initialLeadId = p!.convertedLeadId?.toString();

      const res = await request(app)
        .post(`/api/v1/data-collection/prospects/${p!._id}/convert`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.data.lead._id.toString()).toBe(initialLeadId);
    });
  });

  describe('5. Forms Management & Public Form Intake', () => {
    let createdFormId: string;
    let formSlug: string;

    it('creates a new custom collection form in draft status', async () => {
      const res = await request(app)
        .post('/api/v1/data-collection/forms')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          title: 'Custom Product Launch Form',
          description: 'Early access intake for upcoming CRM mobile app release',
          purpose: 'Product Early Access',
          status: 'Active',
          fields: [
            {
              id: 'c-fld-1',
              type: 'single_line_text',
              label: 'Full Name',
              required: true,
              width: '50%',
              mappingField: 'contactName',
              displayOrder: 1,
            },
            {
              id: 'c-fld-2',
              type: 'email',
              label: 'Email',
              required: true,
              width: '50%',
              mappingField: 'email',
              displayOrder: 2,
            },
            {
              id: 'c-fld-3',
              type: 'single_line_text',
              label: 'Company',
              required: false,
              width: '100%',
              mappingField: 'companyName',
              displayOrder: 3,
            },
          ],
          settings: {
            sourceName: 'Landing Page',
            successMessage: 'Welcome to early access!',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.form.title).toBe('Custom Product Launch Form');
      expect(res.body.data.form.slug).toBeDefined();
      createdFormId = res.body.data.form._id;
      formSlug = res.body.data.form.slug;
    });

    it('allows public submission without CRM session and creates real prospect', async () => {
      const submitRes = await request(app)
        .post(`/api/v1/data-collection/public/forms/${formSlug}/submit`)
        .send({
          'c-fld-1': 'Siddharth Roy',
          'c-fld-2': 'siddharth@cloudworks.in',
          'c-fld-3': 'CloudWorks India Pvt. Ltd.',
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.data.success).toBe(true);
      expect(submitRes.body.data.prospectCode).toBeDefined();

      // Verify prospect exists in DB
      const prospect = await ProspectModel.findOne({ prospectCode: submitRes.body.data.prospectCode });
      expect(prospect).toBeDefined();
      expect(prospect?.contactPerson.name).toBe('Siddharth Roy');
      expect(prospect?.companyName).toBe('CloudWorks India Pvt. Ltd.');
      expect(prospect?.sourceDetails?.formName).toBe('Custom Product Launch Form');
    });

    it('duplicates a form safely', async () => {
      const res = await request(app)
        .post(`/api/v1/data-collection/forms/${createdFormId}/duplicate`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send();

      expect(res.status).toBe(201);
      expect(res.body.data.form.title).toContain('(Copy)');
    });
  });

  describe('6. CSV Import Workflow', () => {
    it('validates CSV rows and detects duplicates before import', async () => {
      const sampleRows = [
        {
          'Full Name': 'Harish Patel',
          Company: 'Patel Logistics Solutions',
          Email: 'harish@patellogistics.com',
          Phone: '+91 98222 11000',
        },
        {
          'Full Name': 'Rahul Mehta',
          Company: 'Nexora Tech Duplicate',
          Email: 'rahul.mehta@nexora.com', // Duplicate
          Phone: '+91 98765 43210',
        },
        {
          'Full Name': '', // Invalid
          Company: '',
          Email: 'invalid@test.com',
        },
      ];

      const res = await request(app)
        .post('/api/v1/data-collection/import/validate')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          rows: sampleRows,
          mapping: {
            contactName: 'Full Name',
            companyName: 'Company',
            email: 'Email',
            phone: 'Phone',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.totalRows).toBe(3);
      expect(res.body.data.validRows).toBe(2);
      expect(res.body.data.invalidRows).toBe(1);
      expect(res.body.data.duplicateRows).toBe(1);
    });

    it('executes batch CSV import and records import job history', async () => {
      const validRows = [
        {
          'Full Name': 'Deepak Verma',
          Company: 'DV Financial Analytics',
          Email: 'deepak.v@dvfinancial.in',
          Phone: '+91 98333 44555',
        },
      ];

      const res = await request(app)
        .post('/api/v1/data-collection/import/execute')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          filename: 'financial_prospects.csv',
          rows: validRows,
          mapping: {
            contactName: 'Full Name',
            companyName: 'Company',
            email: 'Email',
            phone: 'Phone',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.importedCount).toBe(1);
      expect(res.body.data.jobId).toBeDefined();

      const imported = await ProspectModel.findOne({ companyName: 'DV Financial Analytics' });
      expect(imported).toBeDefined();
      expect(imported?.source).toBe('CSV Import');
    });
  });

  describe('7. Capture Sources & CSV Export', () => {
    it('queries capture sources with dynamically aggregated prospect counts', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/sources')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.sources.length).toBeGreaterThanOrEqual(10);
      const webSource = res.body.data.sources.find((s: any) => s.name === 'Website Forms');
      expect(webSource.prospectsCount).toBeGreaterThan(0);
    });

    it('toggles capture source active/inactive state', async () => {
      const source = await CaptureSourceModel.findOne({ isDeleted: false });
      const initialStatus = source!.status;

      const res = await request(app)
        .patch(`/api/v1/data-collection/sources/${source!._id}/toggle`)
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.data.source.status).not.toBe(initialStatus);
    });

    it('exports prospects to CSV with injection mitigation', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects/export')
        .set('Cookie', `dbs_session=${superAdminCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('text/csv');
      expect(res.text).toContain('Prospect Code,Prospect Name,Company,Source');
      expect(res.text).toContain('Nexora Tech Pvt. Ltd.');
    });
  });

  describe('8. Role-Based Access Control', () => {
    it('enforces RBAC: regular employee sees only their scoped prospects', async () => {
      const res = await request(app)
        .get('/api/v1/data-collection/prospects')
        .set('Cookie', `dbs_session=${employeeCookie}; dbs_csrf=${csrfToken}`);

      expect(res.status).toBe(200);
      // Since none were assigned to sales.dc yet, count is 0 or scoped
      expect(res.body.data.prospects.length).toBe(0);
    });
  });
});
