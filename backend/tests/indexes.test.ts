import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { ensureDevelopmentIndexes } from '../src/database/indexes/indexManifest.js';
import {
  UserModel,
  EmployeeModel,
  RoleModel,
  EmployeeRoleAssignmentModel,
  AttendanceRecordModel,
  InvoiceModel,
  CounterModel,
  ConversationMemberModel,
} from '../src/models/index.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_schema_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_schema_test';

describe('Phase 3 — Step 3.4: Real MongoDB Indexes, Partial Indexes & Uniqueness', () => {
  beforeAll(async () => {
    await connectDatabase({
      uri: TEST_URI,
      dbName: TEST_DB,
      expectedReplicaSet: 'rs0',
      requireReplicaSet: true,
    });
    const count = await ensureDevelopmentIndexes();
    expect(count).toBe(48);
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      RoleModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      AttendanceRecordModel.deleteMany({}),
      InvoiceModel.deleteMany({}),
      CounterModel.deleteMany({}),
      ConversationMemberModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EmployeeModel.deleteMany({}),
      RoleModel.deleteMany({}),
      EmployeeRoleAssignmentModel.deleteMany({}),
      AttendanceRecordModel.deleteMany({}),
      InvoiceModel.deleteMany({}),
      CounterModel.deleteMany({}),
      ConversationMemberModel.deleteMany({}),
    ]);
    await disconnectDatabase();
  });

  it('Verifies actual index definitions exist on MongoDB collections', async () => {
    const attIndexes = await AttendanceRecordModel.collection.listIndexes().toArray();
    expect(attIndexes.some((i) => i.name === 'uniq_attendance_employee_date' && i.unique)).toBe(true);

    const invIndexes = await InvoiceModel.collection.listIndexes().toArray();
    expect(invIndexes.some((i) => i.name === 'uniq_invoice_number' && i.unique)).toBe(true);
  });

  it('Enforces partial unique index on active users & employees while permitting soft-deleted archives', async () => {
    await UserModel.create({ email: 'dup@dreambytesolutions.com', primaryRole: 'EMPLOYEE', isDeleted: false });
    await expect(
      UserModel.create({ email: 'dup@dreambytesolutions.com', primaryRole: 'EMPLOYEE', isDeleted: false })
    ).rejects.toMatchObject({ code: 11000 });

    // Soft-deleted user with same email is permitted for audit retention
    const archived = await UserModel.create({
      email: 'dup@dreambytesolutions.com',
      primaryRole: 'EMPLOYEE',
      isDeleted: true,
      deletedAt: new Date(),
    });
    expect(archived._id).toBeDefined();

    await EmployeeModel.create({
      employeeCode: 'EMP-DBS-901',
      fullName: 'Test Emp',
      workEmail: 'test@dreambytesolutions.com',
      department: 'Development',
      designation: 'Engineer',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2026',
      initials: 'TE',
    });
    await expect(
      EmployeeModel.create({
        employeeCode: 'EMP-DBS-901',
        fullName: 'Test Emp 2',
        workEmail: 'test2@dreambytesolutions.com',
        department: 'Development',
        designation: 'Engineer',
        location: 'Bengaluru HQ',
        joinDate: '01 Jan 2026',
        initials: 'T2',
      })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('Enforces uniqueness on role codes, active role assignments, attendance employee+date, invoices, counters, and chat members', async () => {
    await RoleModel.create({ code: 'CUSTOM_QA', name: 'QA', description: 'QA Lead' });
    await expect(
      RoleModel.create({ code: 'CUSTOM_QA', name: 'QA Dup', description: 'Dup' })
    ).rejects.toMatchObject({ code: 11000 });

    const empId = new Types.ObjectId();
    const roleId = new Types.ObjectId();
    await EmployeeRoleAssignmentModel.create({
      employeeId: empId,
      roleId,
      roleCode: 'CUSTOM_QA',
      status: 'Active',
    });
    await expect(
      EmployeeRoleAssignmentModel.create({
        employeeId: empId,
        roleId,
        roleCode: 'CUSTOM_QA',
        status: 'Active',
      })
    ).rejects.toMatchObject({ code: 11000 });

    // Revoked assignment does not block future re-assignment
    await EmployeeRoleAssignmentModel.updateOne({ employeeId: empId, roleId }, { $set: { status: 'Revoked' } });
    const reassigned = await EmployeeRoleAssignmentModel.create({
      employeeId: empId,
      roleId,
      roleCode: 'CUSTOM_QA',
      status: 'Active',
    });
    expect(reassigned.status).toBe('Active');

    await AttendanceRecordModel.create({
      employeeId: empId,
      attendanceDate: '2026-11-24',
      status: 'Present',
    });
    await expect(
      AttendanceRecordModel.create({
        employeeId: empId,
        attendanceDate: '2026-11-24',
        status: 'Absent',
      })
    ).rejects.toMatchObject({ code: 11000 });

    // Invoice numbers are permanently unique (even if Void or soft-deleted)
    await InvoiceModel.create({
      invoiceNumber: 'DBS-INV-2026-777',
      clientId: new Types.ObjectId(),
      createdByEmployeeId: empId,
      status: 'Void',
      issueDate: '2026-11-24',
      dueDate: '2026-12-24',
      subtotalPaise: 10000,
      totalDiscountPaise: 0,
      taxableAmountPaise: 10000,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalTaxPaise: 1800,
      grandTotalPaise: 11800,
    });
    await expect(
      InvoiceModel.create({
        invoiceNumber: 'DBS-INV-2026-777',
        clientId: new Types.ObjectId(),
        createdByEmployeeId: empId,
        status: 'Draft',
        issueDate: '2026-11-24',
        dueDate: '2026-12-24',
        subtotalPaise: 10000,
        totalDiscountPaise: 0,
        taxableAmountPaise: 10000,
        cgstPaise: 900,
        sgstPaise: 900,
        igstPaise: 0,
        totalTaxPaise: 1800,
        grandTotalPaise: 11800,
      })
    ).rejects.toMatchObject({ code: 11000 });

    await CounterModel.create({ key: 'test_seq', prefix: 'TST-', seq: 1 });
    await expect(
      CounterModel.create({ key: 'test_seq', prefix: 'TST-', seq: 2 })
    ).rejects.toMatchObject({ code: 11000 });

    const convId = new Types.ObjectId();
    await ConversationMemberModel.create({ conversationId: convId, employeeId: empId });
    await expect(
      ConversationMemberModel.create({ conversationId: convId, employeeId: empId })
    ).rejects.toMatchObject({ code: 11000 });
  });
});
