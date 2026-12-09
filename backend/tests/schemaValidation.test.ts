import { describe, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { CANONICAL_COLLECTION_REGISTRY } from '../src/database/modelRegistry.js';
import {
  ALL_CRM_MODELS,
  UserModel,
  EmployeeModel,
  LeadModel,
  DealModel,
  AttendanceRecordModel,
  AttendanceCorrectionModel,
  InvoiceModel,
  PaymentModel,
  ProjectMilestoneModel,
} from '../src/models/index.js';
import { isSafeIntegerPaise, isPositiveIntegerPaise } from '../src/validators/modelValidators.js';

describe('Phase 3 — Step 3.4: Mongoose Schema Validation & Financial Types', () => {
  it('Registry covers all canonical collections with ALL_CRM_MODELS', () => {
    // Registry has 48 canonical collections; ALL_CRM_MODELS additionally
    // registers newer email/outbox/event models beyond the canonical registry.
    // The registry covers the original 41 plus AccessRequest, WorkdayTemplate,
    // HolidayCalendar, CollectionForm, CaptureSource, ImportJob, and
    // LeadScoringConfig models.
    expect(CANONICAL_COLLECTION_REGISTRY.length).toBe(48);
    expect(ALL_CRM_MODELS.length).toBe(53);
    
    // Verify that all canonical collections are covered by models
    const registryNames = CANONICAL_COLLECTION_REGISTRY.map((c) => c.collectionName).sort();
    const modelCollectionNames = ALL_CRM_MODELS.map((m) => m.collection.collectionName).sort();
    
    // Check that all canonical collections are present in models
    registryNames.forEach(registryName => {
      expect(modelCollectionNames).toContain(registryName);
    });
  });

  it('Enforces exact LeadStatus and DealStage frontend enums', () => {
    const validLead = new LeadModel({
      leadCode: 'LEAD-2026-001',
      companyName: 'Acme Corp',
      contactPerson: { name: 'Riya' },
      source: 'LinkedIn',
      status: 'Interested',
    });
    expect(validLead.validateSync()).toBeUndefined();

    const invalidLead = new LeadModel({
      leadCode: 'LEAD-2026-002',
      companyName: 'Acme Corp',
      contactPerson: { name: 'Riya' },
      source: 'LinkedIn',
      status: 'Qualified', // Phase 1 doc mismatch — rejected
    });
    expect(invalidLead.validateSync()?.errors.status).toBeDefined();

    const validDeal = new DealModel({
      dealCode: 'DEAL-2026-001',
      title: 'Enterprise CRM',
      ownerId: new Types.ObjectId(),
      stage: 'Qualification',
      expectedValuePaise: 5000000,
    });
    expect(validDeal.validateSync()).toBeUndefined();
  });

  it('Validates AttendanceRecord dates, times, and correction reason minimum length', () => {
    const badDate = new AttendanceRecordModel({
      employeeId: new Types.ObjectId(),
      attendanceDate: '2026-02-30', // invalid calendar date
      status: 'Present',
    });
    expect(badDate.validateSync()?.errors.attendanceDate).toBeDefined();

    const badTime = new AttendanceRecordModel({
      employeeId: new Types.ObjectId(),
      attendanceDate: '2026-11-24',
      status: 'Present',
      checkInTime: '25:99',
    });
    expect(badTime.validateSync()?.errors.checkInTime).toBeDefined();

    const shortCorrection = new AttendanceCorrectionModel({
      attendanceRecordId: new Types.ObjectId(),
      employeeId: new Types.ObjectId(),
      attendanceDate: '2026-11-24',
      previousStatus: 'Absent',
      newStatus: 'Present',
      correctionReason: 'fix', // < 5 chars
      correctedBy: new Types.ObjectId(),
    });
    expect(shortCorrection.validateSync()?.errors.correctionReason).toBeDefined();
  });

  it('Rejects negative, float, and unsafe integer paise amounts on Finance models', () => {
    expect(isSafeIntegerPaise(0)).toBe(true);
    expect(isSafeIntegerPaise(100000000000)).toBe(true); // ₹100 Cr
    expect(isSafeIntegerPaise(-1)).toBe(false);
    expect(isSafeIntegerPaise(10.5)).toBe(false);
    expect(isSafeIntegerPaise(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isPositiveIntegerPaise(0)).toBe(false);

    const negativeInvoice = new InvoiceModel({
      invoiceNumber: 'DBS-INV-2026-999',
      clientId: new Types.ObjectId(),
      createdByEmployeeId: new Types.ObjectId(),
      issueDate: '2026-11-24',
      dueDate: '2026-12-24',
      subtotalPaise: -100,
      totalDiscountPaise: 0,
      taxableAmountPaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      grandTotalPaise: 100.5, // float rejected
    });
    const err = negativeInvoice.validateSync();
    expect(err?.errors.subtotalPaise).toBeDefined();
    expect(err?.errors.grandTotalPaise).toBeDefined();

    const zeroPayment = new PaymentModel({
      paymentNumber: 'PAY-ZERO-1',
      invoiceId: new Types.ObjectId(),
      clientId: new Types.ObjectId(),
      amountPaise: 0, // must be > 0
      paymentMethod: 'NEFT',
      paymentDate: '2026-11-24',
      recordedByEmployeeId: new Types.ObjectId(),
    });
    expect(zeroPayment.validateSync()?.errors.amountPaise).toBeDefined();
  });

  it('Prevents completing a ProjectMilestone while required deliverables remain incomplete', async () => {
    const milestone = new ProjectMilestoneModel({
      projectId: new Types.ObjectId(),
      title: 'Production Cutover',
      dueDate: '2026-12-15',
      status: 'Completed',
      deliverables: [{ title: 'Security Sign-off', isRequired: true, isCompleted: false }],
    });
    await expect(milestone.validate()).rejects.toThrow('required deliverables');
  });

  it('Strips credential secrets from User JSON serialization and validates Employee required fields', () => {
    const user = new UserModel({
      email: 'test@dreambytesolutions.com',
      passwordHash: '$argon2id$secret',
      totpSecretEncrypted: 'aes-secret',
      resetPasswordTokenHash: 'reset-hash',
    });
    const json = user.toJSON() as Record<string, unknown>;
    expect(json.passwordHash).toBeUndefined();
    expect(json.totpSecretEncrypted).toBeUndefined();
    expect(json.resetPasswordTokenHash).toBeUndefined();

    const invalidEmp = new EmployeeModel({ fullName: 'A' }); // missing required fields
    expect(invalidEmp.validateSync()?.errors.employeeCode).toBeDefined();
  });
});
