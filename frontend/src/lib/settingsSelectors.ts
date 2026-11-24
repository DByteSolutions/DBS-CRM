/**
 * Dream Byte Solutions — Settings Selectors & Reusable Helpers
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

import {
  WorkingScheduleSettings,
  DateDisplayFormat,
  RegionalSettings,
} from '@/types/settings';
import { AttendanceSchedule, AttendanceHoliday } from '@/types/attendance';

/**
 * Derives weekly off day indexes from an array of working days (0=Sun, 1=Mon, ..., 6=Sat)
 */
export function deriveWeeklyOffDays(workingDays: number[]): number[] {
  const allDays = [0, 1, 2, 3, 4, 5, 6];
  return allDays.filter((day) => !workingDays.includes(day));
}

/**
 * Prepares a typed configuration contract for AttendanceContext
 * Allows AttendanceContext to consume schedule parameters set in System Settings
 */
export function getAttendanceScheduleContract(settings: WorkingScheduleSettings): AttendanceSchedule {
  const [startH, startM] = settings.workdayStart.split(':').map(Number);
  const [endH, endM] = settings.workdayEnd.split(':').map(Number);
  const totalSpanMins = (endH * 60 + endM) - (startH * 60 + startM);
  const breakMins = Number(settings.breakDurationMinutes) || 0;
  const netMins = Math.max(totalSpanMins - breakMins, 240);

  return {
    weeklyOffDays: settings.weeklyOffDays.length > 0
      ? settings.weeklyOffDays
      : deriveWeeklyOffDays(settings.workingDays),
    standardCheckIn: settings.workdayStart,
    standardCheckOut: settings.workdayEnd,
    lateThresholdMinutes: settings.lateGraceMinutes,
    halfDayThresholdMinutes: 240, // Standard 4 hours
    fullDayThresholdMinutes: netMins > 0 ? netMins : 480, // Default 8 hours net
  };
}

/**
 * Checks whether a specific day of week (0-6) is a designated working day
 */
export function isWorkingDay(dayOfWeek: number, workingDays: number[]): boolean {
  return workingDays.includes(dayOfWeek);
}

/**
 * Calculates net shift minutes excluding scheduled breaks
 */
export function calculateNetShiftDurationMinutes(
  startTime: string,
  endTime: string,
  breakMinutes: number = 0
): number {
  if (!startTime || !endTime) return 0;
  const [sH, sM] = startTime.split(':').map(Number);
  const [eH, eM] = endTime.split(':').map(Number);
  const total = (eH * 60 + eM) - (sH * 60 + sM);
  return Math.max(0, total - breakMinutes);
}

/**
 * Formats ISO YYYY-MM-DD date according to organization display preference
 */
export function formatDisplayDateWithPreference(
  dateStr: string,
  format: DateDisplayFormat = 'DD MMM YYYY'
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '';

  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(day).padStart(2, '0');
  const mm = String(month + 1).padStart(2, '0');
  const mmm = monthNames[month] || '';

  switch (format) {
    case 'DD/MM/YYYY':
      return `${dd}/${mm}/${year}`;
    case 'YYYY-MM-DD':
      return dateStr;
    case 'DD MMM YYYY':
    default:
      return `${dd} ${mmm} ${year}`;
  }
}

/**
 * Formats minutes into human-readable hours and minutes string (e.g. 8h 30m)
 */
export function formatMinutesToDisplay(minutes: number): string {
  if (isNaN(minutes) || minutes <= 0) return '0h 0m';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}
