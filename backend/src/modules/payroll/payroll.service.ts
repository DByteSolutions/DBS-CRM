import { Types } from 'mongoose';
import {
  SalaryStructureModel,
  PayrollPolicyModel,
  PayrollRunModel,
  EmployeePayrollEntryModel,
  PayrollAuditLogModel,
} from '../../models/payroll/index.js';
import { EmployeeModel } from '../../models/identity/index.js';
import { AttendanceRecordModel } from '../../models/hr/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { NotFoundError, ValidationError, PermissionDeniedError } from '../../errors/AppError.js';

export interface AuthActorContext {
  userId: string;
  employeeId?: string;
  role: string;
  fullName: string;
  requestId?: string;
}

export interface SalaryComponents {
  basic: number;
  hra: number;
  specialAllowance: number;
  otherEarnings: Array<{ name: string; amount: number; isTaxable: boolean }>;
  otherDeductions: Array<{ name: string; amount: number; type: 'recurring' | 'one-time' }>;
}

export function calculateGross(components: SalaryComponents): number {
  const otherEarningsTotal = components.otherEarnings.reduce((sum, e) => sum + e.amount, 0);
  const otherDeductionsTotal = components.otherDeductions.reduce((sum, d) => sum + d.amount, 0);
  return components.basic + components.hra + components.specialAllowance + otherEarningsTotal - otherDeductionsTotal;
}

export async function createSalaryStructure(
  employeeId: string,
  components: SalaryComponents,
  effectiveFrom: string,
  actor: AuthActorContext
) {
  const employee = await EmployeeModel.findById(employeeId);
  if (!employee || employee.isDeleted) {
    throw new NotFoundError('Employee not found');
  }

  const grossMonthly = calculateGross(components);
  const grossAnnual = grossMonthly * 12;

  // Check for existing salary in same period
  const existing = await SalaryStructureModel.findOne({
    employeeId,
    effectiveFrom: { $lte: effectiveFrom },
    effectiveTo: { $gte: effectiveFrom },
    isCurrent: true,
  });

  if (existing) {
    await SalaryStructureModel.updateOne(
      { _id: existing._id },
      { isCurrent: false, effectiveTo: effectiveFrom }
    );
  }

  const structure = await SalaryStructureModel.create({
    employeeId: new Types.ObjectId(employeeId),
    salaryType: 'Monthly',
    currency: 'INR',
    effectiveFrom,
    isCurrent: true,
    components,
    grossMonthlyPaise: grossMonthly,
    grossAnnualPaise: grossAnnual,
    version: 1,
    createdBy: new Types.ObjectId(actor.userId),
  });

  await PayrollAuditLogModel.create({
    entity: 'SalaryStructure',
    entityId: structure._id,
    action: 'CREATE',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Initial salary created: Monthly Gross ₹${(grossMonthly / 100).toFixed(2)}`,
    reason: 'Initial salary configuration',
  });

  return structure;
}

export async function getEmployeeSalary(employeeId: string, actor: AuthActorContext) {
  const structure = await SalaryStructureModel.findOne({
    employeeId,
    isCurrent: true,
  })
    .populate('createdBy', 'fullName')
    .lean();

  if (!structure) {
    return null;
  }

  return structure;
}

export async function getSalaryHistory(employeeId: string) {
  const history = await SalaryStructureModel.find({ employeeId })
    .sort({ effectiveFrom: -1, version: -1 })
    .populate('createdBy', 'fullName')
    .lean();

  return history;
}

export async function createOrUpdatePayrollPolicy(
  policyData: any,
  actor: AuthActorContext
) {
  const currentActive = await PayrollPolicyModel.findOne({ isActive: true }).sort({ policyVersion: -1 });
  const newVersion = (currentActive?.policyVersion || 0) + 1;

  if (currentActive) {
    await PayrollPolicyModel.updateOne(
      { _id: currentActive._id },
      { isActive: false, effectiveTo: policyData.effectiveFrom }
    );
  }

  const {
    _id: _ignoredId,
    policyVersion: _ignoredVersion,
    isActive: _ignoredActive,
    updatedBy: _ignoredUpdatedBy,
    createdAt: _ignoredCreatedAt,
    updatedAt: _ignoredUpdatedAt,
    effectiveTo: _ignoredEffectiveTo,
    ...policyFields
  } = policyData;

  const policy = await PayrollPolicyModel.create({
    ...policyFields,
    policyVersion: newVersion,
    isActive: true,
    updatedBy: new Types.ObjectId(actor.userId),
  });

  await PayrollAuditLogModel.create({
    entity: 'PayrollPolicy',
    entityId: policy._id,
    action: 'CREATE_OR_UPDATE',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Payroll policy version ${newVersion} created/updated`,
    reason: policyData.reason || 'Policy configuration',
  });

  return policy;
}

