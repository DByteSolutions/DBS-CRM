import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { runCanonicalSeed } from '../src/database/seeds/seedRunner.js';
import { EmployeeModel, UserModel } from '../src/models/identity/index.js';
import { AuditLogModel, EmployeeRoleAssignmentModel } from '../src/models/access/index.js';
import { EmployeeConfidentialModel } from '../src/models/hr/index.js';
import { CounterModel } from '../src/models/system/index.js';
import { createOperatorEmployeeIdentity } from '../src/modules/employees/employeeCreation.service.js';
import { inspectInitialAdminEligibility } from '../src/modules/auth/bootstrap.service.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_integration_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_integration_test';

describe('Operator Real Employee Identity Creation (Real MongoDB rs0)', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    await Promise.all([
      EmployeeModel.init(),
      UserModel.init(),
      CounterModel.init(),
      AuditLogModel.init(),
      EmployeeRoleAssignmentModel.init(),
      EmployeeConfidentialModel.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      EmployeeModel.deleteMany({}),
      UserModel.deleteMany({}),
      CounterModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      AuditLogModel.deleteMany({ requestId: /^req-emp-create-/ }),
      EmployeeConfidentialModel.deleteMany({}),
    ]);
    await runCanonicalSeed({ dryRun: false });
  });

  afterAll(async () => {
    await Promise.all([
      EmployeeModel.deleteMany({}),
      UserModel.deleteMany({}),
      CounterModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      AuditLogModel.deleteMany({ requestId: /^req-emp-create-/ }),
      EmployeeConfidentialModel.deleteMany({}),
    ]);
    await disconnectDatabase();
  });

  it('creates a new real employee using CounterModel (EMP-DBS-013), preserves all 12 canonical employees, creates zero users/roles, and records audit', async () => {
    const beforeEmployees = await EmployeeModel.find({ isDeleted: false }).lean().exec();
    expect(beforeEmployees).toHaveLength(12);

    const created = await createOperatorEmployeeIdentity({
      fullName: 'Deepansh Tyagi',
      workEmail: 'deepansh@dreambytesolutions.in',
      department: 'Development',
      designation: 'Founder & Managing Director',
      location: 'Noida, India',
      joinDate: '2026-11-25',
      workPhone: '+91-9876543210',
      skills: ['Architecture', 'TypeScript', 'MongoDB'],
      operatorConfirmed: true,
      operatorLabel: 'test-operator',
      requestId: 'req-emp-create-1',
    });

    expect(created.employeeCode).toBe('EMP-DBS-013');
    expect(created.fullName).toBe('Deepansh Tyagi');
    expect(created.workEmail).toBe('deepansh@dreambytesolutions.in');
    expect(created.initials).toBe('DT');
    expect(created.employmentStatus).toBe('Active');

    // Canonical 12 employees preserved intact
    const allEmployees = await EmployeeModel.find({ isDeleted: false }).lean().exec();
    expect(allEmployees).toHaveLength(13);
    expect(allEmployees.some((e) => e.employeeCode === 'EMP-DBS-001')).toBe(true);
    expect(allEmployees.some((e) => e.employeeCode === 'EMP-DBS-012')).toBe(true);

    // Counter incremented cleanly to 13
    const counter = await CounterModel.findOne({ key: 'employee' }).lean().exec();
    expect(counter?.seq).toBe(13);

    // Zero user accounts, zero confidential HR records, zero extra role assignments
    expect(await UserModel.countDocuments({}).exec()).toBe(0);
    expect(await EmployeeConfidentialModel.countDocuments({}).exec()).toBe(0);
    expect(await EmployeeRoleAssignmentModel.countDocuments({}).exec()).toBe(12);

    // Audit event recorded
    const audit = await AuditLogModel.findOne({
      requestId: 'req-emp-create-1',
      action: 'EMPLOYEE_IDENTITY_CREATED',
    })
      .lean()
      .exec();
    expect(audit).not.toBeNull();
    expect(audit?.targetResource).toBe('employees');
    expect(audit?.targetId).toBe(created.employeeId);

    // Eligible for initial admin bootstrap
    const report = await inspectInitialAdminEligibility();
    expect(report.status).toBe('NO_ADMIN_ACCOUNT');
    expect(
      report.eligibleEmployees.some(
        (e) =>
          e.employeeCode === 'EMP-DBS-013' &&
          e.workEmail === 'deepansh@dreambytesolutions.in' &&
          e.hasSuperAdminAssignment === false
      )
    ).toBe(true);
  });

  it('rejects duplicate email, missing operator confirmation, invalid input, and production environment', async () => {
    await expect(
      createOperatorEmployeeIdentity({
        fullName: 'Deepansh Tyagi',
        workEmail: 'deepansh@dreambytesolutions.in',
        department: 'Development',
        designation: 'Founder',
        location: 'Noida, India',
        joinDate: '2026-11-25',
        operatorConfirmed: false,
      })
    ).rejects.toThrow(/Explicit operator confirmation/);

    await expect(
      createOperatorEmployeeIdentity({
        fullName: 'Deepansh Tyagi',
        workEmail: 'deepansh@dreambytesolutions.in',
        department: 'Development',
        designation: 'Founder',
        location: 'Noida, India',
        joinDate: '2026-11-25',
        operatorConfirmed: true,
        nodeEnv: 'production',
      })
    ).rejects.toThrow(/disabled in production/);

    // Duplicate of seeded canonical employee email
    const firstCanonical = await EmployeeModel.findOne({ employeeCode: 'EMP-DBS-001' })
      .lean()
      .exec();
    expect(firstCanonical).not.toBeNull();

    await expect(
      createOperatorEmployeeIdentity({
        fullName: 'Duplicate User',
        workEmail: firstCanonical!.workEmail,
        department: 'Development',
        designation: 'Engineer',
        location: 'Noida, India',
        joinDate: '2026-11-25',
        operatorConfirmed: true,
      })
    ).rejects.toThrow(/already exists/);
  });

  it('rolls back CounterModel increment atomically if employee creation fails inside transaction', async () => {
    // Force counter seq back to 11 so next increment yields EMP-DBS-012 (which already exists!)
    await CounterModel.updateOne({ key: 'employee' }, { $set: { seq: 11 } }).exec();

    await expect(
      createOperatorEmployeeIdentity({
        fullName: 'Rollback Test',
        workEmail: 'rollback@dreambytesolutions.in',
        department: 'Development',
        designation: 'Founder',
        location: 'Noida, India',
        joinDate: '2026-11-25',
        operatorConfirmed: true,
        requestId: 'req-emp-create-rollback',
      })
    ).rejects.toThrow();

    // Counter seq must be rolled back to 11 (not left at 12)
    const counter = await CounterModel.findOne({ key: 'employee' }).lean().exec();
    expect(counter?.seq).toBe(11);

    // No employee or audit event persisted
    expect(
      await EmployeeModel.exists({ workEmail: 'rollback@dreambytesolutions.in' })
    ).toBeNull();
    expect(
      await AuditLogModel.exists({ requestId: 'req-emp-create-rollback' })
    ).toBeNull();
  });
});
