import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/database/connection.js';
import { withDatabaseTransaction } from '../src/database/transaction.js';
import { ensureDevelopmentIndexes } from '../src/database/indexes/indexManifest.js';
import {
  EmployeeModel,
  ClientModel,
  DealModel,
  ProjectModel,
  TaskModel,
  CandidateModel,
  RecruitmentActivityModel,
  InvoiceModel,
  PaymentModel,
  AuditLogModel,
} from '../src/models/index.js';

const TEST_URI = 'mongodb://127.0.0.1:27017/dream_byte_crm_schema_test?replicaSet=rs0';
const TEST_DB = 'dream_byte_crm_schema_test';

describe('Phase 3 — Step 3.4: CRM Relationships & Transactional Model Compatibility', () => {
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
      EmployeeModel.deleteMany({}),
      ClientModel.deleteMany({}),
      DealModel.deleteMany({}),
      ProjectModel.deleteMany({}),
      TaskModel.deleteMany({}),
      CandidateModel.deleteMany({}),
      RecruitmentActivityModel.deleteMany({}),
      InvoiceModel.deleteMany({}),
      PaymentModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      EmployeeModel.deleteMany({}),
      ClientModel.deleteMany({}),
      DealModel.deleteMany({}),
      ProjectModel.deleteMany({}),
      TaskModel.deleteMany({}),
      CandidateModel.deleteMany({}),
      RecruitmentActivityModel.deleteMany({}),
      InvoiceModel.deleteMany({}),
      PaymentModel.deleteMany({}),
      AuditLogModel.deleteMany({}),
    ]);
    await disconnectDatabase();
  });

  it('Persists linked Client, Deal, Project, Task, Candidate, and Invoice/Payment references', async () => {
    const emp = await EmployeeModel.create({
      employeeCode: 'EMP-DBS-T01',
      fullName: 'Test Owner',
      workEmail: 'owner@dreambytesolutions.com',
      department: 'Sales & Business Development',
      designation: 'Sales Lead',
      location: 'Bengaluru HQ',
      joinDate: '01 Jan 2026',
      initials: 'TO',
    });

    const client = await ClientModel.create({
      clientCode: 'CLNT-2026-001',
      companyName: 'Test Logistics Ltd',
      accountManagerId: emp._id,
    });

    const deal = await DealModel.create({
      dealCode: 'DEAL-2026-001',
      title: 'Fleet Platform',
      clientId: client._id,
      ownerId: emp._id,
      stage: 'Won',
      expectedValuePaise: 80000000,
    });

    const project = await ProjectModel.create({
      projectCode: 'PRJ-2026-001',
      title: 'Fleet Platform Delivery',
      clientId: client._id,
      originatingDealId: deal._id,
      projectManagerId: emp._id,
      budgetPaise: 80000000,
      startDate: '2026-11-25',
      deadline: '2027-03-01',
    });

    const task = await TaskModel.create({
      taskCode: 'TSK-2026-001',
      title: 'Kickoff architecture review',
      assignedTo: emp._id,
      createdByEmployeeId: emp._id,
      dueDate: '2026-11-30',
      relatedEntity: { entityType: 'Project', entityId: project._id, label: project.projectCode },
    });

    const candidate = await CandidateModel.create({
      candidateCode: 'CAND-2026-001',
      fullName: 'Demo Applicant',
      email: 'applicant@example.com',
      phone: '+919900000001',
      normalizedEmail: 'applicant@example.com',
      normalizedPhone: '919900000001',
      targetRole: 'Full Stack Developer',
      stage: 'Hired',
    });

    const activity = await RecruitmentActivityModel.create({
      candidateId: candidate._id,
      activityType: 'Stage Change',
      summary: 'Candidate marked Hired; awaiting separate HR onboarding',
      actorEmployeeId: emp._id,
    });

    expect(deal.clientId?.toString()).toBe(client._id.toString());
    expect(project.originatingDealId?.toString()).toBe(deal._id.toString());
    expect(task.assignedTo.toString()).toBe(emp._id.toString());
    expect(activity.candidateId.toString()).toBe(candidate._id.toString());
  });

  it('Executes multi-model commit and rollback cleanly via withDatabaseTransaction', async () => {
    const emp = await EmployeeModel.create({
      employeeCode: 'EMP-DBS-T02',
      fullName: 'Finance Officer',
      workEmail: 'fin@dreambytesolutions.com',
      department: 'Finance',
      designation: 'Finance Lead',
      location: 'Mumbai',
      joinDate: '01 Jan 2026',
      initials: 'FO',
    });

    const client = await ClientModel.create({
      clientCode: 'CLNT-2026-002',
      companyName: 'Zenith Health',
    });

    // Atomic commit
    await withDatabaseTransaction(async (session) => {
      const [inv] = await InvoiceModel.create(
        [
          {
            invoiceNumber: 'DBS-INV-2026-888',
            clientId: client._id,
            createdByEmployeeId: emp._id,
            status: 'Issued',
            issueDate: '2026-11-25',
            dueDate: '2026-12-25',
            subtotalPaise: 100000,
            totalDiscountPaise: 0,
            taxableAmountPaise: 100000,
            cgstPaise: 9000,
            sgstPaise: 9000,
            igstPaise: 0,
            totalTaxPaise: 18000,
            grandTotalPaise: 118000,
            paidAmountPaise: 50000,
          },
        ],
        { session }
      );

      await PaymentModel.create(
        [
          {
            paymentNumber: 'PAY-TX-888',
            paymentReference: 'UTR-TX-888',
            invoiceId: inv._id,
            clientId: client._id,
            amountPaise: 50000,
            paymentMethod: 'NEFT',
            paymentDate: '2026-11-25',
            recordedByEmployeeId: emp._id,
          },
        ],
        { session }
      );

      await AuditLogModel.create(
        [
          {
            actorEmployeeId: emp._id,
            module: 'payments',
            action: 'RECORD_PAYMENT',
            targetResource: 'payments',
            requestId: 'req-tx-888',
            authorizedContext: { primaryRole: 'FINANCE', roleIds: ['FINANCE'] },
          },
        ],
        { session }
      );
    });

    expect(await InvoiceModel.countDocuments({ invoiceNumber: 'DBS-INV-2026-888' })).toBe(1);
    expect(await PaymentModel.countDocuments({ paymentNumber: 'PAY-TX-888' })).toBe(1);
    expect(await AuditLogModel.countDocuments({ requestId: 'req-tx-888' })).toBe(1);

    // Atomic rollback
    await expect(
      withDatabaseTransaction(async (session) => {
        await InvoiceModel.create(
          [
            {
              invoiceNumber: 'DBS-INV-2026-889',
              clientId: client._id,
              createdByEmployeeId: emp._id,
              status: 'Issued',
              issueDate: '2026-11-25',
              dueDate: '2026-12-25',
              subtotalPaise: 100000,
              totalDiscountPaise: 0,
              taxableAmountPaise: 100000,
              cgstPaise: 9000,
              sgstPaise: 9000,
              igstPaise: 0,
              totalTaxPaise: 18000,
              grandTotalPaise: 118000,
            },
          ],
          { session }
        );
        throw new Error('Abort atomic invoice creation');
      })
    ).rejects.toThrow('Abort atomic invoice creation');

    expect(await InvoiceModel.countDocuments({ invoiceNumber: 'DBS-INV-2026-889' })).toBe(0);
  });
});
