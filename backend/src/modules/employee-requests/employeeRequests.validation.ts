import { z } from 'zod';
import { objectIdSchema } from '../../api/contracts/filtering.js';

export const EMPLOYEE_REQUEST_TYPES = [
  'WFH',
  'WFO',
  'FIELD_WORK',
  'HYBRID_CHANGE',
  'HALF_DAY',
  'LEAVE',
  'SHORT_LEAVE',
  'LATE_ARRIVAL',
  'ATTENDANCE_REGULARIZATION',
  'COMP_OFF',
  'OPTIONAL_HOLIDAY',
  'WORK_ON_OFF_DAY',
  'OTHER',
] as const;

export const EMPLOYEE_REQUEST_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Cancelled',
  'MoreInfoRequired',
] as const;

const ISO_DATE = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.');

const TIME_HHMM = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:mm format.');

const baseRequestFields = z.object({
  requestType: z.enum(EMPLOYEE_REQUEST_TYPES),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters.').max(1000),
});

const wfhSchema = baseRequestFields.extend({
  requestType: z.literal('WFH'),
  startDate: ISO_DATE,
  endDate: ISO_DATE,
  workLocationDescription: z.string().trim().max(300).optional(),
});

const wfoSchema = baseRequestFields.extend({
  requestType: z.literal('WFO'),
  startDate: ISO_DATE,
  endDate: ISO_DATE,
});

const fieldWorkSchema = baseRequestFields.extend({
  requestType: z.literal('FIELD_WORK'),
  startDate: ISO_DATE,
  endDate: ISO_DATE,
  clientProject: z.string().trim().max(200).optional(),
  fieldWorkLocation: z.string().trim().max(300).optional(),
  purpose: z.string().trim().max(500).optional(),
  expectedSchedule: z.string().trim().max(300).optional(),
});

const hybridChangeSchema = baseRequestFields.extend({
  requestType: z.literal('HYBRID_CHANGE'),
  startDate: ISO_DATE,
  endDate: ISO_DATE,
  workModePerDay: z
    .array(
      z.object({
        day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
        mode: z.enum(['In Office', 'Work From Home', 'Field Work']),
      })
    )
    .max(7)
    .default([]),
  recurringPattern: z.string().trim().max(200).optional(),
});

const halfDaySchema = baseRequestFields.extend({
  requestType: z.literal('HALF_DAY'),
  date: ISO_DATE,
  half: z.enum(['First Half', 'Second Half']),
  leaveCategory: z.string().trim().max(100).optional(),
});

const leaveSchema = baseRequestFields.extend({
  requestType: z.literal('LEAVE'),
  leaveType: z.string().trim().min(2).max(100),
  startDate: ISO_DATE,
  endDate: ISO_DATE,
  dayPart: z.enum(['Full Day', 'Half Day']).default('Full Day'),
});

const shortLeaveSchema = baseRequestFields.extend({
  requestType: z.literal('SHORT_LEAVE'),
  date: ISO_DATE,
  startTime: TIME_HHMM.optional(),
  endTime: TIME_HHMM.optional(),
  expectedDepartureTime: TIME_HHMM.optional(),
});

const lateArrivalSchema = baseRequestFields.extend({
  requestType: z.literal('LATE_ARRIVAL'),
  date: ISO_DATE,
  expectedArrivalTime: TIME_HHMM,
});

const regularizationSchema = baseRequestFields.extend({
  requestType: z.literal('ATTENDANCE_REGULARIZATION'),
  attendanceDate: ISO_DATE,
  issueType: z.enum([
    'Missing Check-in',
    'Missing Checkout',
    'Incorrect Attendance',
    'Incorrect Late Marking',
    'Incorrect Half-Day Marking',
    'Other',
  ]),
  requestedCorrection: z
    .object({
      newStatus: z
        .enum(['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Late'])
        .optional(),
      newCheckIn: z.string().trim().max(5).optional(),
      newCheckOut: z.string().trim().max(5).optional(),
    })
    .optional(),
});

const compOffSchema = baseRequestFields.extend({
  requestType: z.literal('COMP_OFF'),
  requestedOffDate: ISO_DATE,
  relatedApprovedWorkDate: ISO_DATE,
});

const optionalHolidaySchema = baseRequestFields.extend({
  requestType: z.literal('OPTIONAL_HOLIDAY'),
  holidaySelection: z.string().trim().min(2).max(120),
  date: ISO_DATE,
});

const workOnOffDaySchema = baseRequestFields.extend({
  requestType: z.literal('WORK_ON_OFF_DAY'),
  workDate: ISO_DATE,
  projectClient: z.string().trim().max(200).optional(),
  expectedWorkingHours: z.number().min(0).max(24).optional(),
});

const otherSchema = baseRequestFields.extend({
  requestType: z.literal('OTHER'),
  subject: z.string().trim().min(3).max(200),
});

