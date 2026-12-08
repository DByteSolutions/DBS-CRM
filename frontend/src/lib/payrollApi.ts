import { apiRequest } from './apiClient';

export interface SalaryComponents {
  basic: number;
  hra: number;
  specialAllowance: number;
  otherEarnings: Array<{ name: string; amount: number; isTaxable: boolean }>;
  otherDeductions: Array<{ name: string; amount: number; type: 'recurring' | 'one-time' }>;
}

export interface SalaryStructure {
  _id: string;
  employeeId: string;
  salaryType: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo?: string;
  isCurrent: boolean;
  components: SalaryComponents;
  grossMonthlyPaise: number;
  grossAnnualPaise: number;
  notes?: string;
  version: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollPolicy {
  _id: string;
  policyVersion: number;
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
  payrollFrequency: string;
  businessTimezone: string;
  payrollCutoff: string;
  preferredPayoutDay: number;
  lopCalculationBasis: string;
  lopDeductionBase: string;
  paidLeavePolicy: {
    earnedLeaveEligible: boolean;
    accrualPerMonth: number;
    maxAccrual: number;
    carryForward: boolean;
    maxCarryForward: number;
    eligibleLeaveTypes: string[];
  };
  roundingPolicy: {
    currency: string;
    method: string;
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
    method: string;
  };
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollRun {
  _id: string;
  period: string;
  status: 'Draft' | 'Calculated' | 'HR Reviewed' | 'Approved' | 'Published';
  policyVersion: number;
  calculatedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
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
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeePayrollEntry {
  _id: string;
  payrollRunId: string;
  employeeId: string;
  salaryStructureId: string;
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
    approvedBy: string;
    approvedAt: string;
  }>;
  netPayable: number;
  payslipStatus: 'Not Generated' | 'Generated' | 'Sent';
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid';
  paymentDate?: string;
  paymentReference?: string;
  calculationLog: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewedNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export const payrollApi = {
  // Salary Structure
  createSalaryStructure: (employeeId: string, data: { components: SalaryComponents; effectiveFrom: string }) =>
    apiRequest<SalaryStructure>(`/payroll/employees/${employeeId}/salary`, {
      method: 'POST',
      body: data,
    }),

  getEmployeeSalary: (employeeId: string) =>
    apiRequest<SalaryStructure>(`/payroll/employees/${employeeId}/salary`),

  getSalaryHistory: (employeeId: string) =>
    apiRequest<SalaryStructure[]>(`/payroll/employees/${employeeId}/salary/history`),

  // Payroll Policy
  createOrUpdatePayrollPolicy: (policyData: Partial<PayrollPolicy>) =>
    apiRequest<PayrollPolicy>('/payroll/rules', {
      method: 'POST',
      body: policyData,
    }),

  getActivePayrollPolicy: () =>
    apiRequest<PayrollPolicy>('/payroll/rules'),

  // Payroll Runs
  createPayrollRun: (period: string) =>
    apiRequest<PayrollRun>('/payroll/runs', {
      method: 'POST',
      body: { period },
    }),

  calculatePayrollRun: (runId: string) =>
    apiRequest<{ run: PayrollRun; entries: EmployeePayrollEntry[] }>(`/payroll/runs/${runId}/calculate`, {
      method: 'POST',
    }),

  getPayrollRuns: (period?: string) =>
    apiRequest<PayrollRun[]>(period ? `/payroll/runs?period=${period}` : '/payroll/runs'),

  getPayrollRunDetails: (runId: string) =>
    apiRequest<{ run: PayrollRun; entries: EmployeePayrollEntry[] }>(`/payroll/runs/${runId}`),

  approvePayrollRun: (runId: string) =>
    apiRequest<PayrollRun>(`/payroll/runs/${runId}/approve`, {
      method: 'POST',
    }),

  publishPayrollRun: (runId: string) =>
    apiRequest<PayrollRun>(`/payroll/runs/${runId}/publish`, {
      method: 'POST',
    }),

  // Employee Payroll Entry
  getEmployeePayrollEntry: (entryId: string) =>
    apiRequest<EmployeePayrollEntry>(`/payroll/entries/${entryId}`),

  // Employee Self-Service
  getMyPayrollHistory: () =>
    apiRequest<EmployeePayrollEntry[]>('/payroll/me'),
};
