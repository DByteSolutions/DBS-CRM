/**
 * Dream Byte Solutions — Attendance Evaluation Engine & Selectors
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 *
 * Implements employee lifecycle eligibility, daily/monthly KPI derivations,
 * documented attendance rate calculation, and formula-injection-safe CSV exports.
 */

import {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceHoliday,
  AttendanceSchedule,
  AttendanceKpiSummary,
  AttendanceMonthlySummary,
  AttendanceDepartmentSummary,
} from '@/types/attendance';
import { Employee } from '@/types/team';
import { EmployeeHRRecord } from '@/types/hr';
import {
  isWeeklyOffDate,
  getHolidayForDate,
  isScheduledWorkingDay,
  getDaysInMonth,
} from './attendanceDateUtils';

/**
 * Check if an employee is eligible to have attendance marked for a given date
 * Rules:
 * 1. Date must be on or after joining date.
 * 2. If employee has exited, date must be on or before exit date.
 * 3. Historical attendance for exited employees remains visible for past dates.
 */
export function isEmployeeEligibleForDate(
  employee: Employee,
  hrRecord?: EmployeeHRRecord,
  dateStr?: string
): { eligible: boolean; reason?: string } {
  if (!dateStr) return { eligible: true };

  // Joining date check (HR record uses ISO dateOfJoining; Employee may have joinDate)
  const joiningDate = hrRecord?.dateOfJoining || employee.joinDate;
  if (joiningDate && dateStr < joiningDate) {
    return {
      eligible: false,
      reason: `Date precedes employee joining date (${joiningDate}).`,
    };
  }

  // Exit date check
  const exitDate = (hrRecord as { exitDate?: string; resignationDate?: string } | undefined)?.exitDate ||
    (hrRecord as { exitDate?: string; resignationDate?: string } | undefined)?.resignationDate;
  const isExited =
    hrRecord?.employmentStatus === 'Exited' ||
    hrRecord?.employmentStatus === 'Inactive';

  if (exitDate && isExited && dateStr > exitDate) {
    return {
      eligible: false,
      reason: `Date succeeds employee exit/relieving date (${exitDate}).`,
    };
  }

  return { eligible: true };
}

/**
 * Derive 6 dynamic KPI cards + secondary metrics for the selected date
 * Critical invariant: An unrecorded employee on a working day has status 'Not Marked', never 'Absent'.
 */
export function deriveDailyAttendanceKpis(
  records: AttendanceRecord[],
  employees: Employee[],
  hrRecords: EmployeeHRRecord[],
  selectedDate: string,
  holidays: AttendanceHoliday[],
  schedule: AttendanceSchedule
): AttendanceKpiSummary {
  const isHoliday = Boolean(getHolidayForDate(selectedDate, holidays));
  const isWeeklyOff = isWeeklyOffDate(selectedDate, schedule.weeklyOffDays);
  const isWorkingDay = isScheduledWorkingDay(selectedDate, holidays, schedule.weeklyOffDays);

  // Eligible employees for this date
  const eligibleEmployees = employees.filter((emp) => {
    const hr = hrRecords.find((h) => h.employeeId === emp.id);
    return isEmployeeEligibleForDate(emp, hr, selectedDate).eligible;
  });

  const totalEligible = eligibleEmployees.length;
  const dailyRecordsMap = new Map(
    records.filter((r) => r.date === selectedDate).map((r) => [r.employeeId, r])
  );

  let presentCount = 0;
  let absentCount = 0;
  let halfDayCount = 0;
  let leaveCount = 0;
  let notMarkedCount = 0;
  let weeklyOffCount = 0;
  let holidayCount = 0;
  let lateArrivalCount = 0;

  eligibleEmployees.forEach((emp) => {
    const rec = dailyRecordsMap.get(emp.id);

    if (rec) {
      switch (rec.status) {
        case 'Present':
          presentCount++;
          if (rec.isLateArrival) lateArrivalCount++;
          break;
        case 'Absent':
          absentCount++;
          break;
        case 'Half Day':
          halfDayCount++;
          if (rec.isLateArrival) lateArrivalCount++;
          break;
        case 'On Leave':
          leaveCount++;
          break;
        case 'Weekly Off':
          weeklyOffCount++;
          break;
        case 'Holiday':
          holidayCount++;
          break;
        case 'Not Marked':
        default:
          if (isHoliday) {
            holidayCount++;
          } else if (isWeeklyOff) {
            weeklyOffCount++;
          } else {
            notMarkedCount++;
          }
          break;
      }
    } else {
      // No explicit record exists yet
      if (isHoliday) {
        holidayCount++;
      } else if (isWeeklyOff) {
        weeklyOffCount++;
      } else {
        notMarkedCount++; // Invariant: Not marked, NOT absent
      }
    }
  });

  // Completion percentage of marked records on scheduled working days
  const scheduledHeadcount = isWorkingDay ? totalEligible : 0;
  const markedHeadcount = presentCount + absentCount + halfDayCount + leaveCount;
  const completionPercentage =
    scheduledHeadcount > 0
      ? Math.round((markedHeadcount / scheduledHeadcount) * 100)
      : 100;

  return {
    totalEligibleEmployees: totalEligible,
    presentCount,
    absentCount,
    halfDayCount,
    leaveCount,
    notMarkedCount,
    weeklyOffCount,
    holidayCount,
    lateArrivalCount,
    completionPercentage,
  };
}

