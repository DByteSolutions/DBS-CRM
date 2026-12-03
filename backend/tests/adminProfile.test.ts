import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import {
  changeAdminPasswordBodySchema,
  updateAdminPreferencesBodySchema,
  updateAdminProfileBodySchema,
  updatePortalSettingsBodySchema,
  updateSecurityPreferencesBodySchema,
  uploadImageAssetBodySchema,
  verifyAdminMfaBodySchema,
} from '../src/modules/admin-profile/adminProfile.validation.js';

describe('Admin Profile & Portal Settings — Security & Validation Tests', () => {
  it('1. Rejects unauthenticated access to all Admin Profile & Portal Settings endpoints', async () => {
    const responses = await Promise.all([
      request(app).get('/api/v1/admin/profile'),
      request(app).patch('/api/v1/admin/profile').send({}),
      request(app).post('/api/v1/admin/profile/avatar').send({}),
      request(app).get('/api/v1/admin/profile/security'),
      request(app).post('/api/v1/admin/profile/change-password').send({}),
      request(app).post('/api/v1/admin/profile/mfa/enroll').send({}),
      request(app).get('/api/v1/admin/profile/preferences'),
      request(app).patch('/api/v1/admin/profile/preferences').send({}),
      request(app).get('/api/v1/admin/profile/portal-settings'),
      request(app).patch('/api/v1/admin/profile/portal-settings').send({}),
      request(app).post('/api/v1/admin/profile/portal-settings/logo').send({}),
      request(app).get('/api/v1/admin/profile/login-history'),
      request(app).get('/api/v1/admin/profile/activity'),
      request(app).get('/api/v1/users/me/preferences'),
      request(app).patch('/api/v1/users/me/preferences').send({ theme: 'dark' }),
    ]);
    for (const res of responses) {
      expect([401, 403]).toContain(res.status);
    }
  });

  it('2. Validates personal profile update and blocks mass-assignment of role/email', () => {
    const valid = updateAdminProfileBodySchema.safeParse({
      fullName: 'Deepansh Tyagi',
      workPhone: '+91 98765 43210',
      gender: 'Male',
      address: { line1: 'A-42, Sector 62', city: 'Noida', state: 'Uttar Pradesh', pinCode: '201309', country: 'India' },
    });
    expect(valid.success).toBe(true);

    const massAssign = updateAdminProfileBodySchema.safeParse({
      fullName: 'Deepansh Tyagi',
      primaryRole: 'SUPER_ADMIN',
    });
    expect(massAssign.success).toBe(false);
  });

  it('3. Validates password change, MFA code, and security preferences schemas', () => {
    expect(
      changeAdminPasswordBodySchema.safeParse({
        currentPassword: 'OldPassword!123',
        newPassword: 'NewStrongPassword!2026',
        confirmPassword: 'NewStrongPassword!2026',
        revokeOtherSessions: true,
      }).success
    ).toBe(true);

    expect(verifyAdminMfaBodySchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(verifyAdminMfaBodySchema.safeParse({ code: 'abc' }).success).toBe(false);

    expect(
      updateSecurityPreferencesBodySchema.safeParse({
        notifyNewLogins: true,
        recoveryEmail: 'recovery@dreambyte.com',
      }).success
    ).toBe(true);
  });

  it('4. Enforces INR and Asia/Kolkata standards in personal preferences schema', () => {
    const valid = updateAdminPreferencesBodySchema.safeParse({
      display: {
        language: 'English (India)',
        timezone: 'Asia/Kolkata',
        currencyDisplay: 'INR',
        dateFormat: 'DD MMM, YYYY',
        theme: 'light',
      },
      tableDensity: 'comfortable',
      dashboardDefault: '/dashboard',
    });
    expect(valid.success).toBe(true);

    const unsupportedCurrency = updateAdminPreferencesBodySchema.safeParse({
      display: { currencyDisplay: 'USD' },
    });
    expect(unsupportedCurrency.success).toBe(false);

    const unsupportedTz = updateAdminPreferencesBodySchema.safeParse({
      display: { timezone: 'America/New_York' },
    });
    expect(unsupportedTz.success).toBe(false);
  });

  it('5. Validates Portal Settings & branding image upload schemas', () => {
    expect(
      updatePortalSettingsBodySchema.safeParse({
        organizationName: 'Dream Byte Solutions',
        portalName: 'Dream Byte Solutions CRM',
        supportEmail: 'support@dreambyte.com',
        phone: '+91 98765 43210',
        businessAddress: 'Sector 62, Noida',
        website: 'https://www.dreambytesolutions.com',
      }).success
    ).toBe(true);

    expect(
      uploadImageAssetBodySchema.safeParse({
        fileName: 'logo.png',
        mimeType: 'image/png',
        fileBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      }).success
    ).toBe(true);
  });
});