export async function getActivePayrollPolicy() {
  return await PayrollPolicyModel.findOne({ isActive: true }).sort({ policyVersion: -1 }).lean();
}

export async function createPayrollRun(
  period: string,
  actor: AuthActorContext
) {
  const existing = await PayrollRunModel.findOne({ period });
  if (existing) {
    throw new ValidationError(`Payroll run for period ${period} already exists`);
  }

  const policy = await getActivePayrollPolicy();
  if (!policy) {
    throw new ValidationError('No active payroll policy found. Please configure payroll rules first.');
  }

  const run = await PayrollRunModel.create({
    period,
    status: 'Draft',
    policyVersion: policy.policyVersion,
    totalGrossPaise: 0,
    totalDeductionsPaise: 0,
    totalNetPaise: 0,
    employeeCount: 0,
    summary: {
      employeesEligible: 0,
      employeesProcessed: 0,
      employeesWithLOP: 0,
      totalLOPDays: 0,
      totalEarnedLeaveDays: 0,
    },
    createdBy: new Types.ObjectId(actor.userId),
  });

  await PayrollAuditLogModel.create({
    entity: 'PayrollRun',
    entityId: run._id,
    action: 'CREATE',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Payroll run created for period ${period}`,
    reason: 'Initial payroll run creation',
  });

  return run;
}

export async function calculatePayrollRun(
  runId: string,
  actor: AuthActorContext
) {
  const run = await PayrollRunModel.findById(runId);
  if (!run) {
    throw new NotFoundError('Payroll run not found');
  }

  if (run.status !== 'Draft') {
    throw new ValidationError(`Cannot calculate payroll in ${run.status} status`);
  }

  const policy = await PayrollPolicyModel.findOne({ isActive: true, policyVersion: run.policyVersion });
  if (!policy) {
    throw new ValidationError('Active payroll policy not found');
  }

  // Get all active employees with salary structures
  const employeesWithSalary = await SalaryStructureModel.find({ isCurrent: true })
    .populate('employeeId')
    .lean();

  // Keep only the latest salary structure per employee (defensive against duplicate isCurrent docs)
  const latestSalaryByEmployee = new Map<string, (typeof employeesWithSalary)[number]>();
  for (const salary of employeesWithSalary) {
    const empId = String((salary.employeeId as any)?._id ?? salary.employeeId);
    const existing = latestSalaryByEmployee.get(empId);
    if (!existing || salary.effectiveFrom > existing.effectiveFrom) {
      latestSalaryByEmployee.set(empId, salary);
    }
  }

  // Make calculation idempotent: clear any partially-created entries for this run
  await EmployeePayrollEntryModel.deleteMany({ payrollRunId: run._id });

  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;
  let employeesWithLOP = 0;
  let totalLOPDays = 0;
  let totalEarnedLeaveDays = 0;

  const entries = [];

  for (const salary of latestSalaryByEmployee.values()) {
    const employee = salary.employeeId as any;
    if (!employee || employee.isDeleted || employee.employmentStatus !== 'Active') {
      continue;
    }

    // Get attendance for the period
    const [year, month] = run.period.split('-').map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const attendanceRecords = await AttendanceRecordModel.find({
      employeeId: employee._id,
      attendanceDate: { $gte: startDate.toISOString().split('T')[0], $lte: endDate.toISOString().split('T')[0] },
      isFinalized: true,
    }).lean();

    const presentDays = attendanceRecords.filter((r) => r.status === 'Present').length;
    const absentDays = attendanceRecords.filter((r) => r.status === 'Absent').length;
    const halfDays = attendanceRecords.filter((r) => r.status === 'Half Day').length;
    const weeklyOffDays = attendanceRecords.filter((r) => r.status === 'Weekly Off').length;
    const holidayDays = attendanceRecords.filter((r) => r.status === 'Holiday').length;
    const onLeaveDays = attendanceRecords.filter((r) => r.status === 'On Leave').length;

    const totalDays = presentDays + absentDays + halfDays * 0.5 + weeklyOffDays + holidayDays + onLeaveDays;

    // Calculate earnings
    const grossEarnings = salary.grossMonthlyPaise;
    const otherEarningsTotal = salary.components.otherEarnings.reduce((sum, e) => sum + e.amount, 0);
    const earnings = {
      basic: salary.components.basic,
      hra: salary.components.hra,
      specialAllowance: salary.components.specialAllowance,
      otherEarnings: otherEarningsTotal,
      grossEarnings,
    };

    // Calculate LOP deduction
    const lopDays = absentDays + halfDays * 0.5;
    let lopDeduction = 0;

    if (lopDays > 0) {
      const deductionBase = policy.lopDeductionBase === 'Gross Salary' ? grossEarnings : salary.components.basic;
      const divisor = policy.lopCalculationBasis === 'Fixed 30 Days' ? 30 : totalDays;
      const dailyRate = deductionBase / divisor;
      lopDeduction = Math.round(dailyRate * lopDays);
    }

    if (lopDays > 0) {
      employeesWithLOP++;
      totalLOPDays += lopDays;
    }

    // Calculate statutory deductions (simplified - should be based on actual formulas)
    let pf = 0;
    let esi = 0;
    let professionalTax = 0;
    let tds = 0;

    if (policy.statutoryDeductions.pfEnabled) {
      pf = Math.round(grossEarnings * (policy.statutoryDeductions.pfRate / 100));
    }
    if (policy.statutoryDeductions.esiEnabled) {
      esi = Math.round(grossEarnings * (policy.statutoryDeductions.esiRate / 100));
    }
    if (policy.statutoryDeductions.professionalTaxEnabled) {
      professionalTax = Math.round(grossEarnings * (policy.statutoryDeductions.professionalTaxRate / 100));
    }
    if (policy.statutoryDeductions.tdsEnabled) {
      // Simplified TDS calculation - should use actual slabs
      tds = Math.round((grossEarnings - pf) * 0.05);
    }

    const otherDeductionsTotal = salary.components.otherDeductions.reduce((sum, d) => sum + d.amount, 0);
    const entryTotalDeductions = lopDeduction + pf + esi + professionalTax + tds + otherDeductionsTotal;

    const netPayable = grossEarnings - entryTotalDeductions;

    const deductions = {
      lopDays,
      lopDeduction,
      pf,
      esi,
      professionalTax,
      tds,
      otherDeductions: otherDeductionsTotal,
      totalDeductions: entryTotalDeductions,
    };

    const entry = await EmployeePayrollEntryModel.create({
      payrollRunId: run._id,
      employeeId: employee._id,
      salaryStructureId: salary._id,
      salarySnapshot: {
        basic: salary.components.basic,
        hra: salary.components.hra,
        specialAllowance: salary.components.specialAllowance,
        otherEarnings: otherEarningsTotal,
        grossMonthly: grossEarnings,
      },
      attendanceSnapshot: {
        period: run.period,
        totalDays,
        presentDays,
        absentDays,
        halfDays,
        weeklyOffDays,
        holidayDays,
        onLeaveDays,
      },
      leaveSnapshot: {
        earnedLeaveOpening: 0,
        earnedLeaveAccrued: 0,
        earnedLeaveUsed: 0,
        earnedLeaveClosing: 0,
        earnedLeaveEncashed: 0,
      },
      earnings,
      deductions,
      adjustments: [],
      netPayable,
      payslipStatus: 'Not Generated',
      paymentStatus: 'Unpaid',
      calculationLog: `Gross: ₹${(grossEarnings / 100).toFixed(2)}, LOP: ${lopDays} days (₹${(lopDeduction / 100).toFixed(2)}), Net: ₹${(netPayable / 100).toFixed(2)}`,
    });

    entries.push(entry);
    totalGross += grossEarnings;
    totalDeductions += entryTotalDeductions;
    totalNet += netPayable;
  }

  await PayrollRunModel.updateOne(
    { _id: run._id },
    {
      status: 'Calculated',
      calculatedAt: new Date(),
      totalGrossPaise: totalGross,
      totalDeductionsPaise: totalDeductions,
      totalNetPaise: totalNet,
      employeeCount: entries.length,
      summary: {
        employeesEligible: employeesWithSalary.length,
        employeesProcessed: entries.length,
        employeesWithLOP,
        totalLOPDays,
        totalEarnedLeaveDays,
      },
    }
  );

  await PayrollAuditLogModel.create({
    entity: 'PayrollRun',
    entityId: run._id,
    action: 'CALCULATE',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Calculated payroll for ${entries.length} employees`,
    reason: 'Payroll calculation completed',
  });

  return { run, entries };
}