/**
 * Calculate Documented Attendance Rate
 * Formula: ((Present Days + 0.5 * Half Days) / Total Scheduled Working Days) * 100
 * Non-working days (Weekly Offs, Holidays) and Not Marked days are excluded from the denominator.
 */
export function calculateAttendanceRate(
  presentDays: number,
  halfDays: number,
  totalScheduledWorkingDays: number
): number {
  if (totalScheduledWorkingDays <= 0) return 0;
  const effectivePresent = presentDays + 0.5 * halfDays;
  const rate = (effectivePresent / totalScheduledWorkingDays) * 100;
  return Math.min(100, Math.max(0, Math.round(rate * 10) / 10)); // Rounded to 1 decimal place
}

/**
 * Generate monthly attendance summary for all eligible employees
 */
export function deriveMonthlyAttendanceSummaries(
  records: AttendanceRecord[],
  employees: Employee[],
  hrRecords: EmployeeHRRecord[],
  monthStr: string, // YYYY-MM
  holidays: AttendanceHoliday[],
  schedule: AttendanceSchedule
): AttendanceMonthlySummary[] {
  const daysInMonth = getDaysInMonth(monthStr);
  const totalCalendarDays = daysInMonth.length;

  return employees.map((emp) => {
    const hr = hrRecords.find((h) => h.employeeId === emp.id);

    let totalScheduledWorkingDays = 0;
    let presentDays = 0;
    let absentDays = 0;
    let halfDays = 0;
    let leaveDays = 0;
    let weeklyOffDays = 0;
    let holidaysCount = 0;
    let notMarkedDays = 0;
    let lateArrivals = 0;

    daysInMonth.forEach((dateStr) => {
      const eligibility = isEmployeeEligibleForDate(emp, hr, dateStr);
      if (!eligibility.eligible) {
        return; // Skip ineligible dates
      }

      const isHoliday = Boolean(getHolidayForDate(dateStr, holidays));
      const isWeeklyOff = isWeeklyOffDate(dateStr, schedule.weeklyOffDays);
      const isWorkingDay = isScheduledWorkingDay(dateStr, holidays, schedule.weeklyOffDays);

      if (isWorkingDay) {
        totalScheduledWorkingDays++;
      }

      const rec = records.find((r) => r.employeeId === emp.id && r.date === dateStr);

      if (rec) {
        switch (rec.status) {
          case 'Present':
            presentDays++;
            if (rec.isLateArrival) lateArrivals++;
            break;
          case 'Absent':
            absentDays++;
            break;
          case 'Half Day':
            halfDays++;
            if (rec.isLateArrival) lateArrivals++;
            break;
          case 'On Leave':
            leaveDays++;
            break;
          case 'Weekly Off':
            weeklyOffDays++;
            break;
          case 'Holiday':
            holidaysCount++;
            break;
          case 'Not Marked':
          default:
            if (isHoliday) {
              holidaysCount++;
            } else if (isWeeklyOff) {
              weeklyOffDays++;
            } else {
              notMarkedDays++;
            }
            break;
        }
      } else {
        if (isHoliday) {
          holidaysCount++;
        } else if (isWeeklyOff) {
          weeklyOffDays++;
        } else {
          notMarkedDays++;
        }
      }
    });

    const attendanceRate = calculateAttendanceRate(
      presentDays,
      halfDays,
      totalScheduledWorkingDays
    );

    return {
      employeeId: emp.id,
      employeeName: emp.fullName,
      department: emp.department,
      month: monthStr,
      totalCalendarDays,
      totalScheduledWorkingDays,
      presentDays,
      absentDays,
      halfDays,
      leaveDays,
      weeklyOffDays,
      holidays: holidaysCount,
      notMarkedDays,
      lateArrivals,
      attendanceRate,
    };
  });
}

