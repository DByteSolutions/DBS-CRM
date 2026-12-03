import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {
  deactivateEmployeeBodySchema,
  resetEmployeePasswordBodySchema,
  updateEmployeeAdminProfileBodySchema,
  updateEmployeePermissionsBodySchema,
  uploadEmployeeAvatarBodySchema,
} from '../src/modules/employees/employees.validation.js';

const SAMPLE_OBJECT_ID = '507f1f77bcf86cd799439011';

describe('Employee Administration 5-Page Workflow — Security & Validation Tests', () => {
  it('1. Rejects unauthenticated access to all employee admin endpoints', async () => {
    const endpoints = [
      request(app).get(`/api/v1/employees/${SAMPLE_OBJECT_ID}/admin-profile`),
      request(app).patch(`/api/v1/employees/${SAMPLE_OBJECT_ID}/admin-profile`).send({}),
      request(app).post(`/api/v1/employees/${SAMPLE_OBJECT_ID}/avatar`).send({}),
      request(app).get(`/api/v1/employees/${SAMPLE_OBJECT_ID}/permissions`),
      request(app).patch(`/api/v1/employees/${SAMPLE_OBJECT_ID}/permissions`).send({}),
      request(app).post(`/api/v1/employees/${SAMPLE_OBJECT_ID}/password-reset`).send({}),
      request(app).post(`/api/v1/employees/${SAMPLE_OBJECT_ID}/deactivate`).send({}),
      request(app).post(`/api/v1/employees/${SAMPLE_OBJECT_ID}/reactivate`).send({}),
    ];
    const results = await Promise.all(endpoints);
    for (const res of results) {
      expect([401, 403]).toContain(res.status);
    }
  });

  it('2. Validates employee admin profile update schema and rejects unknown fields', () => {
    const valid = updateEmployeeAdminProfileBodySchema.safeParse({
      fullName: 'Priya Sharma',
      workEmail: 'Priya.Sharma@DreamByte.com',
      workPhone: '+91 98765 43210',
      workArrangement: 'Hybrid',
      employmentType: 'Full-time Permanent',
      address: {
        line1: 'A-402, Green Valley Apartments',
        city: 'Noida',
        state: 'Uttar Pradesh',
        pinCode: '201301',
        country: 'India',
      },
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.workEmail).toBe('priya.sharma@dreambyte.com');
    }

    const withConfidential = updateEmployeeAdminProfileBodySchema.safeParse({
      fullName: 'Priya Sharma',
      passwordHash: 'injected',
    });
    expect(withConfidential.success).toBe(false);
  });

  it('3. Validates avatar upload schema', () => {
    const valid = uploadEmployeeAvatarBodySchema.safeParse({
      fileName: 'avatar.png',
      mimeType: 'image/png',
      fileBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    });
    expect(valid.success).toBe(true);

    const empty = uploadEmployeeAvatarBodySchema.safeParse({
      fileName: 'avatar.png',
      mimeType: 'image/png',
      fileBase64: '',
    });
    expect(empty.success).toBe(false);
  });

  it('4. Validates employee permissions update schema', () => {
    const valid = updateEmployeePermissionsBodySchema.safeParse({
      primaryRoleCode: 'MANAGER',
      customModuleOverrides: {
        projects: { actions: ['view', 'create', 'edit'], scope: 'team' },
      },
      reason: 'Promoted to project lead',
    });
    expect(valid.success).toBe(true);

    const badScope = updateEmployeePermissionsBodySchema.safeParse({
      primaryRoleCode: 'MANAGER',
      customModuleOverrides: {
        projects: { actions: ['view'], scope: 'global' },
      },
    });
    expect(badScope.success).toBe(false);
  });

  it('5. Validates password reset and deactivation schemas', () => {
    const validReset = resetEmployeePasswordBodySchema.safeParse({
      mode: 'temporary_password',
      temporaryPassword: 'StrongPassword!2026',
      forceChangeOnNextLogin: true,
      revokeActiveSessions: true,
      notifyEmployee: true,
    });
    expect(validReset.success).toBe(true);

    const shortPw = resetEmployeePasswordBodySchema.safeParse({
      mode: 'temporary_password',
      temporaryPassword: 'short',
    });
    expect(shortPw.success).toBe(false);

    const validDeactivate = deactivateEmployeeBodySchema.safeParse({
      reason: 'Resignation / Voluntary Exit',
      effectiveDate: '2026-12-31',
      notes: 'Completed handover',
      employmentStatus: 'Inactive',
    });
    expect(validDeactivate.success).toBe(true);

    const missingReason = deactivateEmployeeBodySchema.safeParse({
      reason: '',
    });
    expect(missingReason.success).toBe(false);
  });
});
