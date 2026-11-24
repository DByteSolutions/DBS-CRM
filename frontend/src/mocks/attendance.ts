/**
 * Dream Byte Solutions — Initial Attendance Mock Dataset
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 *
 * Provides initial organizational holiday calendar (2026), default weekly off rules,
 * pre-populated historical records for November 2026 across canonical 12 employees,
 * and initial correction audit events.
 */

import {
  AttendanceRecord,
  AttendanceHoliday,
  AttendanceSchedule,
  AttendanceCorrectionEvent,
} from '@/types/attendance';
import { INITIAL_EMPLOYEES } from './team';

export const INITIAL_ATTENDANCE_SCHEDULE: AttendanceSchedule = {
  weeklyOffDays: [0], // Sunday (0) only — 6-day work week (Monday to Saturday)
  standardCheckIn: '09:30',
  standardCheckOut: '18:30',
  lateThresholdMinutes: 15,
  halfDayThresholdMinutes: 240, // 4 hours
  fullDayThresholdMinutes: 480, // 8 hours
};

export const INITIAL_HOLIDAYS_2026: AttendanceHoliday[] = [
  { date: '2026-01-26', name: 'Republic Day', isMandatory: true },
  { date: '2026-03-04', name: 'Holi Festival of Colors', isMandatory: true },
  { date: '2026-08-15', name: 'Independence Day', isMandatory: true },
  { date: '2026-10-02', name: 'Mahatma Gandhi Jayanti', isMandatory: true },
  { date: '2026-11-08', name: 'Diwali (Deepavali)', isMandatory: true },
  { date: '2026-11-15', name: 'DBS Annual Foundation Day', isMandatory: false },
  { date: '2026-12-25', name: 'Christmas Day', isMandatory: true },
];

/**
 * Pre-populated historical records for November 2026 (2026-11-01 to 2026-11-24)
 */
