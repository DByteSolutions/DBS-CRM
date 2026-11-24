/**
 * Dream Byte Solutions — HR Selectors & Calculation Layer
 * Phase 2 — Step 2.13 Employee HR Records & Confidential Documents Frontend UI
 *
 * Implements accurate active-employee classification (employees on approved leave are active!),
 * document verification counts, and expiry thresholds in Asia/Kolkata IST.
 */

import {
  EmployeeHRRecord,
  HRDocumentRecord,
  HRKpiSummary,
  EmploymentStatus,
  HRDocumentStatus,
} from '@/types/hr';
import { getNowInIST, formatDateToYMD } from './reportDateUtils';

/**
 * Calculates high-level HR KPIs
 */
export function deriveHRKpis(
  hrRecords: EmployeeHRRecord[],
  documents: HRDocumentRecord[]
): HRKpiSummary {
  const todayStr = formatDateToYMD(getNowInIST());
  const now = getNowInIST();

  // 60-day threshold for expiring soon
  const future60 = new Date(now);
  future60.setDate(future60.getDate() + 60);
  const future60Str = formatDateToYMD(future60);

  const totalRecords = hrRecords.length;

  // Active employees: includes Probation, Active, and Notice Period!
  // Crucial: Employees on approved leave are actively employed.
  const activeEmployees = hrRecords.filter(
    (r) => r.employmentStatus !== 'Exited' && r.employmentStatus !== 'Inactive'
  ).length;

  const inProbation = hrRecords.filter((r) => r.employmentStatus === 'Probation').length;
  const inNoticePeriod = hrRecords.filter((r) => r.employmentStatus === 'Notice Period').length;

  const pendingDocumentReviews = documents.filter(
    (d) => d.verificationStatus === 'Pending Review'
  ).length;

  const documentsExpiringSoon = documents.filter(
    (d) =>
      d.expiryDate &&
      d.expiryDate >= todayStr &&
      d.expiryDate <= future60Str &&
      d.verificationStatus !== 'Rejected'
  ).length;

  return {
    totalRecords,
    activeEmployees,
    inProbation,
    inNoticePeriod,
    pendingDocumentReviews,
    documentsExpiringSoon,
  };
}

/**
 * Visual badge styling for Employment Status
 */
export function getEmploymentStatusBadge(status: EmploymentStatus): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Active':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    case 'Probation':
      return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
    case 'Notice Period':
      return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' };
    case 'Inactive':
      return { bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200' };
    case 'Exited':
      return { bg: 'bg-slate-200', text: 'text-slate-800', border: 'border-slate-300' };
  }
}

/**
 * Visual badge styling for HR Document Status
 */
export function getDocumentStatusBadge(status: HRDocumentStatus): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Verified':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    case 'Pending Review':
      return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
    case 'Not Provided':
      return { bg: 'bg-slate-100', text: 'text-slate-500', border: 'border-slate-200' };
    case 'Rejected':
      return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' };
    case 'Expired':
      return { bg: 'bg-rose-100', text: 'text-rose-800', border: 'border-rose-300' };
  }
}