export const createEmployeeRequestBodySchema = z
  .discriminatedUnion('requestType', [
    wfhSchema,
    wfoSchema,
    fieldWorkSchema,
    hybridChangeSchema,
    halfDaySchema,
    leaveSchema,
    shortLeaveSchema,
    lateArrivalSchema,
    regularizationSchema,
    compOffSchema,
    optionalHolidaySchema,
    workOnOffDaySchema,
    otherSchema,
  ])
  .superRefine((val, ctx) => {
    // Date-range validation where applicable
    if (
      'startDate' in val &&
      'endDate' in val &&
      val.startDate &&
      val.endDate &&
      val.endDate < val.startDate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End date cannot be before start date.',
        path: ['endDate'],
      });
    }
    if (val.requestType === 'COMP_OFF' && val.relatedApprovedWorkDate > val.requestedOffDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Related work date cannot be after the requested off date.',
        path: ['relatedApprovedWorkDate'],
      });
    }
  });

export type CreateEmployeeRequestBody = z.infer<typeof createEmployeeRequestBodySchema>;

// Update schema allows partial updates - all fields optional except reason
export const updateEmployeeRequestBodySchema = z.object({
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters.').max(1000).optional(),
  startDate: ISO_DATE.optional(),
  endDate: ISO_DATE.optional(),
  date: ISO_DATE.optional(),
  workLocationDescription: z.string().trim().max(300).optional(),
  clientProject: z.string().trim().max(200).optional(),
  fieldWorkLocation: z.string().trim().max(300).optional(),
  purpose: z.string().trim().max(500).optional(),
  expectedSchedule: z.string().trim().max(300).optional(),
  workModePerDay: z
    .array(
      z.object({
        day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
        mode: z.enum(['In Office', 'Work From Home', 'Field Work']),
      })
    )
    .max(7)
    .optional(),
  recurringPattern: z.string().trim().max(200).optional(),
  half: z.enum(['First Half', 'Second Half']).optional(),
  leaveCategory: z.string().trim().max(100).optional(),
  leaveType: z.string().trim().min(2).max(100).optional(),
  dayPart: z.enum(['Full Day', 'Half Day']).optional(),
  startTime: TIME_HHMM.optional(),
  endTime: TIME_HHMM.optional(),
  expectedDepartureTime: TIME_HHMM.optional(),
  expectedArrivalTime: TIME_HHMM.optional(),
  attendanceDate: ISO_DATE.optional(),
  issueType: z.enum([
    'Missing Check-in',
    'Missing Checkout',
    'Incorrect Attendance',
    'Incorrect Late Marking',
    'Incorrect Half-Day Marking',
    'Other',
  ]).optional(),
  requestedCorrection: z
    .object({
      newStatus: z
        .enum(['Present', 'Absent', 'Half Day', 'On Leave', 'Weekly Off', 'Holiday', 'Late'])
        .optional(),
      newCheckIn: z.string().trim().max(5).optional(),
      newCheckOut: z.string().trim().max(5).optional(),
    })
    .optional(),
  requestedOffDate: ISO_DATE.optional(),
  relatedApprovedWorkDate: ISO_DATE.optional(),
  holidaySelection: z.string().trim().min(2).max(120).optional(),
  workDate: ISO_DATE.optional(),
  projectClient: z.string().trim().max(200).optional(),
  expectedWorkingHours: z.number().min(0).max(24).optional(),
  subject: z.string().trim().min(3).max(200).optional(),
}).superRefine((val, ctx) => {
  // Date-range validation where applicable
  if (val.startDate && val.endDate && val.endDate < val.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'End date cannot be before start date.',
      path: ['endDate'],
    });
  }
  if (val.requestedOffDate && val.relatedApprovedWorkDate && val.relatedApprovedWorkDate > val.requestedOffDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Related work date cannot be after the requested off date.',
      path: ['relatedApprovedWorkDate'],
    });
  }
});

export type UpdateEmployeeRequestBody = z.infer<typeof updateEmployeeRequestBodySchema>;

export const reviewRequestSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

export const rejectRequestSchema = z.object({
  notes: z.string().trim().min(3, 'Rejection reason is required.').max(1000),
});

export type ReviewRequestBody = z.infer<typeof reviewRequestSchema>;
export type RejectRequestBody = z.infer<typeof rejectRequestSchema>;

export const listRequestsQuerySchema = z.object({
  view: z.enum(['mine', 'pending-approval', 'team', 'all']).default('mine'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(EMPLOYEE_REQUEST_STATUSES).optional(),
  requestType: z.enum(EMPLOYEE_REQUEST_TYPES).optional(),
  search: z.string().trim().max(100).optional(),
  startDate: ISO_DATE.optional(),
  endDate: ISO_DATE.optional(),
});

export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;

export const requestInfoSchema = z.object({
  notes: z.string().trim().min(3, 'A note is required when requesting more information.').max(1000),
});

export type RequestInfoBody = z.infer<typeof requestInfoSchema>;

export const cancelRequestSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

export type CancelRequestBody = z.infer<typeof cancelRequestSchema>;