/**
 * Generate department-wise attendance summary
 */
export function deriveDepartmentAttendanceSummaries(
  monthlySummaries: AttendanceMonthlySummary[]
): AttendanceDepartmentSummary[] {
  const deptMap = new Map<string, AttendanceMonthlySummary[]>();

  monthlySummaries.forEach((s) => {
    const list = deptMap.get(s.department) || [];
    list.push(s);
    deptMap.set(s.department, list);
  });

  const results: AttendanceDepartmentSummary[] = [];

  deptMap.forEach((summaries, deptName) => {
    const count = summaries.length;
    const presentCount = summaries.reduce((acc, s) => acc + s.presentDays, 0);
    const absentCount = summaries.reduce((acc, s) => acc + s.absentDays, 0);
    const halfDayCount = summaries.reduce((acc, s) => acc + s.halfDays, 0);
    const leaveCount = summaries.reduce((acc, s) => acc + s.leaveDays, 0);
    const notMarkedCount = summaries.reduce((acc, s) => acc + s.notMarkedDays, 0);
    const avgRate =
      count > 0
        ? Math.round(
            (summaries.reduce((acc, s) => acc + s.attendanceRate, 0) / count) * 10
          ) / 10
        : 0;

    results.push({
      department: deptName,
      employeeCount: count,
      presentCount,
      absentCount,
      halfDayCount,
      leaveCount,
      notMarkedCount,
      averageAttendanceRate: avgRate,
    });
  });

  return results;
}

/**
 * Formula-Injection-Safe CSV Sanitizer
 * Mitigates Excel/Sheets formula injection attacks by escaping initial chars (=, +, -, @, tab, CR)
 */
function sanitizeCSVCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '""';
  let str = String(value);

  // If cell starts with formula characters, prefix with single quote
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escape inner quotes
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generate Authorized CSV Export
 * Strictly excludes: compensation, confidential HR notes, Aadhaar, PAN, and document metadata.
 */
