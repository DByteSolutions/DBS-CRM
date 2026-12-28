import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest } from './apiClient';

export type DailyAttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Late'
  | 'On Leave'
  | 'Not Marked'
  | 'Half Day'
  | 'Weekly Off'
  | 'Holiday';

export interface DailyAttendanceSummary {
  totalEmployees: number;
  present: number;
  absent: number;
  late: number;
  onLeave: number;
  notMarked: number;
  halfDay: number;
  nonWorking: number;
}

export interface DailyAttendanceRow {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  initials: string;
  department: string;
  designation: string;
  team: { id: string; name: string; code: string } | null;
  shift: {
    name: string;
    start: string;
    end: string;
    graceMinutes: number;
    breakMinutes?: number;
  };
  isNonWorkingDay: boolean;
  attendanceDate: string;
  recordId: string | null;
  primaryStatus: DailyAttendanceStatus;
  rawStatus: string | null;
  statusOverride?: string | null;
  isLateArrival: boolean;
  checkInTime: string | null;
  checkOutTime: string | null;
  workDurationMinutes: number | null;
  elapsedMinutes?: number | null;
  unpaidBreakMinutes?: number | null;
  netWorkMinutes?: number | null;
  workArrangement: 'In Office' | 'Work From Home' | 'Field Work';
  checkInVerificationMethod?: 'STANDARD_LOGIN' | 'OFFICE_NETWORK' | null;
  verifiedOfficeNetworkName?: string | null;
  networkVerifiedAt?: string | null;
  exceptionCodes?: string[];
  remarks: string;
  isFinalized: boolean;
  correctionCount: number;
}

export interface DailyAttendanceResponse {
  date: string;
  isHoliday: boolean;
  summary: DailyAttendanceSummary;
  items: DailyAttendanceRow[];
  pagination: PaginationMeta;
}

export interface MonthlyRegisterEmployeeRow {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
  initials: string;
  days: Record<number, { status: string; code: string }>;
  totals: {
    present: number;
    absent: number;
    late: number;
    onLeave: number;
    notMarked: number;
    nonWorking: number;
    totalMinutes: number;
  };
}

export interface MonthlyRegisterResponse {
  month: string;
  daysInMonth: number;
  items: MonthlyRegisterEmployeeRow[];
  pagination: PaginationMeta;
}

export interface MyAttendanceResponse {
  employeeId: string;
  today: string;
  month: string;
  schedule: {
    shiftName: string;
    workdayStart: string;
    workdayEnd: string;
    lateGraceMinutes: number;
    breakDurationMinutes: number;
  };
  todayRecord: {
    status: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    workDurationMinutes: number | null;
    workArrangement: string;
    elapsedMinutes?: number | null;
    unpaidBreakMinutes?: number | null;
    netWorkMinutes?: number | null;
  } | null;
  summary: {
    present: number;
    absent: number;
    late: number;
    onLeave: number;
    totalMinutes: number;
  };
  history: Array<{
    id: string;
    attendanceDate: string;
    status: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    workDurationMinutes: number | null;
    workArrangement: string;
    remarks: string;
    elapsedMinutes?: number | null;
    unpaidBreakMinutes?: number | null;
    netWorkMinutes?: number | null;
  }>;
  corrections: Array<{
    id: string;
    attendanceDate: string;
    previousStatus: string;
    newStatus: string;
    correctionReason: string;
    createdAt: string;
  }>;
}

export interface AttendanceCorrectionItem {
  id: string;
  attendanceDate: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  employeeInitials: string;
  previousStatus: string;
  newStatus: string;
  previousCheckIn: string | null;
  newCheckIn: string | null;
  previousCheckOut: string | null;
  newCheckOut: string | null;
  previousWorkArrangement?: string | null;
  newWorkArrangement?: string | null;
  correctionReason: string;
  correctedByName: string;
  createdAt: string;
}

export async function fetchDailyAttendance(params?: {
  date?: string;
  department?: string;
  teamId?: string;
  status?: string;
  search?: string;
  hasCheckIn?: 'true' | 'false';
  missingCheckOut?: 'true' | 'false';
  page?: number;
  limit?: number;
}): Promise<DailyAttendanceResponse> {
  const qs = new URLSearchParams();
  if (params?.date) qs.set('date', params.date);
  if (params?.department) qs.set('department', params.department);
  if (params?.teamId) qs.set('teamId', params.teamId);
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.hasCheckIn) qs.set('hasCheckIn', params.hasCheckIn);
  if (params?.missingCheckOut) qs.set('missingCheckOut', params.missingCheckOut);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return apiRequest<DailyAttendanceResponse>(
    query ? `/attendance/daily?${query}` : '/attendance/daily',
    { method: 'GET' }
  );
}

