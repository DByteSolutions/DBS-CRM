import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const ATTENDANCE_RECORD_STATUSES = [
  'Present',
  'Absent',
  'Half Day',
  'On Leave',
  'Weekly Off',
  'Holiday',
] as const;

export const ATTENDANCE_FILTER_STATUSES = [
  ...ATTENDANCE_RECORD_STATUSES,
  'Late',
  'Not Marked',
] as const;

export const WORK_ARRANGEMENTS = ['In Office', 'Work From Home', 'Field Work'] as const;

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const hhmmSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm (24h) format');

export const dailyAttendanceQuerySchema = z.object({
  date: isoDateSchema.optional(),
  department: z.string().trim().max(80).optional(),
  teamId: objectIdSchema.optional(),
  status: z.enum(ATTENDANCE_FILTER_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  hasCheckIn: z.enum(['true', 'false']).optional(),
  missingCheckOut: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const monthlyAttendanceQuerySchema = z.object({
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format')
    .optional(),
  department: z.string().trim().max(80).optional(),
  teamId: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const markAttendanceBodySchema = z
  .object({
    employeeId: objectIdSchema,
    attendanceDate: isoDateSchema,
    status: z.enum(['Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday']),
    checkInTime: hhmmSchema.optional().or(z.literal('')),
    checkOutTime: hhmmSchema.optional().or(z.literal('')),
    workArrangement: z.enum(WORK_ARRANGEMENTS).default('In Office'),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const bulkMarkAttendanceBodySchema = z
  .object({
    employeeIds: z.array(objectIdSchema).min(1).max(50),
    attendanceDate: isoDateSchema,
    status: z.enum(['Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday']),
    checkInTime: hhmmSchema.optional().or(z.literal('')),
    checkOutTime: hhmmSchema.optional().or(z.literal('')),
    workArrangement: z.enum(WORK_ARRANGEMENTS).default('In Office'),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const correctAttendanceBodySchema = z
  .object({
    employeeId: objectIdSchema,
    attendanceDate: isoDateSchema,
    newStatus: z.enum(['Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday']),
    newCheckIn: hhmmSchema.optional().or(z.literal('')),
    newCheckOut: hhmmSchema.optional().or(z.literal('')),
    workArrangement: z.enum(WORK_ARRANGEMENTS).optional(),
    correctionReason: z
      .string()
      .trim()
      .min(5, 'Correction reason must be at least 5 characters')
      .max(500),
  })
  .strict();

export const employeeHistoryQuerySchema = z.object({
  employeeId: objectIdSchema,
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format')
    .optional(),
});

export const correctionsQuerySchema = z.object({
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  employeeId: objectIdSchema.optional(),
  department: z.string().trim().max(80).optional(),
  teamId: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type DailyAttendanceQuery = z.infer<typeof dailyAttendanceQuerySchema>;
export type MonthlyAttendanceQuery = z.infer<typeof monthlyAttendanceQuerySchema>;
export type MarkAttendanceBody = z.infer<typeof markAttendanceBodySchema>;
export type BulkMarkAttendanceBody = z.infer<typeof bulkMarkAttendanceBodySchema>;
export type CorrectAttendanceBody = z.infer<typeof correctAttendanceBodySchema>;
export type CorrectionsQuery = z.infer<typeof correctionsQuerySchema>;
export type EmployeeHistoryQuery = z.infer<typeof employeeHistoryQuerySchema>;
