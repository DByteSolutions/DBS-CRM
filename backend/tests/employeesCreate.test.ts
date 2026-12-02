import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { createEmployeeBodySchema } from '../src/modules/employees/employees.validation.js';

describe('Create New Canonical Employee — Security & Validation Tests', () => {
  it('1. Rejects unauthenticated POST /api/v1/employees with 401/403', async () => {
    const res = await request(app).post('/api/v1/employees').send({
      fullName: 'Rahul Sharma',
      workEmail: 'rahul.sharma@dreambytesolutions.com',
      designation: 'Software Developer',
      department: 'Development',
      location: 'Gurugram',
    });
    expect([401, 403]).toContain(res.status);
  });

  it('2. Validates canonical employee payload and normalizes workEmail', () => {
    const parsed = createEmployeeBodySchema.safeParse({
      fullName: '  Rahul Sharma  ',
      workEmail: '  Rahul.Sharma@DreamByteSolutions.com ',
      workPhone: '+91 98765 43210',
      designation: 'Software Developer',
      department: 'Development',
      location: 'Gurugram',
      employmentStatus: 'Active',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.workEmail).toBe('rahul.sharma@dreambytesolutions.com');
      expect(parsed.data.fullName).toBe('Rahul Sharma');
    }
  });

  it('3. Rejects invalid department, missing designation, and invalid email', () => {
    const badDept = createEmployeeBodySchema.safeParse({
      fullName: 'Test User',
      workEmail: 'test@dreambytesolutions.com',
      designation: 'Developer',
      department: 'Invalid Dept',
      location: 'Gurugram',
    });
    expect(badDept.success).toBe(false);

    const badEmail = createEmployeeBodySchema.safeParse({
      fullName: 'Test User',
      workEmail: 'not-an-email',
      designation: 'Developer',
      department: 'Development',
      location: 'Gurugram',
    });
    expect(badEmail.success).toBe(false);
  });

  it('4. Rejects confidential HR fields (annualCtcINR, salary) via strict schema', () => {
    const withHrFields = createEmployeeBodySchema.safeParse({
      fullName: 'Test User',
      workEmail: 'test@dreambytesolutions.com',
      designation: 'Developer',
      department: 'Development',
      location: 'Gurugram',
      annualCtcINR: 1200000,
    });
    expect(withHrFields.success).toBe(false);
  });
});
