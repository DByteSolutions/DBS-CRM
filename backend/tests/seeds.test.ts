import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ensureDevelopmentIndexes } from '../src/database/indexes/indexManifest.js';
import { runCanonicalSeed } from '../src/database/seeds/seedRunner.js';
import {
  UserModel,
  RoleModel,
  EmployeeModel,
  TeamModel,
  EmployeeRoleAssignmentModel,
  SystemSettingsModel,
  HolidayModel,
  CounterModel,
} from '../src/models/index.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_seed_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_seed_test';

describe('Phase 3 — Step 3.4: Canonical Seed Architecture & Idempotency', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await ensureDevelopmentIndexes();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RoleModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      TeamModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      SystemSettingsModel.deleteMany({}),
      HolidayModel.deleteMany({}),
      CounterModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RoleModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      TeamModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      SystemSettingsModel.deleteMany({}),
      HolidayModel.deleteMany({}),
      CounterModel.deleteMany({}),
    ]);
    await disconnectDatabase();
  });

  it('Supports dry-run without writing any records', async () => {
    const drySummary = await runCanonicalSeed({ dryRun: true });
    expect(drySummary.dryRun).toBe(true);
    expect(drySummary.roles.inserted).toBe(6);
    expect(drySummary.employees.inserted).toBe(12);
    expect(await RoleModel.countDocuments({})).toBe(0);
    expect(await EmployeeModel.countDocuments({})).toBe(0);
  });

  it('Seeds canonical 12 employees, 6 system roles, settings (Mon-Sat), holidays & counters idempotently without creating login accounts', async () => {
    const first = await runCanonicalSeed();
    expect(first.roles.inserted).toBe(6);
    expect(first.employees.inserted).toBe(12);
    expect(first.teams.inserted).toBe(8);
    expect(first.roleAssignments.inserted).toBe(12);
    expect(first.settings.inserted).toBe(1);
    expect(first.holidays.inserted).toBe(7);
    expect(first.counters.inserted).toBe(10);

    // Must NOT automatically create user login accounts or passwords
    expect(await UserModel.countDocuments({})).toBe(0);

    // Verify canonical settings (6-day Mon-Sat, INR, Asia/Kolkata)
    const settings = await SystemSettingsModel.findOne({ settingsKey: 'organization_default' });
    expect(settings?.regional.currency).toBe('INR');
    expect(settings?.regional.timezone).toBe('Asia/Kolkata');
    expect(settings?.workingSchedule.workingDays).toEqual([1, 2, 3, 4, 5, 6]);
    expect(settings?.workingSchedule.weeklyOffDays).toEqual([0]);

    // Modify one employee designation to prove second run does not overwrite edited dev data
    await EmployeeModel.updateOne(
      { legacyMockId: 'emp-john-doe' },
      { $set: { designation: 'Principal Platform Engineer (Edited)' } }
    );

    // Second run must be 100% idempotent
    const second = await runCanonicalSeed();
    expect(second.roles.inserted).toBe(0);
    expect(second.roles.existing).toBe(6);
    expect(second.employees.inserted).toBe(0);
    expect(second.employees.existing).toBe(12);
    expect(second.roleAssignments.inserted).toBe(0);
    expect(second.roleAssignments.existing).toBe(12);
    expect(second.settings.inserted).toBe(0);
    expect(second.holidays.inserted).toBe(0);
    expect(second.counters.inserted).toBe(0);

    const john = await EmployeeModel.findOne({ legacyMockId: 'emp-john-doe' });
    expect(john?.designation).toBe('Principal Platform Engineer (Edited)');
  });
});