export async function fetchAllDailyAttendance(params?: {
  date?: string;
  department?: string;
  teamId?: string;
  status?: string;
  search?: string;
  hasCheckIn?: 'true' | 'false';
  missingCheckOut?: 'true' | 'false';
}): Promise<DailyAttendanceRow[]> {
  const pageLimit = 100;
  const all: DailyAttendanceRow[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetchDailyAttendance({ ...params, page, limit: pageLimit });
    all.push(...res.items);
    totalPages = res.pagination?.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages);
  return all;
}

export async function fetchMonthlyAttendance(params?: {
  month?: string;
  department?: string;
  teamId?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<MonthlyRegisterResponse> {
  const qs = new URLSearchParams();
  if (params?.month) qs.set('month', params.month);
  if (params?.department) qs.set('department', params.department);
  if (params?.teamId) qs.set('teamId', params.teamId);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return apiRequest<MonthlyRegisterResponse>(
    query ? `/attendance/monthly?${query}` : '/attendance/monthly',
    { method: 'GET' }
  );
}

export async function fetchMyAttendance(month?: string): Promise<MyAttendanceResponse> {
  const qs = month ? `?month=${encodeURIComponent(month)}` : '';
  return apiRequest<MyAttendanceResponse>(`/attendance/me${qs}`, { method: 'GET' });
}

export async function fetchAttendanceCorrections(params?: {
  startDate?: string;
  endDate?: string;
  employeeId?: string;
  department?: string;
  teamId?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: AttendanceCorrectionItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.startDate) qs.set('startDate', params.startDate);
  if (params?.endDate) qs.set('endDate', params.endDate);
  if (params?.employeeId) qs.set('employeeId', params.employeeId);
  if (params?.department) qs.set('department', params.department);
  if (params?.teamId) qs.set('teamId', params.teamId);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5001/api/v1'
  ).replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}${query ? `/attendance/corrections?${query}` : '/attendance/corrections'}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load attendance corrections.');
  }
  return {
    items: payload?.data?.items ?? payload?.data ?? [],
    pagination: payload?.meta?.pagination ?? {
      page: 1,
      limit: 20,
      totalCount: 0,
      totalPages: 1,
    },
  };
}

export async function markEmployeeAttendance(payload: {
  employeeId: string;
  attendanceDate: string;
  status: string;
  checkInTime?: string;
  checkOutTime?: string;
  workArrangement?: 'In Office' | 'Work From Home' | 'Field Work';
  remarks?: string;
}) {
  return apiRequest<{ record: unknown }>('/attendance/mark', {
    method: 'POST',
    body: payload,
  });
}

export async function bulkMarkEmployeeAttendance(payload: {
  employeeIds: string[];
  attendanceDate: string;
  status: string;
  checkInTime?: string;
  checkOutTime?: string;
  workArrangement?: 'In Office' | 'Work From Home' | 'Field Work';
  remarks?: string;
}) {
  return apiRequest<{ marked: number; failed: Array<{ employeeId: string; reason: string }> }>(
    '/attendance/bulk-mark',
    { method: 'POST', body: payload }
  );
}

export async function correctEmployeeAttendance(payload: {
  employeeId: string;
  attendanceDate: string;
  newStatus: string;
  newCheckIn?: string;
  newCheckOut?: string;
  workArrangement?: 'In Office' | 'Work From Home' | 'Field Work';
  correctionReason: string;
}) {
  return apiRequest<{ record: unknown; correction: unknown }>('/attendance/correct', {
    method: 'POST',
    body: payload,
  });
}

// ─── Personal attendance (self-service) ──────────────────────────────────────

export interface TodayAttendanceData {
  attendanceDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  workMode: string;
  attendanceStatus: string;
  finalizationState: string;
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  isFinalized: boolean;
  workDurationMinutes: number | null;
  exceptionCodes: string[];
  widgetState: string;
  schedule: { workdayStart: string; workdayEnd: string; lateGraceMinutes: number };
}

export interface BlockedLoginEmployee {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  department: string;
  designation: string;
  blockedAt: string | null;
  reason: string | null;
}

export async function fetchBlockedLogins(): Promise<{ items: BlockedLoginEmployee[] }> {
  return apiRequest('/attendance/blocked-login', { method: 'GET' });
}