export async function getPayrollRunDetails(runId: string) {
  const run = await PayrollRunModel.findById(runId).lean();
  if (!run) {
    throw new NotFoundError('Payroll run not found');
  }

  const entries = await EmployeePayrollEntryModel.find({ payrollRunId: runId })
    .populate('employeeId', 'fullName employeeCode department designation')
    .lean();

  return { run, entries };
}

export async function approvePayrollRun(runId: string, actor: AuthActorContext) {
  const run = await PayrollRunModel.findById(runId);
  if (!run) {
    throw new NotFoundError('Payroll run not found');
  }

  if (run.status !== 'Calculated' && run.status !== 'HR Reviewed') {
    throw new ValidationError(`Cannot approve payroll in ${run.status} status`);
  }

  await PayrollRunModel.updateOne(
    { _id: run._id },
    {
      status: 'Approved',
      approvedBy: new Types.ObjectId(actor.userId),
      approvedAt: new Date(),
    }
  );

  await PayrollAuditLogModel.create({
    entity: 'PayrollRun',
    entityId: run._id,
    action: 'APPROVE',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Payroll approved for period ${run.period}`,
    reason: 'Payroll approval completed',
  });

  return run;
}

export async function publishPayrollRun(runId: string, actor: AuthActorContext) {
  const run = await PayrollRunModel.findById(runId);
  if (!run) {
    throw new NotFoundError('Payroll run not found');
  }

  if (run.status !== 'Approved') {
    throw new ValidationError(`Cannot publish payroll in ${run.status} status`);
  }

  await PayrollRunModel.updateOne(
    { _id: run._id },
    {
      status: 'Published',
      publishedBy: new Types.ObjectId(actor.userId),
      publishedAt: new Date(),
    }
  );

  await EmployeePayrollEntryModel.updateMany(
    { payrollRunId: run._id },
    { payslipStatus: 'Generated' }
  );

  await PayrollAuditLogModel.create({
    entity: 'PayrollRun',
    entityId: run._id,
    action: 'PUBLISH',
    actorId: new Types.ObjectId(actor.userId),
    actorName: actor.fullName,
    actorRole: actor.role,
    changes: `Payslips published for period ${run.period}`,
    reason: 'Payslip publication completed',
  });

  return run;
}

export async function getEmployeePayrollEntry(entryId: string, actor: AuthActorContext) {
  const entry = await EmployeePayrollEntryModel.findById(entryId)
    .populate('payrollRunId')
    .populate('employeeId', 'fullName employeeCode department designation')
    .lean();

  if (!entry) {
    throw new NotFoundError('Payroll entry not found');
  }

  // Employees can only view their own published entries
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    if (entry.employeeId._id.toString() !== actor.employeeId) {
      throw new PermissionDeniedError('You can only view your own payroll data');
    }
    if (entry.payslipStatus !== 'Generated') {
      throw new PermissionDeniedError('Payslip has not been published yet');
    }
  }

  return entry;
}

export async function getMyPayrollHistory(employeeId: string) {
  const entries = await EmployeePayrollEntryModel.find({ employeeId })
    .populate('payrollRunId')
    .sort({ createdAt: -1 })
    .lean();

  return entries.filter((e) => e.payslipStatus === 'Generated');
}

export async function getPayrollRunsList(period?: string) {
  const query: any = {};
  if (period) {
    query.period = period;
  }

  const runs = await PayrollRunModel.find(query)
    .sort({ period: -1 })
    .lean();

  return runs;
}
