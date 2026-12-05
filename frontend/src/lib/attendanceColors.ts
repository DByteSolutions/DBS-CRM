/**
 * Canonical attendance status -> approved calendar background color mapping.
 *
 * These exact hex values are mandated by the Calendar & Scheduling attendance
 * color integration. Do not replace with arbitrary Tailwind color tokens.
 */
export const ATTENDANCE_STATUS_COLORS = {
  Present: '#86EFAC',
  Absent: '#FCA5A5',
  Late: '#FCD878',
  'Half Day': '#93C5FD',
  'On Leave': '#C4B5FD',
  'Weekly Off': '#CBD5E1',
  Holiday: '#FDBA74',
} as const;

export type AttendanceCalendarStatus = keyof typeof ATTENDANCE_STATUS_COLORS;

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceCalendarStatus, string> = {
  Present: 'Present',
  Absent: 'Absent',
  Late: 'Late',
  'Half Day': 'Half Day',
  'On Leave': 'On Leave (HR Annotation)',
  'Weekly Off': 'Weekly Off',
  Holiday: 'Holiday',
};

/** Ordered legend items matching the approved seven-color legend. */
export const ATTENDANCE_LEGEND_ITEMS: AttendanceCalendarStatus[] = [
  'Present',
  'Absent',
  'Late',
  'Half Day',
  'On Leave',
  'Weekly Off',
  'Holiday',
];

export function getAttendanceColor(status: string | undefined | null): string | undefined {
  if (!status) return undefined;
  return ATTENDANCE_STATUS_COLORS[status as AttendanceCalendarStatus];
}
