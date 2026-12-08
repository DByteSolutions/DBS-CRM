import mongoose, { Schema, Types } from 'mongoose';
import { ISO_DATE_VALIDATOR, YEAR_MONTH_VALIDATOR, SAFE_PAISE_VALIDATOR } from '../../validators/modelValidators.js';

export interface ISalaryStructure {
  employeeId: Types.ObjectId;
  salaryType: 'Monthly' | 'Weekly' | 'Bi-Weekly';
  currency: 'INR';
  effectiveFrom: string;
  effectiveTo?: string | null;
  isCurrent: boolean;
  components: {
    basic: number;
    hra: number;
    specialAllowance: number;
    otherEarnings: Array<{
      name: string;
      amount: number;
      isTaxable: boolean;
    }>;
    otherDeductions: Array<{
      name: string;
      amount: number;
      type: 'recurring' | 'one-time';
    }>;
  };
  grossMonthlyPaise: number;
  grossAnnualPaise: number;
  notes?: string;
  version: number;
  supersededBy?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SalaryStructureSchema = new Schema<ISalaryStructure>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    salaryType: {
      type: String,
      enum: ['Monthly', 'Weekly', 'Bi-Weekly'],
      required: true,
      default: 'Monthly',
    },
    currency: { type: String, enum: ['INR'], required: true, default: 'INR' },
    effectiveFrom: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    effectiveTo: { type: String, validate: ISO_DATE_VALIDATOR },
    isCurrent: { type: Boolean, required: true, default: true },
    components: {
      basic: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      hra: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      specialAllowance: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      otherEarnings: {
        type: [
          {
            name: { type: String, required: true, trim: true, maxlength: 100 },
            amount: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
            isTaxable: { type: Boolean, default: true },
          },
        ],
        default: [],
      },
      otherDeductions: {
        type: [
          {
            name: { type: String, required: true, trim: true, maxlength: 100 },
            amount: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
            type: { type: String, enum: ['recurring', 'one-time'], default: 'recurring' },
          },
        ],
        default: [],
      },
    },
    grossMonthlyPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    grossAnnualPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    notes: { type: String, trim: true, maxlength: 500 },
    version: { type: Number, required: true, default: 1 },
    supersededBy: { type: Schema.Types.ObjectId, ref: 'SalaryStructure', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'salary_structures' }
);

SalaryStructureSchema.index({ employeeId: 1, effectiveFrom: -1 }, { name: 'idx_salary_emp_effective' });
SalaryStructureSchema.index({ employeeId: 1, isCurrent: 1 }, { name: 'idx_salary_emp_current' });
SalaryStructureSchema.index({ effectiveFrom: 1 }, { name: 'idx_salary_effective' });