export async function unblockEmployeeLogin(
  employeeId: string
): Promise<{ employeeId: string; unblocked: boolean }> {
  return apiRequest(`/attendance/${employeeId}/unblock-login`, { method: 'POST' });
}

export async function fetchTodayAttendance(): Promise<TodayAttendanceData> {
  return apiRequest<TodayAttendanceData>('/attendance/me/today');
}

export async function selfCheckOut(): Promise<{
  attendanceDate: string;
  checkInTime: string;
  checkOutTime: string;
  checkOutAt: string;
  workDurationMinutes: number;
  attendanceStatus: string;
  finalizationState: string;
  exceptionCodes: string[];
}> {
  return apiRequest('/attendance/me/checkout', { method: 'POST' });
}

export interface PersonalAttendanceHistoryRow {
  id: string;
  attendanceDate: string;
  status: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workDurationMinutes: number | null;
  workArrangement: string;
  isLateArrival: boolean;
  isFinalized: boolean;
  finalizationState: string;
  checkInSource?: string;
  checkOutSource?: string | null;
  correctionCount?: number;
  exceptionCodes: string[];
  remarks: string;
  elapsedMinutes?: number | null;
  unpaidBreakMinutes?: number | null;
  netWorkMinutes?: number | null;
}

export interface PersonalAttendanceSummary {
  month: string;
  present: number;
  late: number;
  halfDay: number;
  absent: number;
  onLeave: number;
  weeklyOff: number;
  holiday: number;
  notMarked: number;
  totalWorkMinutes: number;
  pendingReview: number;
  scheduledWorkingDays: number;
}

export interface PersonalAttendanceHistoryResponse {
  items: PersonalAttendanceHistoryRow[];
  summary: PersonalAttendanceSummary;
  calendarDays: Array<{ date: string; status: string }>;
  pagination: { page: number; limit: number; totalCount: number; totalPages: number };
}

export async function fetchPersonalAttendanceHistory(params?: {
  month?: string;
  workMode?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<PersonalAttendanceHistoryResponse> {
  const qs = new URLSearchParams();
  if (params?.month) qs.set('month', params.month);
  if (params?.workMode) qs.set('workMode', params.workMode);
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return apiRequest<PersonalAttendanceHistoryResponse>(
    `/attendance/me/history${query ? `?${query}` : ''}`
  );
}

// ─── HR view of a single employee's attendance (authorized scope only) ────────

export interface EmployeeAttendanceHistoryResponse {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    initials: string;
    employmentStatus: string;
  };
  month: string;
  schedule: {
    shiftName: string;
    workdayStart: string;
    workdayEnd: string;
    lateGraceMinutes: number;
    breakDurationMinutes: number;
    weeklyOffDays: number[];
  };
  todayRecord: {
    status: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    workDurationMinutes: number | null;
    workArrangement: string;
    elapsedMinutes?: number | null;
    unpaidBreakMinutes?: number | null;
    netWorkMinutes?: number | null;
  } | null;
  summary: {
    present: number;
    absent: number;
    late: number;
    onLeave: number;
    totalMinutes: number;
  };
  history: Array<{
    id: string;
    attendanceDate: string;
    status: string;
    rawStatus?: string;
    statusOverride?: string | null;
    checkInTime: string | null;
    checkOutTime: string | null;
    workDurationMinutes: number | null;
    workArrangement: string;
    remarks: string;
    isFinalized: boolean;
    correctionCount: number;
    elapsedMinutes?: number | null;
    unpaidBreakMinutes?: number | null;
    netWorkMinutes?: number | null;
  }>;
  corrections: Array<{
    id: string;
    attendanceDate: string;
    previousStatus: string;
    newStatus: string;
    previousCheckIn: string | null;
    newCheckIn: string | null;
    previousCheckOut: string | null;
    newCheckOut: string | null;
    previousWorkArrangement?: string | null;
    newWorkArrangement?: string | null;
    correctionReason: string;
    correctedByName: string;
    createdAt: string;
  }>;
}

export async function fetchEmployeeAttendanceHistory(params: {
  employeeId: string;
  month?: string;
}): Promise<EmployeeAttendanceHistoryResponse> {
  const qs = new URLSearchParams({ employeeId: params.employeeId });
  if (params.month) qs.set('month', params.month);
  return apiRequest<EmployeeAttendanceHistoryResponse>(
    `/attendance/employee-history?${qs.toString()}`,
    { method: 'GET' }
  );
}
