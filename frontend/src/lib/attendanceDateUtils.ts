/**
 * Dream Byte Solutions — Attendance Date & Time Utilities
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 *
 * Implements India-local date semantics (Asia/Kolkata), calendar month generation,
 * working hours duration computation, and schedule checks.
 */

import { AttendanceHoliday, AttendanceSchedule } from '@/types/attendance';

/**
 * Returns current date in India (IST) as 'YYYY-MM-DD'
 */
export function getIndiaToday(): string {
  // Demo baseline reference date: 2026-11-24
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(now);
  } catch {
    return '2026-11-24';
  }
}

/**
 * Returns current month in India as 'YYYY-MM'
 */
export function getIndiaCurrentMonth(): string {
  const today = getIndiaToday();
  return today.slice(0, 7);
}

/**
 * Generate all calendar date strings ('YYYY-MM-DD') for a given 'YYYY-MM'
 */
export function getDaysInMonth(yearMonth: string): string[] {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1-based

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return [];
  }

  // Number of days in the month
  const totalDays = new Date(year, month, 0).getDate();
  const days: string[] = [];

  for (let d = 1; d <= totalDays; d++) {
    const dayStr = String(d).padStart(2, '0');
    days.push(`${yearStr}-${monthStr}-${dayStr}`);
  }

  return days;
}

/**
 * Check if a date falls on an employee's weekly off
 */
export function isWeeklyOffDate(dateStr: string, weeklyOffDays: number[] = [0]): boolean {
  const dateObj = new Date(dateStr + 'T12:00:00+05:30');
  const dayOfWeek = dateObj.getDay(); // 0 = Sun, 6 = Sat
  return weeklyOffDays.includes(dayOfWeek);
}

/**
 * Check if a date is a recognized organization holiday
 */
export function getHolidayForDate(
  dateStr: string,
  holidays: AttendanceHoliday[] = []
): AttendanceHoliday | null {
  return holidays.find((h) => h.date === dateStr) || null;
}

/**
 * Determine if a date is a scheduled working day (neither holiday nor weekly off)
 */
export function isScheduledWorkingDay(
  dateStr: string,
  holidays: AttendanceHoliday[] = [],
  weeklyOffDays: number[] = [0]
): boolean {
  if (isWeeklyOffDate(dateStr, weeklyOffDays)) return false;
  if (getHolidayForDate(dateStr, holidays)) return false;
  return true;
}

/**
 * Calculate work duration in minutes between check-in and check-out (HH:mm)
 * Note: Overnight shift duration tracking is not supported in this frontend demonstration.
 */
export function calculateWorkDurationMinutes(
  checkIn?: string,
  checkOut?: string
): number | null {
  if (!checkIn || !checkOut) return null;

  const [inH, inM] = checkIn.split(':').map((v) => parseInt(v, 10));
  const [outH, outM] = checkOut.split(':').map((v) => parseInt(v, 10));

  if (
    isNaN(inH) ||
    isNaN(inM) ||
    isNaN(outH) ||
    isNaN(outM) ||
    inH < 0 ||
    inH > 23 ||
    outH < 0 ||
    outH > 23
  ) {
    return null;
  }

  const startMinutes = inH * 60 + inM;
  const endMinutes = outH * 60 + outM;

  if (endMinutes < startMinutes) {
    // Overnight shift detected: not supported in demo
    return null;
  }

  return endMinutes - startMinutes;
}

/**
 * Format minutes into human-readable 'Xh Ym' string
 */
export function formatMinutesToHours(minutes?: number | null): string {
  if (minutes === undefined || minutes === null || isNaN(minutes) || minutes < 0) {
    return '—';
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Format YYYY-MM-DD into readable Indian date string e.g. '24 Nov 2026'
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  try {
    const [year, month, day] = dateStr.split('-');
    const dateObj = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    return dateObj.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Format YYYY-MM-DD into day of week e.g. 'Tue' or 'Tuesday'
 */
export function getDayName(dateStr: string, short: boolean = true): string {
  try {
    const [year, month, day] = dateStr.split('-');
    const dateObj = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    return dateObj.toLocaleDateString('en-IN', {
      weekday: short ? 'short' : 'long',
    });
  } catch {
    return '';
  }
}