export interface IPayrollPolicy {
  policyVersion: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
  payrollFrequency: 'Monthly' | 'Weekly' | 'Bi-Weekly';
  businessTimezone: string;
  payrollCutoff: 'Month End' | '25th' | '20th' | '15th';
  preferredPayoutDay: number;
  lopCalculationBasis: 'Actual Calendar Days' | 'Fixed 30 Days' | 'Working Days';
  lopDeductionBase: 'Gross Salary' | 'Basic Salary';
  paidLeavePolicy: {
    earnedLeaveEligible: boolean;
    accrualPerMonth: number;
    maxAccrual: number;
    carryForward: boolean;
    maxCarryForward: number;
    eligibleLeaveTypes: string[];
  };
  roundingPolicy: {
    currency: 'INR';
    method: 'Round Nearest' | 'Round Down' | 'Round Up';
    precision: number;
  };
  statutoryDeductions: {
    pfEnabled: boolean;
    pfRate: number;
    esiEnabled: boolean;
    esiRate: number;
    professionalTaxEnabled: boolean;
    professionalTaxRate: number;
    tdsEnabled: boolean;
  };
  proratingRules: {
    joiningProration: boolean;
    leavingProration: boolean;
    method: 'Days' | 'Hours';
  };
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PayrollPolicySchema = new Schema<IPayrollPolicy>(
  {
    policyVersion: { type: Number, required: true, default: 1 },
    effectiveFrom: { type: String, required: true, validate: ISO_DATE_VALIDATOR },
    effectiveTo: { type: String, validate: ISO_DATE_VALIDATOR },
    isActive: { type: Boolean, required: true, default: true },
    payrollFrequency: {
      type: String,
      enum: ['Monthly', 'Weekly', 'Bi-Weekly'],
      required: true,
      default: 'Monthly',
    },
    businessTimezone: { type: String, required: true, default: 'Asia/Kolkata' },
    payrollCutoff: {
      type: String,
      enum: ['Month End', '25th', '20th', '15th'],
      required: true,
      default: 'Month End',
    },
    preferredPayoutDay: { type: Number, min: 1, max: 31, default: 5 },
    lopCalculationBasis: {
      type: String,
      enum: ['Actual Calendar Days', 'Fixed 30 Days', 'Working Days'],
      required: true,
      default: 'Fixed 30 Days',
    },
    lopDeductionBase: {
      type: String,
      enum: ['Gross Salary', 'Basic Salary'],
      required: true,
      default: 'Gross Salary',
    },
    paidLeavePolicy: {
      earnedLeaveEligible: { type: Boolean, default: true },
      accrualPerMonth: { type: Number, min: 0, max: 5, default: 1.5 },
      maxAccrual: { type: Number, min: 0, default: 30 },
      carryForward: { type: Boolean, default: true },
      maxCarryForward: { type: Number, min: 0, default: 10 },
      eligibleLeaveTypes: { type: [String], default: ['Earned Leave', 'Casual Leave', 'Sick Leave'] },
    },
    roundingPolicy: {
      currency: { type: String, required: true, default: 'INR' },
      method: {
        type: String,
        enum: ['Round Nearest', 'Round Down', 'Round Up'],
        required: true,
        default: 'Round Nearest',
      },
      precision: { type: Number, min: 0, max: 2, default: 0 },
    },
    statutoryDeductions: {
      pfEnabled: { type: Boolean, default: false },
      pfRate: { type: Number, min: 0, max: 20, default: 12 },
      esiEnabled: { type: Boolean, default: false },
      esiRate: { type: Number, min: 0, max: 10, default: 0.75 },
      professionalTaxEnabled: { type: Boolean, default: false },
      professionalTaxRate: { type: Number, min: 0, max: 5, default: 2 },
      tdsEnabled: { type: Boolean, default: false },
    },
    proratingRules: {
      joiningProration: { type: Boolean, default: true },
      leavingProration: { type: Boolean, default: true },
      method: { type: String, enum: ['Days', 'Hours'], default: 'Days' },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'payroll_policies' }
);

PayrollPolicySchema.index({ policyVersion: 1, effectiveFrom: -1 }, { name: 'idx_policy_version_effective' });
PayrollPolicySchema.index({ isActive: 1 }, { name: 'idx_policy_active' });

export interface IPayrollRun {
  period: string; // YYYY-MM
  status: 'Draft' | 'Calculated' | 'HR Reviewed' | 'Approved' | 'Published';
  policyVersion: number;
  calculatedAt?: Date;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  publishedBy?: Types.ObjectId;
  publishedAt?: Date;
  totalGrossPaise: number;
  totalDeductionsPaise: number;
  totalNetPaise: number;
  employeeCount: number;
  summary: {
    employeesEligible: number;
    employeesProcessed: number;
    employeesWithLOP: number;
    totalLOPDays: number;
    totalEarnedLeaveDays: number;
  };
  notes?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PayrollRunSchema = new Schema<IPayrollRun>(
  {
    period: { type: String, required: true, validate: YEAR_MONTH_VALIDATOR },
    status: {
      type: String,
      enum: ['Draft', 'Calculated', 'HR Reviewed', 'Approved', 'Published'],
      required: true,
      default: 'Draft',
    },
    policyVersion: { type: Number, required: true, default: 1 },
    calculatedAt: { type: Date },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    totalGrossPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalDeductionsPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    totalNetPaise: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    employeeCount: { type: Number, required: true, min: 0 },
    summary: {
      employeesEligible: { type: Number, required: true, min: 0 },
      employeesProcessed: { type: Number, required: true, min: 0 },
      employeesWithLOP: { type: Number, required: true, min: 0 },
      totalLOPDays: { type: Number, required: true, min: 0 },
      totalEarnedLeaveDays: { type: Number, required: true, min: 0 },
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, collection: 'payroll_runs' }
);

PayrollRunSchema.index({ period: 1 }, { name: 'idx_payroll_run_period', unique: true });
PayrollRunSchema.index({ status: 1 }, { name: 'idx_payroll_run_status' });

export interface IEmployeePayrollEntry {
  payrollRunId: Types.ObjectId;
  employeeId: Types.ObjectId;
  salaryStructureId: Types.ObjectId;
  salarySnapshot: {
    basic: number;
    hra: number;
    specialAllowance: number;
    otherEarnings: number;
    grossMonthly: number;
  };
  attendanceSnapshot: {
    period: string;
    totalDays: number;
    presentDays: number;
    absentDays: number;
    halfDays: number;
    weeklyOffDays: number;
    holidayDays: number;
    onLeaveDays: number;
  };
  leaveSnapshot: {
    earnedLeaveOpening: number;
    earnedLeaveAccrued: number;
    earnedLeaveUsed: number;
    earnedLeaveClosing: number;
    earnedLeaveEncashed: number;
  };
  earnings: {
    basic: number;
    hra: number;
    specialAllowance: number;
    otherEarnings: number;
    grossEarnings: number;
  };
  deductions: {
    lopDays: number;
    lopDeduction: number;
    pf: number;
    esi: number;
    professionalTax: number;
    tds: number;
    otherDeductions: number;
    totalDeductions: number;
  };
  adjustments: Array<{
    type: 'addition' | 'deduction';
    name: string;
    amount: number;
    reason: string;
    approvedBy: Types.ObjectId;
    approvedAt: Date;
  }>;
  netPayable: number;
  payslipStatus: 'Not Generated' | 'Generated' | 'Sent';
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid';
  paymentDate?: Date;
  paymentReference?: string;
  calculationLog: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  reviewedNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeePayrollEntrySchema = new Schema<IEmployeePayrollEntry>(
  {
    payrollRunId: { type: Schema.Types.ObjectId, ref: 'PayrollRun', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    salaryStructureId: { type: Schema.Types.ObjectId, ref: 'SalaryStructure', required: true },
    salarySnapshot: {
      basic: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      hra: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      specialAllowance: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      otherEarnings: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      grossMonthly: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    },
    attendanceSnapshot: {
      period: { type: String, required: true },
      totalDays: { type: Number, required: true, min: 0 },
      presentDays: { type: Number, required: true, min: 0 },
      absentDays: { type: Number, required: true, min: 0 },
      halfDays: { type: Number, required: true, min: 0 },
      weeklyOffDays: { type: Number, required: true, min: 0 },
      holidayDays: { type: Number, required: true, min: 0 },
      onLeaveDays: { type: Number, required: true, min: 0 },
    },
    leaveSnapshot: {
      earnedLeaveOpening: { type: Number, required: true, min: 0 },
      earnedLeaveAccrued: { type: Number, required: true, min: 0 },
      earnedLeaveUsed: { type: Number, required: true, min: 0 },
      earnedLeaveClosing: { type: Number, required: true, min: 0 },
      earnedLeaveEncashed: { type: Number, required: true, min: 0 },
    },
    earnings: {
      basic: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      hra: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      specialAllowance: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      otherEarnings: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      grossEarnings: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    },
    deductions: {
      lopDays: { type: Number, required: true, min: 0 },
      lopDeduction: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      pf: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      esi: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      professionalTax: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      tds: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      otherDeductions: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
      totalDeductions: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    },
    adjustments: {
      type: [
        {
          type: { type: String, enum: ['addition', 'deduction'], required: true },
          name: { type: String, required: true, trim: true, maxlength: 100 },
          amount: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
          reason: { type: String, required: true, trim: true, maxlength: 200 },
          approvedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          approvedAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
    netPayable: { type: Number, required: true, validate: SAFE_PAISE_VALIDATOR },
    payslipStatus: {
      type: String,
      enum: ['Not Generated', 'Generated', 'Sent'],
      required: true,
      default: 'Not Generated',
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partially Paid', 'Paid'],
      required: true,
      default: 'Unpaid',
    },
    paymentDate: { type: Date },
    paymentReference: { type: String, trim: true, maxlength: 100 },
    calculationLog: { type: String, trim: true, maxlength: 2000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewedNotes: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, collection: 'employee_payroll_entries' }
);

EmployeePayrollEntrySchema.index({ payrollRunId: 1, employeeId: 1 }, { name: 'idx_entry_run_employee', unique: true });
EmployeePayrollEntrySchema.index({ employeeId: 1, period: 1 }, { name: 'idx_entry_emp_period' });
EmployeePayrollEntrySchema.index({ payslipStatus: 1 }, { name: 'idx_entry_payslip_status' });
EmployeePayrollEntrySchema.index({ paymentStatus: 1 }, { name: 'idx_entry_payment_status' });

export interface IPayrollAuditLog {
  entity: 'SalaryStructure' | 'PayrollPolicy' | 'PayrollRun' | 'EmployeePayrollEntry' | 'Adjustment';
  entityId: Types.ObjectId;
  action: string;
  actorId: Types.ObjectId;
  actorName: string;
  actorRole: string;
  changes?: string;
  reason?: string;
  createdAt: Date;
}

const PayrollAuditLogSchema = new Schema<IPayrollAuditLog>(
  {
    entity: {
      type: String,
      enum: ['SalaryStructure', 'PayrollPolicy', 'PayrollRun', 'EmployeePayrollEntry', 'Adjustment'],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    actorRole: { type: String, required: true, trim: true, maxlength: 50 },
    changes: { type: String, trim: true, maxlength: 2000 },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, collection: 'payroll_audit_logs' }
);

PayrollAuditLogSchema.index({ entity: 1, entityId: 1, createdAt: -1 }, { name: 'idx_audit_entity_time' });
PayrollAuditLogSchema.index({ actorId: 1, createdAt: -1 }, { name: 'idx_audit_actor_time' });

export const SalaryStructureModel = mongoose.model<ISalaryStructure>('SalaryStructure', SalaryStructureSchema);
export const PayrollPolicyModel = mongoose.model<IPayrollPolicy>('PayrollPolicy', PayrollPolicySchema);
export const PayrollRunModel = mongoose.model<IPayrollRun>('PayrollRun', PayrollRunSchema);
export const EmployeePayrollEntryModel = mongoose.model<IEmployeePayrollEntry>('EmployeePayrollEntry', EmployeePayrollEntrySchema);
export const PayrollAuditLogModel = mongoose.model<IPayrollAuditLog>('PayrollAuditLog', PayrollAuditLogSchema);
