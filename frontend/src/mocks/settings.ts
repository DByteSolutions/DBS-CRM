/**
 * Dream Byte Solutions — Centralized System Settings Mock & Initial Configuration
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

import {
  CompanyProfileSettings,
  BrandingSettings,
  RegionalSettings,
  WorkingScheduleSettings,
  CRMDefaultSettings,
  FinanceDefaultSettings,
  NotificationPreferenceSettings,
  SettingsActivityEvent,
} from '@/types/settings';
import { DREAM_BYTE_SUPPLIER_PROFILE } from './finance';
import { INITIAL_HOLIDAYS_2026, INITIAL_ATTENDANCE_SCHEDULE } from './attendance';

export const DEFAULT_COMPANY_PROFILE: CompanyProfileSettings = {
  displayName: DREAM_BYTE_SUPPLIER_PROFILE.tradingName || 'Dream Byte Solutions',
  legalName: DREAM_BYTE_SUPPLIER_PROFILE.legalName || 'Dream Byte Solutions Private Limited (Demonstration Profile)',
  email: DREAM_BYTE_SUPPLIER_PROFILE.email || 'demo-billing@dreambytesolutions.example.com',
  phone: DREAM_BYTE_SUPPLIER_PROFILE.phone || '+91 80 0000 0000',
  website: DREAM_BYTE_SUPPLIER_PROFILE.website || 'https://demo.dreambytesolutions.internal',
  registeredAddress: `${DREAM_BYTE_SUPPLIER_PROFILE.addressLine1}, ${DREAM_BYTE_SUPPLIER_PROFILE.addressLine2}`,
  officeAddress: `${DREAM_BYTE_SUPPLIER_PROFILE.addressLine1}, ${DREAM_BYTE_SUPPLIER_PROFILE.addressLine2}`,
  city: DREAM_BYTE_SUPPLIER_PROFILE.city || 'Bengaluru',
  state: DREAM_BYTE_SUPPLIER_PROFILE.state || 'Karnataka',
  postalCode: DREAM_BYTE_SUPPLIER_PROFILE.pincode || '560103',
  country: 'India',
  description: 'Enterprise B2B software engineering, high-throughput microservices architecture, and cloud telemetry systems.',
};

export const DEFAULT_BRANDING_SETTINGS: BrandingSettings = {
  companyName: 'Dream Byte Solutions',
  appDisplayName: 'Dream Byte CRM',
  logoUrl: null, // null defaults to CSS/SVG badge
  logoFileName: undefined,
  themeAccent: '#4f46e5', // Indigo-600
  faviconTitle: 'Dream Byte Solutions CRM',
  lightLogoMode: false,
};

export const DEFAULT_REGIONAL_SETTINGS: RegionalSettings = {
  currency: 'INR',
  currencySymbol: '₹',
  numberLocale: 'en-IN',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD MMM YYYY',
};

export const DEFAULT_WORKING_SCHEDULE: WorkingScheduleSettings = {
  workingDays: [1, 2, 3, 4, 5, 6], // Monday through Saturday (6-day work week)
  weeklyOffDays: INITIAL_ATTENDANCE_SCHEDULE?.weeklyOffDays || [0], // Sunday (0) only
  workdayStart: INITIAL_ATTENDANCE_SCHEDULE?.standardCheckIn || '09:30',
  workdayEnd: INITIAL_ATTENDANCE_SCHEDULE?.standardCheckOut || '18:30',
  breakDurationMinutes: 60,
  lateGraceMinutes: INITIAL_ATTENDANCE_SCHEDULE?.lateThresholdMinutes || 15,
  standardShiftName: 'General 6-Day Shift (Mon-Sat)',
  scheduleDescription: 'Standard 6-day enterprise engineering and operations shift (Monday to Saturday) with 1 hour lunch break.',
};

export const DEFAULT_CRM_DEFAULTS: CRMDefaultSettings = {
  leadPriority: 'Medium',
  leadAssignedTeam: 'team-inbound-sdr',
  leadFollowupDays: 2,
  prospectReviewState: 'Pending Review',
  duplicateWarningEnabled: true,
  dealInitialStage: 'Discovery',
  dealFollowupGuidance: 'Initial qualification call within 24 business hours; schedule architecture discovery demo.',
  taskPriority: 'Medium',
  taskDueReminderDays: 1,
  projectPriority: 'Normal',
  projectInitialStatus: 'Planning',
};

export const DEFAULT_FINANCE_DEFAULTS: FinanceDefaultSettings = {
  paymentTerms: 'Net 30',
  invoiceDueDays: 30,
  quotationValidityDays: 30,
  currency: 'INR',
  defaultGstRate: 18,
  defaultCgstRate: 9,
  defaultSgstRate: 9,
  defaultIgstRate: 18,
  invoiceFooterText: 'Thank you for partnering with Dream Byte Solutions. Payments are due within the agreed commercial terms via NEFT/RTGS to the authorized bank ledger.',
  quotationFooterText: 'This quotation is issued for technical scoping evaluation and remains valid for 30 calendar days from the date of issue. Commercial execution requires signed approval.',
  demoSupplierGstin: DREAM_BYTE_SUPPLIER_PROFILE.gstin,
  demoSupplierPan: DREAM_BYTE_SUPPLIER_PROFILE.pan,
  demoBankName: DREAM_BYTE_SUPPLIER_PROFILE.bankDetails.bankName,
  demoAccountNumber: DREAM_BYTE_SUPPLIER_PROFILE.bankDetails.accountNumber,
  demoIfscCode: DREAM_BYTE_SUPPLIER_PROFILE.bankDetails.ifscCode,
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferenceSettings = {
  enableInAppPreview: true,
  taskDueReminders: true,
  leadFollowupReminders: true,
  invoiceDueAlerts: true,
  projectDeadlineAlerts: true,
  attendanceAlerts: true,
  documentExpiryAlerts: true,
  reminderTiming: 'Morning (09:00 AM IST)',
  emailDeliveryStatus: 'Deferred to Phase 3 / Backend Integration (Unavailable in frontend demo mode)',
  smsDeliveryStatus: 'Deferred to Phase 3 / Backend Integration (Unavailable in frontend demo mode)',
  whatsappDeliveryStatus: 'Deferred to Phase 3 / Backend Integration (Unavailable in frontend demo mode)',
};

export const INITIAL_SETTINGS_ACTIVITY_EVENTS: SettingsActivityEvent[] = [
  {
    id: 'cfg-act-101',
    category: 'company_profile',
    categoryLabel: 'General & Company Profile',
    fieldName: 'legalName',
    previousValue: 'Dream Byte Tech LLC',
    newValue: 'Dream Byte Solutions Private Limited (Demonstration Profile)',
    changedBy: 'Aditya Sharma (CTO / Super Admin)',
    timestamp: '2026-11-20 10:30 AM IST',
    reason: 'Alignment with MCA corporate registration identity in Karnataka',
  },
  {
    id: 'cfg-act-102',
    category: 'working_schedule',
    categoryLabel: 'Working Hours & Holidays',
    fieldName: 'lateGraceMinutes',
    previousValue: '10 mins',
    newValue: '15 mins',
    changedBy: 'Neha Kapoor (HR Lead)',
    timestamp: '2026-11-21 02:15 PM IST',
    reason: 'Relaxation of traffic grace period for Koramangala transit bottleneck',
  },
  {
    id: 'cfg-act-103',
    category: 'finance_defaults',
    categoryLabel: 'Finance & Invoice Defaults',
    fieldName: 'paymentTerms',
    previousValue: 'Net 15',
    newValue: 'Net 30',
    changedBy: 'Vikram Malhotra (Finance Lead)',
    timestamp: '2026-11-22 11:45 AM IST',
    reason: 'Standardization of enterprise B2B credit terms across new commercial proposals',
  },
];
