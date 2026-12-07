import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import app from '../src/app.js';
import {
  createInquiryBodySchema,
  resolveInquiryBodySchema,
  inquiryReasonBodySchema,
} from '../src/modules/internal-inquiries/inquiries.validation.js';
import {
  canActorViewInquiry,
  canActorViewInternalNotes,
} from '../src/modules/internal-inquiries/inquiries.service.js';

const SAMPLE_ID = '507f1f77bcf86cd799439011';

function makeActor(empId: string, role: any) {
  return {
    user: { id: new Types.ObjectId().toHexString(), email: 'test@dreambyte.com', primaryRole: role, status: 'ACTIVE', isEmailVerified: true, mfaEnabled: true },
    employee: { id: empId, employeeCode: 'EMP-1', fullName: 'Test User', workEmail: 'test@dreambyte.com', department: 'Development', designation: 'Staff', employmentStatus: 'Active' },
    roleAssignments: [],
    effectiveGrants: { modules: {}, sensitiveGrants: [] },
    session: { sessionId: 'sess1', issuedAt: '', expiresAt: '', idleExpiresAt: '', assuranceLevel: 'MFA_VERIFIED' },
  } as any;
}

describe('Inquiries & Internal Requests — Security, Visibility & Validation Tests', () => {
  it('1. Rejects unauthenticated access to /api/v1/internal-inquiries endpoints', async () => {
    const res = await Promise.all([
      request(app).get('/api/v1/internal-inquiries'),
      request(app).post('/api/v1/internal-inquiries').send({}),
      request(app).get(`/api/v1/internal-inquiries/${SAMPLE_ID}`),
      request(app).post(`/api/v1/internal-inquiries/${SAMPLE_ID}/approve`).send({}),
      request(app).post(`/api/v1/internal-inquiries/${SAMPLE_ID}/resolve`).send({}),
    ]);
    for (const r of res) {
      expect([401, 403]).toContain(r.status);
    }
  });

  it('2. Validates inquiry creation, resolution, and rejection schemas', () => {
    expect(
      createInquiryBodySchema.safeParse({
        title: 'Laptop Access for Development Team',
        category: 'Laptop / Hardware Request',
        description: 'Need a 16GB RAM laptop for build workloads.',
        priority: 'HIGH',
        department: 'Development',
        approvalRequired: true,
        saveAsDraft: false,
      }).success
    ).toBe(true);

    expect(
      createInquiryBodySchema.safeParse({
        title: 'ab',
        category: 'Invalid Category',
        description: 'x',
      }).success
    ).toBe(false);

    expect(
      resolveInquiryBodySchema.safeParse({ resolutionSummary: 'Laptop provisioned' }).success
    ).toBe(true);
    expect(inquiryReasonBodySchema.safeParse({ reason: '' }).success).toBe(false);
  });

  it('3. Enforces Employee -> Manager/HR/Admin visibility and blocks unrelated employees', async () => {
    const empId = new Types.ObjectId();
    const mgrId = new Types.ObjectId();
    const otherEmpId = new Types.ObjectId();
    const hrId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    const doc: any = {
      _id: new Types.ObjectId(),
      requesterEmployeeId: empId,
      status: 'PENDING',
      visibilityScope: 'MANAGER_HR_ADMIN',
      managerIds: [mgrId],
      allowedParticipantIds: [],
    };

    expect(await canActorViewInquiry(doc, makeActor(empId.toHexString(), 'EMPLOYEE'))).toBe(true);
    expect(await canActorViewInquiry(doc, makeActor(mgrId.toHexString(), 'PROJECT_MANAGER'))).toBe(true);
    expect(await canActorViewInquiry(doc, makeActor(hrId.toHexString(), 'HR'))).toBe(true);
    expect(await canActorViewInquiry(doc, makeActor(adminId.toHexString(), 'SUPER_ADMIN'))).toBe(true);
    expect(await canActorViewInquiry(doc, makeActor(otherEmpId.toHexString(), 'EMPLOYEE'))).toBe(false);
  });

  it('4. Enforces Manager -> HR/Admin and HR -> Admin visibility, and hides internal notes from requester', async () => {
    const mgrId = new Types.ObjectId();
    const empId = new Types.ObjectId();
    const hrId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    const managerInquiry: any = {
      _id: new Types.ObjectId(),
      requesterEmployeeId: mgrId,
      status: 'PENDING',
      visibilityScope: 'HR_ADMIN',
      managerIds: [],
      allowedParticipantIds: [],
    };
    expect(await canActorViewInquiry(managerInquiry, makeActor(empId.toHexString(), 'EMPLOYEE'))).toBe(false);
    expect(await canActorViewInquiry(managerInquiry, makeActor(hrId.toHexString(), 'HR'))).toBe(true);
    expect(await canActorViewInquiry(managerInquiry, makeActor(adminId.toHexString(), 'SUPER_ADMIN'))).toBe(true);

    const hrInquiry: any = {
      _id: new Types.ObjectId(),
      requesterEmployeeId: hrId,
      status: 'PENDING',
      visibilityScope: 'ADMIN_ONLY',
      managerIds: [],
      allowedParticipantIds: [],
    };
    expect(await canActorViewInquiry(hrInquiry, makeActor(mgrId.toHexString(), 'SALES_MANAGER'))).toBe(false);
    expect(await canActorViewInquiry(hrInquiry, makeActor(adminId.toHexString(), 'SUPER_ADMIN'))).toBe(true);

    // Internal notes hidden from employee requester
    const empInquiry: any = {
      requesterEmployeeId: empId,
      managerIds: [mgrId],
    };
    expect(canActorViewInternalNotes(empInquiry, makeActor(empId.toHexString(), 'EMPLOYEE'))).toBe(false);
    expect(canActorViewInternalNotes(empInquiry, makeActor(mgrId.toHexString(), 'PROJECT_MANAGER'))).toBe(true);
  });
});
