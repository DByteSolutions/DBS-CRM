import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { SystemSettingsModel, HolidayModel } from '../src/models/system/index.js';
import { AuditLogModel } from '../src/models/access/index.js';
import {
  createHoliday,
  deleteHoliday,
  getSystemSettings,
  updateHoliday,
  updateSettingsSection,
} from '../src/modules/settings/settings.service.js';
import {
  organizationSettingsSchema,
  preferencesUpdateSchema,
  workingScheduleSchema,
} from '../src/modules/settings/settings.validation.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

const ADMIN_ACTOR = {
  userId: '65a0000000000000000000a1',
  employeeId: 'EMP-DBS-001',
  actorName: 'Test Super Admin',
  roleCode: 'SUPER_ADMIN',
};

const DEFAULT_SETTINGS = {
  settingsKey: 'organization_default',
  version: 1,
  companyProfile: {
    displayName: 'Dream Byte Solutions',
    legalName: 'Dream Byte Solutions Pvt. Ltd.',
    email: 'hello@dreambytesolutions.com',
    phone: '+91 9876543210',
    registeredAddress: '123 Tech Park',
    officeAddress: '123 Tech Park',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    country: 'India',
  },
  branding: {
    companyName: 'Dream Byte Solutions',
    appDisplayName: 'Dream Byte CRM',
    themeAccent: '#4f46e5',
    faviconTitle: 'Dream Byte CRM',
    lightLogoMode: false,
  },
  regional: {
    currency: 'INR',
    currencySymbol: '₹',
    numberLocale: 'en-IN',
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD MMM YYYY',
  },
  workingSchedule: {
    workingDays: [1, 2, 3, 4, 5, 6],
    weeklyOffDays: [0],
    workdayStart: '09:30',
    workdayEnd: '18:30',
    breakDurationMinutes: 60,
    lateGraceMinutes: 15,
    standardShiftName: 'Standard IST Shift',
  },
  crmDefaults: {
    leadPriority: 'Medium',
    leadAssignedTeam: 'team-inbound-sdr',
    leadFollowupDays: 2,
    prospectReviewState: 'Pending Review',
    duplicateWarningEnabled: true,
    dealInitialStage: 'Discovery',
    taskPriority: 'Medium',
    taskDueReminderDays: 1,
    projectPriority: 'Medium',
    projectInitialStatus: 'Planned',
  },
  financeDefaults: {
    paymentTerms: 'Net 30',
    invoiceDueDays: 30,
    quotationValidityDays: 30,
    currency: 'INR',
    defaultGstRate: 18,
    defaultCgstRate: 9,
    defaultSgstRate: 9,
    defaultIgstRate: 18,
    invoiceFooterText: 'Thank you for your business.',
    quotationFooterText: 'Valid for 30 days.',
  },
  notifications: {
    enableInAppPreview: true,
    taskDueReminders: true,
    leadFollowupReminders: true,
    invoiceDueAlerts: true,
    projectDeadlineAlerts: true,
    attendanceAlerts: true,
    documentExpiryAlerts: true,
    reminderTiming: 'Morning (09:00 AM IST)',
  },
};