export function generateAttendanceCSV(
  type: 'daily' | 'monthly' | 'history' | 'department',
  data: {
    dailyRecords?: AttendanceRecord[];
    monthlySummaries?: AttendanceMonthlySummary[];
    departmentSummaries?: AttendanceDepartmentSummary[];
    employeeHistory?: { employee: Employee; records: AttendanceRecord[] };
    dateOrMonth?: string;
  }
): string {
  const disclaimerHeader = [
    '# Dream Byte Solutions CRM — Frontend Demonstration Attendance Dataset',
    '# Confidential Internal Use Only — Generated under Authorized Role Governance',
    `# Export Date (IST): ${new Date().toISOString()}`,
    '',
  ].join('\n');

  if (type === 'daily' && data.dailyRecords) {
    const headers = [
      'Record ID',
      'Employee ID',
      'Employee Name',
      'Department',
      'Designation',
      'Date',
      'Attendance Status',
      'Check-In Time',
      'Check-Out Time',
      'Work Duration (Mins)',
      'Late Arrival',
      'Work Arrangement',
      'Remarks',
      'Marked By',
    ];

    const rows = data.dailyRecords.map((r) => [
      sanitizeCSVCell(r.id),
      sanitizeCSVCell(r.employeeId),
      sanitizeCSVCell(r.employeeName),
      sanitizeCSVCell(r.department),
      sanitizeCSVCell(r.designation),
      sanitizeCSVCell(r.date),
      sanitizeCSVCell(r.status),
      sanitizeCSVCell(r.checkInTime || '—'),
      sanitizeCSVCell(r.checkOutTime || '—'),
      sanitizeCSVCell(r.workDurationMinutes ?? '—'),
      sanitizeCSVCell(r.isLateArrival ? 'Yes' : 'No'),
      sanitizeCSVCell(r.workArrangement || 'In Office'),
      sanitizeCSVCell(r.remarks || '—'),
      sanitizeCSVCell(r.markedBy),
    ]);

    return (
      disclaimerHeader +
      headers.join(',') +
      '\n' +
      rows.map((row) => row.join(',')).join('\n')
    );
  }

  if (type === 'monthly' && data.monthlySummaries) {
    const headers = [
      'Employee ID',
      'Employee Name',
      'Department',
      'Month',
      'Scheduled Working Days',
      'Present Days',
      'Absent Days',
      'Half Days',
      'Leave Days',
      'Weekly Off Days',
      'Holidays',
      'Not Marked Days',
      'Late Arrivals',
      'Attendance Rate (%)',
    ];

    const rows = data.monthlySummaries.map((s) => [
      sanitizeCSVCell(s.employeeId),
      sanitizeCSVCell(s.employeeName),
      sanitizeCSVCell(s.department),
      sanitizeCSVCell(s.month),
      sanitizeCSVCell(s.totalScheduledWorkingDays),
      sanitizeCSVCell(s.presentDays),
      sanitizeCSVCell(s.absentDays),
      sanitizeCSVCell(s.halfDays),
      sanitizeCSVCell(s.leaveDays),
      sanitizeCSVCell(s.weeklyOffDays),
      sanitizeCSVCell(s.holidays),
      sanitizeCSVCell(s.notMarkedDays),
      sanitizeCSVCell(s.lateArrivals),
      sanitizeCSVCell(s.attendanceRate),
    ]);

    return (
      disclaimerHeader +
      headers.join(',') +
      '\n' +
      rows.map((row) => row.join(',')).join('\n')
    );
  }

  if (type === 'department' && data.departmentSummaries) {
    const headers = [
      'Department',
      'Staff Count',
      'Present Count',
      'Absent Count',
      'Half Day Count',
      'Leave Count',
      'Not Marked Count',
      'Average Attendance Rate (%)',
    ];

    const rows = data.departmentSummaries.map((d) => [
      sanitizeCSVCell(d.department),
      sanitizeCSVCell(d.employeeCount),
      sanitizeCSVCell(d.presentCount),
      sanitizeCSVCell(d.absentCount),
      sanitizeCSVCell(d.halfDayCount),
      sanitizeCSVCell(d.leaveCount),
      sanitizeCSVCell(d.notMarkedCount),
      sanitizeCSVCell(d.averageAttendanceRate),
    ]);

    return (
      disclaimerHeader +
      headers.join(',') +
      '\n' +
      rows.map((row) => row.join(',')).join('\n')
    );
  }

  return disclaimerHeader + 'No records available for export.';
}
