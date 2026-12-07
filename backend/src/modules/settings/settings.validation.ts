import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const baseMetaSchema = {
  expectedVersion: z.number().int().min(1).optional(),
  reason: z.string().trim().max(300).optional(),
};

export const organizationSettingsSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    legalName: z.string().trim().min(2).max(160).optional(),
    email: z.string().trim().email().max(160).optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    website: z.string().trim().max(200).optional(),
    registeredAddress: z.string().trim().min(5).max(300).optional(),
    officeAddress: z.string().trim().min(5).max(300).optional(),
    city: z.string().trim().min(2).max(80).optional(),
    state: z.string().trim().min(2).max(80).optional(),
    postalCode: z.string().trim().min(3).max(20).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    ...baseMetaSchema,
  })
  .strict();

export const brandingSettingsSchema = z
  .object({
    companyName: z.string().trim().min(2).max(120).optional(),
    appDisplayName: z.string().trim().min(2).max(120).optional(),
    themeAccent: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    faviconTitle: z.string().trim().min(2).max(120).optional(),
    lightLogoMode: z.boolean().optional(),
    portalLogoUrl: z.string().trim().max(2_000_000).nullable().optional(),
    logoUrl: z.string().max(2_000_000).nullable().optional(),
    logoFileName: z.string().trim().max(200).optional(),
    ...baseMetaSchema,
  })
  .strict();

export const regionalSettingsSchema = z
  .object({
    currency: z.literal('INR').optional(),
    currencySymbol: z.literal('₹').optional(),
    numberLocale: z.literal('en-IN').optional(),
    timezone: z.literal('Asia/Kolkata').optional(),
    dateFormat: z.enum(['DD/MM/YYYY', 'DD MMM YYYY', 'YYYY-MM-DD']).optional(),
  })
  .strict();

export const crmDefaultsSchema = z
  .object({
    leadPriority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
    leadAssignedTeam: z.string().trim().min(2).max(80).optional(),
    leadFollowupDays: z.number().int().min(1).max(90).optional(),
    prospectReviewState: z.enum(['Pending Review', 'Verified']).optional(),
    duplicateWarningEnabled: z.boolean().optional(),
    dealInitialStage: z.enum(['Qualification', 'Discovery', 'Proposal']).optional(),
    dealFollowupGuidance: z.string().trim().max(500).optional(),
    taskPriority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
    taskDueReminderDays: z.number().int().min(0).max(30).optional(),
    projectPriority: z.enum(['Urgent', 'High', 'Medium', 'Low', 'Normal']).optional(),
    projectInitialStatus: z.enum(['Planned', 'Planning', 'Active']).optional(),
  })
  .strict();

export const financeDefaultsSchema = z
  .object({
    paymentTerms: z.enum(['Net 15', 'Net 30', 'Net 45', 'Net 60', 'Due on Receipt']).optional(),
    invoiceDueDays: z.number().int().min(1).max(180).optional(),
    quotationValidityDays: z.number().int().min(1).max(180).optional(),
    currency: z.literal('INR').optional(),
    defaultGstRate: z.number().min(0).max(40).optional(),
    defaultCgstRate: z.number().min(0).max(20).optional(),
    defaultSgstRate: z.number().min(0).max(20).optional(),
    defaultIgstRate: z.number().min(0).max(40).optional(),
    invoiceFooterText: z.string().trim().max(400).optional(),
    quotationFooterText: z.string().trim().max(400).optional(),
    demoSupplierGstin: z.string().trim().max(40).optional(),
    demoSupplierPan: z.string().trim().max(40).optional(),
    demoBankName: z.string().trim().max(120).optional(),
    demoAccountNumber: z.string().trim().max(60).optional(),
    demoIfscCode: z.string().trim().max(30).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (
      val.defaultGstRate !== undefined &&
      val.defaultCgstRate !== undefined &&
      val.defaultSgstRate !== undefined &&
      val.defaultCgstRate + val.defaultSgstRate !== val.defaultGstRate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'CGST + SGST must equal total GST rate.',
        path: ['defaultGstRate'],
      });
    }
    if (
      val.defaultGstRate !== undefined &&
      val.defaultIgstRate !== undefined &&
      val.defaultIgstRate !== val.defaultGstRate
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'IGST must equal total GST rate.',
        path: ['defaultIgstRate'],
      });
    }
  });

export const notificationsSettingsSchema = z
  .object({
    enableInAppPreview: z.boolean().optional(),
    taskDueReminders: z.boolean().optional(),
    leadFollowupReminders: z.boolean().optional(),
    invoiceDueAlerts: z.boolean().optional(),
    projectDeadlineAlerts: z.boolean().optional(),
    attendanceAlerts: z.boolean().optional(),
    documentExpiryAlerts: z.boolean().optional(),
    reminderTiming: z.string().trim().min(2).max(100).optional(),
  })
  .strict();

export const preferencesUpdateSchema = z
  .object({
    regional: regionalSettingsSchema.optional(),
    crmDefaults: crmDefaultsSchema.optional(),
    financeDefaults: financeDefaultsSchema.optional(),
    notifications: notificationsSettingsSchema.optional(),
    ...baseMetaSchema,
  })
  .strict();

export const workingScheduleSchema = z
  .object({
    workingDays: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .optional(),
    weeklyOffDays: z
      .array(z.number().int().min(0).max(6))
      .optional(),
    workdayStart: z.string().regex(timeRegex, 'Invalid HH:MM time').optional(),
    workdayEnd: z.string().regex(timeRegex, 'Invalid HH:MM time').optional(),
    breakDurationMinutes: z.number().int().min(0).max(180).optional(),
    lateGraceMinutes: z.number().int().min(0).max(60).optional(),
    standardShiftName: z.string().trim().min(2).max(120).optional(),
    scheduleDescription: z.string().trim().max(300).optional(),
    ...baseMetaSchema,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.workdayStart && val.workdayEnd && val.workdayEnd <= val.workdayStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'workdayEnd must be later than workdayStart.',
        path: ['workdayEnd'],
      });
    }
  });

export const holidayCreateSchema = z
  .object({
    date: z.string().regex(isoDateRegex, 'Date must be YYYY-MM-DD'),
    name: z.string().trim().min(2).max(120),
    isMandatory: z.boolean().optional().default(true),
    description: z.string().trim().max(300).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const holidayUpdateSchema = z
  .object({
    date: z.string().regex(isoDateRegex, 'Date must be YYYY-MM-DD').optional(),
    name: z.string().trim().min(2).max(120).optional(),
    isMandatory: z.boolean().optional(),
    description: z.string().trim().max(300).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();
