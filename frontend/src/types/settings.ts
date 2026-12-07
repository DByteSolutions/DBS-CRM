/**
 * Dream Byte Solutions — CRM System Settings Types
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

import { AttendanceHoliday } from './attendance';

export type SettingsCategory =
  | 'company_profile'
  | 'branding'
  | 'working_schedule'
  | 'office_network'
  | 'crm_defaults'
  | 'finance_defaults'
  | 'notifications'
  | 'security_permissions'
  | 'change_history';

export interface SettingsCategoryMeta {
  id: SettingsCategory;
  label: string;
  shortLabel: string;
  description: string;
  iconName: string;
  requiresAdmin: boolean;
}

export const SETTINGS_CATEGORIES: readonly SettingsCategoryMeta[] = [
  {
    id: 'company_profile',
    label: 'General & Company Profile',
    shortLabel: 'Company Profile',
    description: 'Corporate legal entity, registered offices, contact numbers, and public domain info',
    iconName: 'Building2',
    requiresAdmin: true,
  },
  {
    id: 'branding',
    label: 'Company Branding & Theme',
    shortLabel: 'Branding',
    description: 'Corporate logo upload, application display title, and theme accent previews',
    iconName: 'Palette',
    requiresAdmin: true,
  },
  {
    id: 'working_schedule',
    label: 'Working Hours & Holidays',
    shortLabel: 'Hours & Holidays',
    description: 'Operational workdays, shift timings, grace periods, and organization holiday calendar',
    iconName: 'CalendarClock',
    requiresAdmin: true,
  },
  {
    id: 'office_network',
    label: 'Office Network Verification',
    shortLabel: 'Office Network',
    description: 'Authorized office internet egress IPs, security review status, and WFO check-in policy',
    iconName: 'Wifi',
    requiresAdmin: true,
  },
  {
    id: 'crm_defaults',
    label: 'CRM Operational Preferences',
    shortLabel: 'CRM Defaults',
    description: 'Default priorities, assignment squads, reminder thresholds, and review cadences',
    iconName: 'Sliders',
    requiresAdmin: true,
  },
  {
    id: 'finance_defaults',
    label: 'Finance & Invoice Defaults',
    shortLabel: 'Finance Defaults',
    description: 'Standard payment terms, invoice validity, GST presets, and legal disclaimer notes',
    iconName: 'ReceiptText',
    requiresAdmin: true,
  },
  {
    id: 'notifications',
    label: 'Notification Preferences',
    shortLabel: 'Notifications',
    description: 'In-app reminder thresholds, operational alert preferences, and backend delivery readiness',
    iconName: 'Bell',
    requiresAdmin: false,
  },
  {
    id: 'security_permissions',
    label: 'Security & Access Governance',
    shortLabel: 'Security & RBAC',
    description: 'Role-based access overview, active preview session, and client-side sandbox notices',
    iconName: 'ShieldCheck',
    requiresAdmin: false,
  },
  {
    id: 'change_history',
    label: 'Settings Change History',
    shortLabel: 'Change History',
    description: 'Append-only chronological audit log of all system configuration modifications',
    iconName: 'History',
    requiresAdmin: false,
  },
] as const;

export interface CompanyProfileSettings {
  displayName: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  registeredAddress: string;
  officeAddress: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  description: string;
}

export interface BrandingSettings {
  companyName: string;
  appDisplayName: string;
  logoUrl: string | null;
  logoFileName?: string;
  themeAccent: string;
  faviconTitle: string;
  lightLogoMode: boolean;
}

export type DateDisplayFormat = 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';

export interface RegionalSettings {
  currency: 'INR';
  currencySymbol: '₹';
  numberLocale: 'en-IN';
  timezone: 'Asia/Kolkata';
  dateFormat: DateDisplayFormat;
}

export interface WorkingScheduleSettings {
  workingDays: number[]; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  weeklyOffDays: number[]; // auto-derived or explicit
  workdayStart: string; // e.g. '09:30'
  workdayEnd: string; // e.g. '18:30'
  breakDurationMinutes: number; // e.g. 60
  lateGraceMinutes: number; // e.g. 15
  standardShiftName: string;
  scheduleDescription: string;
}

export interface CRMDefaultSettings {
  leadPriority: 'Low' | 'Medium' | 'High' | 'Urgent';
  leadAssignedTeam: string;
  leadFollowupDays: number;
  prospectReviewState: 'Pending Review' | 'Verified';
  duplicateWarningEnabled: boolean;
  dealInitialStage: 'Discovery' | 'Proposal';
  dealFollowupGuidance: string;
  taskPriority: 'Low' | 'Medium' | 'High' | 'Urgent';
  taskDueReminderDays: number;
  projectPriority: 'Normal' | 'High' | 'Critical';
  projectInitialStatus: 'Planning' | 'Active';
}

export interface FinanceDefaultSettings {
  paymentTerms: 'Net 15' | 'Net 30' | 'Net 45' | 'Net 60' | 'Due on Receipt';
  invoiceDueDays: number;
  quotationValidityDays: number;
  currency: 'INR';
  defaultGstRate: number; // 18%
  defaultCgstRate: number; // 9%
  defaultSgstRate: number; // 9%
  defaultIgstRate: number; // 18%
  invoiceFooterText: string;
  quotationFooterText: string;
  demoSupplierGstin: string;
  demoSupplierPan: string;
  demoBankName: string;
  demoAccountNumber: string;
  demoIfscCode: string;
}

export interface NotificationPreferenceSettings {
  enableInAppPreview: boolean;
  taskDueReminders: boolean;
  leadFollowupReminders: boolean;
  invoiceDueAlerts: boolean;
  projectDeadlineAlerts: boolean;
  attendanceAlerts: boolean;
  documentExpiryAlerts: boolean;
  reminderTiming: 'Morning (09:00 AM IST)' | 'Afternoon (02:00 PM IST)' | 'Immediate on change';
  emailDeliveryStatus: string;
  smsDeliveryStatus: string;
  whatsappDeliveryStatus: string;
}

export interface SettingsActivityEvent {
  id: string;
  category: SettingsCategory;
  categoryLabel: string;
  fieldName: string;
  previousValue: string;
  newValue: string;
  changedBy: string;
  timestamp: string; // Formatted Asia/Kolkata IST
  reason?: string;
}

export interface AllSettingsState {
  companyProfile: CompanyProfileSettings;
  branding: BrandingSettings;
  regional: RegionalSettings;
  workingSchedule: WorkingScheduleSettings;
  holidays: AttendanceHoliday[];
  crmDefaults: CRMDefaultSettings;
  financeDefaults: FinanceDefaultSettings;
  notifications: NotificationPreferenceSettings;
}

export interface SettingsValidationErrors {
  [category: string]: {
    [fieldName: string]: string;
  };
}