function generateHistoricalAttendance(): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const employees = INITIAL_EMPLOYEES;

  // Let's populate records for Nov 1 through Nov 24, 2026
  for (let day = 1; day <= 24; day++) {
    const dayStr = String(day).padStart(2, '0');
    const dateStr = `2026-11-${dayStr}`;

    const dateObj = new Date(2026, 10, day); // month 10 = November
    const dayOfWeek = dateObj.getDay(); // 0 = Sun, 6 = Sat
    const isSunday = dayOfWeek === 0;
    const isHoliday = INITIAL_HOLIDAYS_2026.find((h) => h.date === dateStr);

    employees.forEach((emp, index) => {
      // Joining date guard: emp-deepak joined 2024-03-01
      // All canonical employees joined in 2024, so all are eligible in Nov 2026

      const recordId = `att-${emp.id}-${dateStr}`;

      if (isHoliday) {
        records.push({
          id: recordId,
          employeeId: emp.id,
          employeeName: emp.fullName,
          department: emp.department,
          designation: emp.designation,
          date: dateStr,
          status: 'Holiday',
          remarks: `Organization Holiday: ${isHoliday.name}`,
          markedBy: 'System Auto-Scheduler',
          markedAt: `${dateStr}T09:00:00+05:30`,
          isFinalized: true,
          correctionCount: 0,
        });
        return;
      }

      if (isSunday) {
        records.push({
          id: recordId,
          employeeId: emp.id,
          employeeName: emp.fullName,
          department: emp.department,
          designation: emp.designation,
          date: dateStr,
          status: 'Weekly Off',
          remarks: 'Sunday Weekly Off',
          markedBy: 'System Auto-Scheduler',
          markedAt: `${dateStr}T09:00:00+05:30`,
          isFinalized: true,
          correctionCount: 0,
        });
        return;
      }

      // Scheduled working day:
      // If it's today (Nov 24), leave some employees Not Marked so HR can test marking!
      if (day === 24) {
        if (index < 4) {
          // emp-aditya, emp-priya, emp-rohan, emp-neha are marked Present today
          records.push({
            id: recordId,
            employeeId: emp.id,
            employeeName: emp.fullName,
            department: emp.department,
            designation: emp.designation,
            date: dateStr,
            status: 'Present',
            checkInTime: index === 0 ? '09:15' : index === 1 ? '09:40' : '09:25',
            isLateArrival: index === 1, // Priya is late today (09:40)
            workArrangement: index === 0 ? 'In Office' : 'In Office',
            remarks: index === 1 ? 'Client call morning transit' : 'On-time arrival',
            markedBy: 'Neha Gupta (HR Lead)',
            markedAt: `${dateStr}T09:45:00+05:30`,
            isFinalized: false,
            correctionCount: 0,
          });
        }
        // Others (index >= 4) remain unrecorded (Not Marked)!
        return;
      }

      // Past working days (Nov 1 to Nov 23):
      // Mostly Present, occasional Leave or Half Day
      let status: AttendanceRecord['status'] = 'Present';
      let checkIn: string | undefined = '09:20';
      let checkOut: string | undefined = '18:35';
      let duration: number | undefined = 555;
      let isLate = false;
      let arrangement: AttendanceRecord['workArrangement'] = 'In Office';
      let remarks: string | undefined = 'Regular full working day';

      // Variations for demonstration:
      if (emp.id === 'emp-arjun' && day === 12) {
        status = 'Half Day';
        checkIn = '09:30';
        checkOut = '13:30';
        duration = 240;
        remarks = 'First-half attendance; afternoon medical appointment';
      } else if (emp.id === 'emp-ananya' && (day === 5 || day === 6)) {
        status = 'On Leave';
        checkIn = undefined;
        checkOut = undefined;
        duration = undefined;
        remarks = 'Pre-scheduled annual leave (non-approval record)';
      } else if (emp.id === 'emp-vikram' && day === 18) {
        status = 'Absent';
        checkIn = undefined;
        checkOut = undefined;
        duration = undefined;
        remarks = 'Unscheduled absence without notice';
      } else if (emp.id === 'emp-rahul' && day % 4 === 0) {
        arrangement = 'Work From Home';
        remarks = 'Approved remote engineering sprint';
      } else if (index % 3 === 0 && day === 10) {
        checkIn = '09:50';
        isLate = true;
        remarks = 'Traffic congestion near Koramangala hub';
      }

      records.push({
        id: recordId,
        employeeId: emp.id,
        employeeName: emp.fullName,
        department: emp.department,
        designation: emp.designation,
        date: dateStr,
        status,
        checkInTime: checkIn,
        checkOutTime: checkOut,
        workDurationMinutes: duration,
        isLateArrival: isLate,
        workArrangement: arrangement,
        remarks,
        markedBy: 'Neha Gupta (HR Lead)',
        markedAt: `${dateStr}T18:45:00+05:30`,
        isFinalized: true,
        correctionCount: emp.id === 'emp-arjun' && day === 12 ? 1 : 0,
      });
    });
  }

  return records;
}

export const INITIAL_ATTENDANCE_RECORDS: AttendanceRecord[] = generateHistoricalAttendance();

export const INITIAL_ATTENDANCE_CORRECTIONS: AttendanceCorrectionEvent[] = [
  {
    id: 'cor-101',
    recordId: 'att-emp-arjun-2026-11-12',
    employeeId: 'emp-arjun',
    employeeName: 'Arjun Patel',
    attendanceDate: '2026-11-12',
    previousStatus: 'Absent',
    newStatus: 'Half Day',
    previousCheckIn: undefined,
    newCheckIn: '09:30',
    previousCheckOut: undefined,
    newCheckOut: '13:30',
    correctionReason: 'Employee attended first-half sprint planning; supervisor confirmed attendance.',
    correctedBy: 'Neha Gupta (HR Lead)',
    timestamp: '2026-11-13T10:15:00+05:30',
  },
  {
    id: 'cor-102',
    recordId: 'att-emp-pooja-2026-11-04',
    employeeId: 'emp-pooja',
    employeeName: 'Pooja Nair',
    attendanceDate: '2026-11-04',
    previousStatus: 'Not Marked',
    newStatus: 'Present',
    previousCheckIn: undefined,
    newCheckIn: '09:20',
    previousCheckOut: undefined,
    newCheckOut: '18:30',
    correctionReason: 'Late manual submission for retrospective register completion.',
    correctedBy: 'Neha Gupta (HR Lead)',
    timestamp: '2026-11-05T09:30:00+05:30',
  },
];
