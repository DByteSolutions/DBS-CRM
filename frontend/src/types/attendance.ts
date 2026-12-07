/**
 * Dream Byte Solutions — Employee Attendance Management Types
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Half Day'
  | 'On Leave'
  | 'Weekly Off'
  | 'Holiday'
  | 'Not Marked';

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'Present',
  'Absent',
  'Half Day',
  'On Leave',
  'Weekly Off',
  'Holiday',
  'Not Marked',
] as const;

export type AttendanceCode = 'P' | 'A' | 'HD' | 'L' | 'WO' | 'H' | '—';

export const STATUS_TO_CODE: Record<AttendanceStatus, AttendanceCode> = {
  Present: 'P',
  Absent: 'A',
  'Half Day': 'HD',
  'On Leave': 'L',
  'Weekly Off': 'WO',
  Holiday: 'H',
  'Not Marked': '—',
};

export const CODE_TO_STATUS: Record<AttendanceCode, AttendanceStatus> = {
  P: 'Present',
  A: 'Absent',
  HD: 'Half Day',
  L: 'On Leave',
  WO: 'Weekly Off',
  H: 'Holiday',
  '—': 'Not Marked',
};

export type AttendanceWorkArrangement =
  | 'In Office'
  | 'Work From Home'
  | 'Client Site';

export interface AttendanceRecord {
  id: string; // Format: att-${employeeId}-${date}
  employeeId: string; // Canonical e.g. 'emp-aditya'
  employeeName: string;
  department: string;
  designation: string;
  date: string; // YYYY-MM-DD (India local date)
  status: AttendanceStatus;
  checkInTime?: string; // HH:mm (24-hour manual input, e.g. '09:30')
  checkOutTime?: string; // HH:mm (24-hour manual input, e.g. '18:30')
  workDurationMinutes?: number; // Calculated duration if both valid
  isLateArrival?: boolean;
  isEarlyDeparture?: boolean;
  workArrangement?: AttendanceWorkArrangement;
  checkInVerificationMethod?: 'STANDARD_LOGIN' | 'OFFICE_NETWORK' | null;
  verifiedOfficeNetworkName?: string | null;
  remarks?: string;
  markedBy: string; // Actor who recorded attendance
  markedAt: string; // Timestamp ISO / IST
  isFinalized: boolean; // Finalized records require explicit correction
  correctionCount: number;
}

export interface AttendanceCorrectionEvent {
  id: string;
  recordId: string;
  employeeId: string;
  employeeName: string;
  attendanceDate: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  previousCheckIn?: string;
  newCheckIn?: string;
  previousCheckOut?: string;
  newCheckOut?: string;
  correctionReason: string;
  correctedBy: string;
  timestamp: string; // ISO / IST
}

export interface AttendanceHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  description?: string;
  isMandatory: boolean;
}

export interface AttendanceSchedule {
  weeklyOffDays: number[]; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday (Default: [0] for Sunday only in 6-day Mon-Sat work week)
  standardCheckIn: string; // '09:30'
  standardCheckOut: string; // '18:30'
  lateThresholdMinutes: number; // 15 mins after standard check-in
  halfDayThresholdMinutes: number; // 240 mins (4 hours)
  fullDayThresholdMinutes: number; // 480 mins (8 hours)
}

export interface AttendanceKpiSummary {
  totalEligibleEmployees: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  leaveCount: number;
  notMarkedCount: number;
  weeklyOffCount: number;
  holidayCount: number;
  lateArrivalCount: number;
  completionPercentage: number;
}

export interface AttendanceMonthlySummary {
  employeeId: string;
  employeeName: string;
  department: string;
  month: string; // YYYY-MM
  totalCalendarDays: number;
  totalScheduledWorkingDays: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  weeklyOffDays: number;
  holidays: number;
  notMarkedDays: number;
  lateArrivals: number;
  attendanceRate: number; // Documented formula percentage
}

export interface AttendanceDepartmentSummary {
  department: string;
  employeeCount: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  leaveCount: number;
  notMarkedCount: number;
  averageAttendanceRate: number;
}

export interface AttendanceFilterState {
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  department: string; // 'All' or specific department
  status: string; // 'All' or specific AttendanceStatus
  searchQuery: string;
}
