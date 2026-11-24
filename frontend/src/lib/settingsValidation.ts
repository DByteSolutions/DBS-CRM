/**
 * Dream Byte Solutions — Settings Validation Rules
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

import {
  CompanyProfileSettings,
  WorkingScheduleSettings,
  FinanceDefaultSettings,
  BrandingSettings,
} from '@/types/settings';
import { AttendanceHoliday } from '@/types/attendance';

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export function validateCompanyProfile(profile: CompanyProfileSettings): ValidationResult {
  const errors: Record<string, string> = {};

  if (!profile.displayName || profile.displayName.trim().length < 2) {
    errors.displayName = 'Company display name must be at least 2 characters.';
  }

  if (!profile.legalName || profile.legalName.trim().length < 3) {
    errors.legalName = 'Legal business name must be at least 3 characters.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!profile.email || !emailRegex.test(profile.email.trim())) {
    errors.email = 'Please provide a valid company contact email address.';
  }

  const phoneDigits = profile.phone ? profile.phone.replace(/\D/g, '') : '';
  if (!profile.phone || phoneDigits.length < 8) {
    errors.phone = 'Phone number must contain at least 8 digits.';
  }

  if (!profile.city || profile.city.trim().length === 0) {
    errors.city = 'City is required.';
  }

  if (!profile.state || profile.state.trim().length === 0) {
    errors.state = 'State is required.';
  }

  if (!profile.country || profile.country.trim().length === 0) {
    errors.country = 'Country is required.';
  }

  const pinDigits = profile.postalCode ? profile.postalCode.replace(/\D/g, '') : '';
  if (!profile.postalCode || pinDigits.length < 4) {
    errors.postalCode = 'Postal / PIN code must have at least 4 digits.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateWorkingSchedule(schedule: WorkingScheduleSettings): ValidationResult {
  const errors: Record<string, string> = {};

  if (!schedule.workingDays || schedule.workingDays.length === 0) {
    errors.workingDays = 'At least one operational working day must be selected.';
  }

  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  if (!schedule.workdayStart || !timeRegex.test(schedule.workdayStart)) {
    errors.workdayStart = 'Workday start time must be in HH:MM format (e.g. 09:30).';
  }

  if (!schedule.workdayEnd || !timeRegex.test(schedule.workdayEnd)) {
    errors.workdayEnd = 'Workday end time must be in HH:MM format (e.g. 18:30).';
  }

  if (schedule.workdayStart && schedule.workdayEnd && timeRegex.test(schedule.workdayStart) && timeRegex.test(schedule.workdayEnd)) {
    const [startH, startM] = schedule.workdayStart.split(':').map(Number);
    const [endH, endM] = schedule.workdayEnd.split(':').map(Number);
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    if (endMins <= startMins) {
      errors.workdayEnd = 'Workday end time must be after workday start time.';
    } else {
      const shiftSpan = endMins - startMins;
      const breakMins = Number(schedule.breakDurationMinutes) || 0;
      if (shiftSpan < breakMins + 60) {
        errors.breakDurationMinutes = 'Shift duration must exceed break duration by at least 60 minutes.';
      }
    }
  }

  if (schedule.breakDurationMinutes < 0 || schedule.breakDurationMinutes > 180) {
    errors.breakDurationMinutes = 'Break duration must be between 0 and 180 minutes.';
  }

  if (schedule.lateGraceMinutes < 0 || schedule.lateGraceMinutes > 60) {
    errors.lateGraceMinutes = 'Late arrival grace period must be between 0 and 60 minutes.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateHoliday(
  holiday: Partial<AttendanceHoliday>,
  existingHolidays: AttendanceHoliday[],
  isEditing = false,
  originalDate?: string
): ValidationResult {
  const errors: Record<string, string> = {};

  if (!holiday.name || holiday.name.trim().length < 2) {
    errors.name = 'Holiday title must be at least 2 characters.';
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!holiday.date || !dateRegex.test(holiday.date)) {
    errors.date = 'Holiday date must be in YYYY-MM-DD format.';
  } else {
    // Duplicate check
    const isDuplicate = existingHolidays.some((h) => {
      if (isEditing && originalDate && h.date === originalDate) {
        return false;
      }
      return h.date === holiday.date;
    });

    if (isDuplicate) {
      errors.date = `A holiday is already scheduled for date ${holiday.date}.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateFinanceDefaults(defaults: FinanceDefaultSettings): ValidationResult {
  const errors: Record<string, string> = {};

  if (!defaults.invoiceDueDays || defaults.invoiceDueDays < 1 || defaults.invoiceDueDays > 180) {
    errors.invoiceDueDays = 'Invoice due days must be between 1 and 180 days.';
  }

  if (!defaults.quotationValidityDays || defaults.quotationValidityDays < 1 || defaults.quotationValidityDays > 180) {
    errors.quotationValidityDays = 'Quotation validity period must be between 1 and 180 days.';
  }

  if (defaults.defaultGstRate < 0 || defaults.defaultGstRate > 40) {
    errors.defaultGstRate = 'Standard GST rate must be between 0% and 40%.';
  }

  if (defaults.defaultCgstRate + defaults.defaultSgstRate !== defaults.defaultGstRate) {
    errors.defaultCgstRate = `Sum of CGST (${defaults.defaultCgstRate}%) and SGST (${defaults.defaultSgstRate}%) must equal total GST (${defaults.defaultGstRate}%).`;
  }

  if (defaults.defaultIgstRate !== defaults.defaultGstRate) {
    errors.defaultIgstRate = `Inter-state IGST rate (${defaults.defaultIgstRate}%) must equal total GST (${defaults.defaultGstRate}%).`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateBranding(branding: BrandingSettings): ValidationResult {
  const errors: Record<string, string> = {};

  if (!branding.companyName || branding.companyName.trim().length < 2) {
    errors.companyName = 'Company name must be at least 2 characters.';
  }

  if (!branding.appDisplayName || branding.appDisplayName.trim().length < 2) {
    errors.appDisplayName = 'Application display title must be at least 2 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