describe('System Settings Backend Integration (Real MongoDB rs0)', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await Promise.all([SystemSettingsModel.init(), HolidayModel.init(), AuditLogModel.init()]);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await SystemSettingsModel.deleteMany({});
    await HolidayModel.deleteMany({});
    await AuditLogModel.deleteMany({ entityType: { $in: ['SystemSettings', 'Holiday'] } });
    await SystemSettingsModel.create(DEFAULT_SETTINGS);
  });

  it('1. loads canonical organization_default singleton with INR, Asia/Kolkata, and Mon-Sat defaults', async () => {
    const { settings, holidays } = await getSystemSettings();
    expect(settings.settingsKey).toBe('organization_default');
    expect(settings.version).toBe(1);
    expect(settings.regional.currency).toBe('INR');
    expect(settings.regional.timezone).toBe('Asia/Kolkata');
    expect(settings.workingSchedule.workingDays).toEqual([1, 2, 3, 4, 5, 6]);
    expect(settings.workingSchedule.weeklyOffDays).toEqual([0]);
    expect(holidays).toEqual([]);
  });

  it('2. rejects duplicate singleton creation (unique index on settingsKey+version)', async () => {
    await expect(
      SystemSettingsModel.create({ ...DEFAULT_SETTINGS })
    ).rejects.toThrow();
  });

  it('3. updates organization settings, increments version, preserves unrelated sections, and logs audit', async () => {
    const updated = await updateSettingsSection(
      'companyProfile',
      { displayName: 'Dream Byte CRM Corp', city: 'Pune' },
      ADMIN_ACTOR,
      'req-org-1',
      { expectedVersion: 1, reason: 'Office relocation' }
    );

    expect(updated.version).toBe(2);
    expect(updated.companyProfile.displayName).toBe('Dream Byte CRM Corp');
    expect(updated.companyProfile.city).toBe('Pune');
    // Unrelated sections preserved:
    expect(updated.regional.currency).toBe('INR');
    expect(updated.workingSchedule.workingDays).toEqual([1, 2, 3, 4, 5, 6]);

    const audit = await AuditLogModel.findOne({ requestId: 'req-org-1' }).lean();
    expect(audit).toBeTruthy();
    expect(audit?.action).toBe('SYSTEM_SETTINGS_UPDATED');
  });

  it('4. prevents concurrent lost updates with 409 VERSION_CONFLICT', async () => {
    // First update succeeds, bumps version to 2
    await updateSettingsSection('companyProfile', { city: 'Mumbai' }, ADMIN_ACTOR, 'req-conc-1', {
      expectedVersion: 1,
    });
    // Second update with stale expectedVersion=1 must fail
    await expect(
      updateSettingsSection('companyProfile', { city: 'Delhi' }, ADMIN_ACTOR, 'req-conc-2', {
        expectedVersion: 1,
      })
    ).rejects.toThrow(/modified by another administrator/i);
  });

  it('5. rejects invalid email, unknown fields, unsupported currency, and invalid work hours', () => {
    expect(() => organizationSettingsSchema.parse({ email: 'not-an-email' })).toThrow();
    expect(() => organizationSettingsSchema.parse({ unknownSecretField: 'hack' })).toThrow();
    expect(() => preferencesUpdateSchema.parse({ regional: { currency: 'USD' } })).toThrow();
    expect(() =>
      workingScheduleSchema.parse({ workdayStart: '18:30', workdayEnd: '09:30' })
    ).toThrow();
  });

  it('6. updates working schedule and auto-derives weeklyOffDays', async () => {
    const updated = await updateSettingsSection(
      'workingSchedule',
      { workingDays: [1, 2, 3, 4, 5], workdayStart: '10:00', workdayEnd: '19:00' },
      ADMIN_ACTOR,
      'req-sched-1',
      { expectedVersion: 1 }
    );
    expect(updated.workingSchedule.workingDays).toEqual([1, 2, 3, 4, 5]);
    expect(updated.workingSchedule.weeklyOffDays).toEqual([0, 6]);
  });

  it('7. rejects unbalanced GST tax rates', () => {
    expect(() =>
      preferencesUpdateSchema.parse({
        financeDefaults: {
          defaultGstRate: 18,
          defaultCgstRate: 10,
          defaultSgstRate: 9,
          defaultIgstRate: 18,
        },
      })
    ).toThrow(/CGST \+ SGST/i);
  });

  it('8. creates holiday with correct year derivation, then rejects duplicate date', async () => {
    const created = await createHoliday(
      { date: '2026-01-26', name: 'Republic Day', isMandatory: true },
      ADMIN_ACTOR,
      'req-hol-1'
    );
    expect(created.date).toBe('2026-01-26');
    expect(created.year).toBe(2026);
    expect(created.isMandatory).toBe(true);

    await expect(
      createHoliday({ date: '2026-01-26', name: 'Duplicate Republic Day' }, ADMIN_ACTOR, 'req-hol-2')
    ).rejects.toThrow(/already scheduled/i);
  });

  it('9. updates holiday name and soft-deletes it; getSystemSettings returns no active holidays', async () => {
    const created = await createHoliday(
      { date: '2026-08-15', name: 'Independence Day' },
      ADMIN_ACTOR,
      'req-hol-5'
    );

    const updated = await updateHoliday(
      created.id,
      { name: 'Independence Day (National Holiday)' },
      ADMIN_ACTOR,
      'req-hol-6'
    );
    expect(updated.name).toBe('Independence Day (National Holiday)');

    await deleteHoliday(created.id, ADMIN_ACTOR, 'req-hol-7');

    const { holidays } = await getSystemSettings();
    expect(holidays).toHaveLength(0);

    // Verify soft-delete: record still present in DB but marked isDeleted
    const raw = await HolidayModel.findOne({ date: '2026-08-15' }).lean();
    expect(raw?.isDeleted).toBe(true);
  });
});
