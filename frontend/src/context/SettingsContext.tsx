/**
 * Dream Byte Solutions — Centralized System Settings Context
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import {
  SettingsCategory,
  CompanyProfileSettings,
  BrandingSettings,
  RegionalSettings,
  WorkingScheduleSettings,
  CRMDefaultSettings,
  FinanceDefaultSettings,
  NotificationPreferenceSettings,
  SettingsActivityEvent,
} from '@/types/settings';
import { AttendanceHoliday, AttendanceSchedule } from '@/types/attendance';
import {
  DEFAULT_COMPANY_PROFILE,
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_REGIONAL_SETTINGS,
  DEFAULT_WORKING_SCHEDULE,
  DEFAULT_CRM_DEFAULTS,
  DEFAULT_FINANCE_DEFAULTS,
  DEFAULT_NOTIFICATION_PREFERENCES,
  INITIAL_SETTINGS_ACTIVITY_EVENTS,
} from '@/mocks/settings';
import { INITIAL_HOLIDAYS_2026 } from '@/mocks/attendance';
import {
  getAttendanceScheduleContract,
  deriveWeeklyOffDays,
} from '@/lib/settingsSelectors';
import {
  validateCompanyProfile,
  validateWorkingSchedule,
  validateHoliday,
  validateFinanceDefaults,
  validateBranding,
} from '@/lib/settingsValidation';
import { useRolePreview } from './RolePreviewContext';
import { useAuth } from './AuthContext';
import {
  BackendSystemSettings,
  createBackendHoliday,
  deleteBackendHoliday,
  fetchSystemSettings,
  updateBackendHoliday,
  updateBrandingSettings,
  updateOrganizationSettings,
  updatePreferencesSettings,
  updateWorkingScheduleSettings,
} from '@/lib/settingsApi';

interface SettingsContextType {
  // Active Navigation
  activeCategory: SettingsCategory;
  setActiveCategory: (cat: SettingsCategory) => void;

  // Domain Configurations
  companyProfile: CompanyProfileSettings;
  branding: BrandingSettings;
  regional: RegionalSettings;
  workingSchedule: WorkingScheduleSettings;
  holidays: AttendanceHoliday[];
  crmDefaults: CRMDefaultSettings;
  financeDefaults: FinanceDefaultSettings;
  notifications: NotificationPreferenceSettings;
  activityHistory: SettingsActivityEvent[];

  // Reusable Attendance Contract (Consumed by AttendanceContext)
  attendanceScheduleContract: AttendanceSchedule;

  // Status Notification
  statusMessage: { type: 'success' | 'error'; text: string } | null;
  clearStatusMessage: () => void;

  // Authorization Check
  canEditCategory: (cat: SettingsCategory) => boolean;

  // Mutation Actions
  updateCompanyProfile: (
    data: Partial<CompanyProfileSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  updateBranding: (
    data: Partial<BrandingSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  updateRegional: (
    data: Partial<RegionalSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  updateWorkingSchedule: (
    data: Partial<WorkingScheduleSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  addHoliday: (
    holiday: AttendanceHoliday,
    reason?: string
  ) => { success: boolean; error?: string };

  updateHoliday: (
    originalDate: string,
    updated: AttendanceHoliday,
    reason?: string
  ) => { success: boolean; error?: string };

  removeHoliday: (
    date: string,
    reason?: string
  ) => { success: boolean; error?: string };

  updateCRMDefaults: (
    data: Partial<CRMDefaultSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  updateFinanceDefaults: (
    data: Partial<FinanceDefaultSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  updateNotificationPreferences: (
    data: Partial<NotificationPreferenceSettings>,
    reason?: string
  ) => { success: boolean; errors?: Record<string, string> };

  // Reset Actions
  resetToDefaults: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role } = useRolePreview();
  const { isAuthenticated, effectiveGrants } = useAuth();
  const canViewBackendSettings = Boolean(
    isAuthenticated && effectiveGrants?.modules.settings?.actions.includes('view')
  );
  const canEditBackendSettings = Boolean(
    isAuthenticated && effectiveGrants?.modules.settings?.actions.includes('edit')
  );

  // Active Category tab
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('company_profile');
  const [settingsVersion, setSettingsVersion] = useState<number>(1);
  const [holidayIdMap, setHolidayIdMap] = useState<Record<string, string>>({});

  // Core domain configurations in-memory state
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileSettings>(DEFAULT_COMPANY_PROFILE);
  const [branding, setBranding] = useState<BrandingSettings>(DEFAULT_BRANDING_SETTINGS);
  const [regional, setRegional] = useState<RegionalSettings>(DEFAULT_REGIONAL_SETTINGS);
  const [workingSchedule, setWorkingSchedule] = useState<WorkingScheduleSettings>(DEFAULT_WORKING_SCHEDULE);
  const [holidays, setHolidays] = useState<AttendanceHoliday[]>(INITIAL_HOLIDAYS_2026);
  const [crmDefaults, setCrmDefaults] = useState<CRMDefaultSettings>(DEFAULT_CRM_DEFAULTS);
  const [financeDefaults, setFinanceDefaults] = useState<FinanceDefaultSettings>(DEFAULT_FINANCE_DEFAULTS);
  const [notifications, setNotifications] = useState<NotificationPreferenceSettings>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [activityHistory, setActivityHistory] = useState<SettingsActivityEvent[]>(INITIAL_SETTINGS_ACTIVITY_EVENTS);

  // Status feedback toast/banner
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const clearStatusMessage = useCallback(() => {
    setStatusMessage(null);
  }, []);

  const applyBackendSettings = useCallback((s: BackendSystemSettings) => {
    setSettingsVersion(s.version);
    setCompanyProfile(s.companyProfile);
    setBranding(s.branding);
    setRegional(s.regional);
    setWorkingSchedule(s.workingSchedule);
    setCrmDefaults(s.crmDefaults);
    setFinanceDefaults(s.financeDefaults);
    setNotifications(s.notifications);
    if (Array.isArray(s.changeHistory)) {
      setActivityHistory(
        s.changeHistory.map((h, idx) => ({
          id: `srv-hist-${idx}-${h.timestamp}`,
          category: (h.category as SettingsCategory) || 'company_profile',
          categoryLabel: h.category,
          fieldName: h.fieldName,
          previousValue: h.previousValue,
          newValue: h.newValue,
          changedBy: h.changedBy,
          timestamp: h.timestamp,
          reason: h.reason,
        }))
      );
    }
  }, []);

  useEffect(() => {
    if (!canViewBackendSettings) return;
    let cancelled = false;
    void fetchSystemSettings()
      .then((res) => {
        if (cancelled) return;
        applyBackendSettings(res.settings);
        const idMap: Record<string, string> = {};
        const mappedHolidays: AttendanceHoliday[] = res.holidays.map((h) => {
          idMap[h.date] = h.id;
          return {
            date: h.date,
            name: h.name,
            isMandatory: h.isMandatory,
            description: h.description,
          };
        });
        setHolidayIdMap(idMap);
        setHolidays(mappedHolidays);
      })
      .catch((err) => {
        if (cancelled) return;
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to load system settings from server.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [canViewBackendSettings, applyBackendSettings]);

  // Helper to log changes to append-only audit history
  const logActivityEvent = useCallback(
    (
      category: SettingsCategory,
      categoryLabel: string,
      fieldName: string,
      previousValue: string,
      newValue: string,
      reason?: string
    ) => {
      const now = new Date();
      const timeStr = `${now.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })} ${now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })} IST`;

      const actorName =
        role === 'SUPER_ADMIN'
          ? 'Aditya Sharma (CTO / Super Admin)'
          : role === 'HR'
          ? 'Neha Kapoor (HR Lead)'
          : role === 'FINANCE'
          ? 'Vikram Malhotra (Finance Lead)'
          : 'Authenticated User';

      const newEvent: SettingsActivityEvent = {
        id: `cfg-act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        category,
        categoryLabel,
        fieldName,
        previousValue,
        newValue,
        changedBy: actorName,
        timestamp: timeStr,
        reason: reason || 'Demonstration configuration update in session',
      };

      setActivityHistory((prev) => [newEvent, ...prev]);
    },
    [role]
  );

  // Authorization check per category
  const canEditCategory = useCallback(
    (cat: SettingsCategory): boolean => {
      if (role === 'SUPER_ADMIN') return true;
      if (cat === 'working_schedule' && role === 'HR') return true;
      if (cat === 'finance_defaults' && role === 'FINANCE') return true;
      if (cat === 'notifications') return true; // User can tune their reminder preferences
      return false;
    },
    [role]
  );

  // Derived Attendance Schedule Contract
  const attendanceScheduleContract = useMemo(() => {
    return getAttendanceScheduleContract(workingSchedule);
  }, [workingSchedule]);

  // 1. Update Company Profile
  const updateCompanyProfile = useCallback(
    (data: Partial<CompanyProfileSettings>, reason?: string) => {
      if (!canEditCategory('company_profile')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Super Admin role required to modify company profile.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      const merged = { ...companyProfile, ...data };
      const validation = validateCompanyProfile(merged);
      if (!validation.isValid) {
        setStatusMessage({ type: 'error', text: 'Validation failed: Please correct the highlighted errors.' });
        return { success: false, errors: validation.errors };
      }

      // Detect changed fields and log audit
      Object.keys(data).forEach((key) => {
        const k = key as keyof CompanyProfileSettings;
        if (companyProfile[k] !== merged[k]) {
          logActivityEvent(
            'company_profile',
            'General & Company Profile',
            k,
            String(companyProfile[k]),
            String(merged[k]),
            reason
          );
        }
      });

      setCompanyProfile(merged);
      if (canEditBackendSettings) {
        void updateOrganizationSettings({ ...data, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Company profile saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save company profile.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Company profile updated in this demo session.' });
      }
      return { success: true };
    },
    [canEditCategory, companyProfile, logActivityEvent, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 2. Update Branding
  const updateBranding = useCallback(
    (data: Partial<BrandingSettings>, reason?: string) => {
      if (!canEditCategory('branding')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Super Admin role required to modify corporate branding.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      const merged = { ...branding, ...data };
      const validation = validateBranding(merged);
      if (!validation.isValid) {
        setStatusMessage({ type: 'error', text: 'Validation failed: Please correct branding fields.' });
        return { success: false, errors: validation.errors };
      }

      Object.keys(data).forEach((key) => {
        const k = key as keyof BrandingSettings;
        if (branding[k] !== merged[k]) {
          logActivityEvent(
            'branding',
            'Company Branding & Theme',
            k,
            String(branding[k]),
            String(merged[k]),
            reason
          );
        }
      });

      setBranding(merged);
      if (canEditBackendSettings) {
        void updateBrandingSettings({ ...data, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Company branding saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save branding.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Company branding updated in this demo session.' });
      }
      return { success: true };
    },
    [branding, canEditCategory, logActivityEvent, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 3. Update Regional Settings
  const updateRegional = useCallback(
    (data: Partial<RegionalSettings>, reason?: string) => {
      if (!canEditCategory('company_profile')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Super Admin role required to modify regional settings.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      // Guarantee fixed regional standards (INR, ₹, en-IN, Asia/Kolkata)
      const merged: RegionalSettings = {
        ...regional,
        ...data,
        currency: 'INR',
        currencySymbol: '₹',
        numberLocale: 'en-IN',
        timezone: 'Asia/Kolkata',
      };

      if (regional.dateFormat !== merged.dateFormat) {
        logActivityEvent(
          'company_profile',
          'General & Company Profile',
          'dateFormat',
          regional.dateFormat,
          merged.dateFormat,
          reason || 'Updated date display formatting preference'
        );
      }

      setRegional(merged);
      if (canEditBackendSettings) {
        void updatePreferencesSettings({ regional: merged, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Regional preferences saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save regional preferences.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Regional preferences updated in this demo session.' });
      }
      return { success: true };
    },
    [canEditCategory, logActivityEvent, regional, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 4. Update Working Schedule
  const updateWorkingSchedule = useCallback(
    (data: Partial<WorkingScheduleSettings>, reason?: string) => {
      if (!canEditCategory('working_schedule')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Insufficient privileges to update working schedule.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      // Auto-derive weekly offs if workingDays changed and weeklyOffs not explicitly provided
      const workingDays = data.workingDays || workingSchedule.workingDays;
      const derivedOffs = deriveWeeklyOffDays(workingDays);

      const merged: WorkingScheduleSettings = {
        ...workingSchedule,
        ...data,
        weeklyOffDays: data.weeklyOffDays || derivedOffs,
      };

      const validation = validateWorkingSchedule(merged);
      if (!validation.isValid) {
        setStatusMessage({ type: 'error', text: 'Validation failed: Please correct shift schedule parameters.' });
        return { success: false, errors: validation.errors };
      }

      Object.keys(data).forEach((key) => {
        const k = key as keyof WorkingScheduleSettings;
        if (JSON.stringify(workingSchedule[k]) !== JSON.stringify(merged[k])) {
          logActivityEvent(
            'working_schedule',
            'Working Hours & Holidays',
            k,
            JSON.stringify(workingSchedule[k]),
            JSON.stringify(merged[k]),
            reason || 'Operational working schedule updated'
          );
        }
      });

      setWorkingSchedule(merged);
      if (canEditBackendSettings) {
        void updateWorkingScheduleSettings({ ...merged, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Working schedule saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save working schedule.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Working schedule updated in this demo session.' });
      }
      return { success: true };
    },
    [canEditCategory, logActivityEvent, workingSchedule, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 5. Add Holiday
  const addHoliday = useCallback(
    (holiday: AttendanceHoliday, reason?: string) => {
      if (!canEditCategory('working_schedule')) {
        return { success: false, error: 'Unauthorized: Insufficient privileges to manage holidays.' };
      }

      const validation = validateHoliday(holiday, holidays);
      if (!validation.isValid) {
        return { success: false, error: Object.values(validation.errors)[0] };
      }

      const newHolidays = [...holidays, holiday].sort((a, b) => a.date.localeCompare(b.date));
      setHolidays(newHolidays);

      logActivityEvent(
        'working_schedule',
        'Working Hours & Holidays',
        'addHoliday',
        'None',
        `${holiday.name} (${holiday.date})`,
        reason || 'Added organization holiday'
      );

      if (canEditBackendSettings) {
        void createBackendHoliday({
          date: holiday.date,
          name: holiday.name,
          isMandatory: holiday.isMandatory ?? true,
          description: holiday.description,
          reason,
        })
          .then((h) => {
            setHolidayIdMap((prev) => ({ ...prev, [h.holiday.date]: h.holiday.id }));
            setStatusMessage({ type: 'success', text: `Holiday "${holiday.name}" scheduled successfully.` });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save holiday.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: `Holiday "${holiday.name}" scheduled successfully.` });
      }
      return { success: true };
    },
    [canEditCategory, holidays, logActivityEvent, canEditBackendSettings, holidayIdMap]
  );

  // 6. Update Holiday
  const updateHoliday = useCallback(
    (originalDate: string, updated: AttendanceHoliday, reason?: string) => {
      if (!canEditCategory('working_schedule')) {
        return { success: false, error: 'Unauthorized: Insufficient privileges to modify holidays.' };
      }

      const validation = validateHoliday(updated, holidays, true, originalDate);
      if (!validation.isValid) {
        return { success: false, error: Object.values(validation.errors)[0] };
      }

      const prev = holidays.find((h) => h.date === originalDate);
      const updatedList = holidays
        .map((h) => (h.date === originalDate ? updated : h))
        .sort((a, b) => a.date.localeCompare(b.date));

      setHolidays(updatedList);

      logActivityEvent(
        'working_schedule',
        'Working Hours & Holidays',
        'updateHoliday',
        prev ? `${prev.name} (${prev.date})` : originalDate,
        `${updated.name} (${updated.date})`,
        reason || 'Updated organization holiday details'
      );

      if (canEditBackendSettings) {
        const holidayId = holidayIdMap[originalDate];
        if (holidayId) {
          void updateBackendHoliday(holidayId, {
            date: updated.date,
            name: updated.name,
            isMandatory: updated.isMandatory,
            description: updated.description,
            reason,
          })
            .then((h) => {
              setHolidayIdMap((prev) => {
                const next = { ...prev };
                delete next[originalDate];
                next[h.holiday.date] = h.holiday.id;
                return next;
              });
              setStatusMessage({ type: 'success', text: `Holiday "${updated.name}" updated successfully.` });
            })
            .catch((err) => {
              setStatusMessage({
                type: 'error',
                text: err instanceof Error ? err.message : 'Failed to update holiday.',
              });
            });
        } else {
          setStatusMessage({ type: 'success', text: `Holiday "${updated.name}" updated successfully.` });
        }
      } else {
        setStatusMessage({ type: 'success', text: `Holiday "${updated.name}" updated successfully.` });
      }
      return { success: true };
    },
    [canEditCategory, holidays, logActivityEvent, canEditBackendSettings, holidayIdMap]
  );

  // 7. Remove Holiday
  const removeHoliday = useCallback(
    (date: string, reason?: string) => {
      if (!canEditCategory('working_schedule')) {
        return { success: false, error: 'Unauthorized: Insufficient privileges to remove holidays.' };
      }

      const prev = holidays.find((h) => h.date === date);
      if (!prev) {
        return { success: false, error: 'Holiday not found.' };
      }

      const updatedList = holidays.filter((h) => h.date !== date);
      setHolidays(updatedList);

      logActivityEvent(
        'working_schedule',
        'Working Hours & Holidays',
        'removeHoliday',
        `${prev.name} (${prev.date})`,
        'Removed',
        reason || 'Removed organization holiday'
      );

      if (canEditBackendSettings) {
        const holidayId = holidayIdMap[date];
        if (holidayId) {
          void deleteBackendHoliday(holidayId)
            .then(() => {
              setHolidayIdMap((p) => {
                const next = { ...p };
                delete next[date];
                return next;
              });
              setStatusMessage({ type: 'success', text: `Holiday "${prev.name}" removed.` });
            })
            .catch((err) => {
              setStatusMessage({
                type: 'error',
                text: err instanceof Error ? err.message : 'Failed to delete holiday.',
              });
            });
        } else {
          setStatusMessage({ type: 'success', text: `Holiday "${prev.name}" removed.` });
        }
      } else {
        setStatusMessage({ type: 'success', text: `Holiday "${prev.name}" removed.` });
      }
      return { success: true };
    },
    [canEditCategory, holidays, logActivityEvent, canEditBackendSettings, holidayIdMap]
  );

  // 8. Update CRM Defaults
  const updateCRMDefaults = useCallback(
    (data: Partial<CRMDefaultSettings>, reason?: string) => {
      if (!canEditCategory('crm_defaults')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Super Admin role required to modify CRM defaults.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      const merged = { ...crmDefaults, ...data };

      Object.keys(data).forEach((key) => {
        const k = key as keyof CRMDefaultSettings;
        if (crmDefaults[k] !== merged[k]) {
          logActivityEvent(
            'crm_defaults',
            'CRM Operational Preferences',
            k,
            String(crmDefaults[k]),
            String(merged[k]),
            reason || 'Operational CRM default preference updated'
          );
        }
      });

      setCrmDefaults(merged);
      if (canEditBackendSettings) {
        void updatePreferencesSettings({ crmDefaults: merged, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'CRM operational preferences saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save CRM defaults.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'CRM operational preferences updated in this demo session.' });
      }
      return { success: true };
    },
    [canEditCategory, crmDefaults, logActivityEvent, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 9. Update Finance Defaults
  const updateFinanceDefaults = useCallback(
    (data: Partial<FinanceDefaultSettings>, reason?: string) => {
      if (!canEditCategory('finance_defaults')) {
        setStatusMessage({ type: 'error', text: 'Unauthorized: Insufficient privileges to modify finance defaults.' });
        return { success: false, errors: { form: 'Unauthorized action' } };
      }

      const merged = { ...financeDefaults, ...data, currency: 'INR' as const };
      const validation = validateFinanceDefaults(merged);
      if (!validation.isValid) {
        setStatusMessage({ type: 'error', text: 'Validation failed: Please check GST rate and validity parameters.' });
        return { success: false, errors: validation.errors };
      }

      Object.keys(data).forEach((key) => {
        const k = key as keyof FinanceDefaultSettings;
        if (financeDefaults[k] !== merged[k]) {
          logActivityEvent(
            'finance_defaults',
            'Finance & Invoice Defaults',
            k,
            String(financeDefaults[k]),
            String(merged[k]),
            reason || 'Standard finance preset updated'
          );
        }
      });

      setFinanceDefaults(merged);
      if (canEditBackendSettings) {
        void updatePreferencesSettings({ financeDefaults: merged, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Finance and billing defaults saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save finance defaults.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Finance and billing defaults updated in this demo session.' });
      }
      return { success: true };
    },
    [canEditCategory, financeDefaults, logActivityEvent, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // 10. Update Notification Preferences
  const updateNotificationPreferences = useCallback(
    (data: Partial<NotificationPreferenceSettings>, reason?: string) => {
      const merged = { ...notifications, ...data };

      Object.keys(data).forEach((key) => {
        const k = key as keyof NotificationPreferenceSettings;
        if (notifications[k] !== merged[k]) {
          logActivityEvent(
            'notifications',
            'Notification Preferences',
            k,
            String(notifications[k]),
            String(merged[k]),
            reason || 'Notification alert setting updated'
          );
        }
      });

      setNotifications(merged);
      if (canEditBackendSettings) {
        void updatePreferencesSettings({ notifications: merged, expectedVersion: settingsVersion, reason })
          .then((res) => {
            applyBackendSettings(res.settings);
            setStatusMessage({ type: 'success', text: 'Notification preferences saved.' });
          })
          .catch((err) => {
            setStatusMessage({
              type: 'error',
              text: err instanceof Error ? err.message : 'Failed to save notification preferences.',
            });
          });
      } else {
        setStatusMessage({ type: 'success', text: 'Notification preferences updated in this demo session.' });
      }
      return { success: true };
    },
    [logActivityEvent, notifications, canEditBackendSettings, settingsVersion, applyBackendSettings]
  );

  // Reset to initial baseline defaults
  const resetToDefaults = useCallback(() => {
    if (role !== 'SUPER_ADMIN') {
      setStatusMessage({ type: 'error', text: 'Unauthorized: Only Super Administrator can reset system settings.' });
      return;
    }

    setCompanyProfile(DEFAULT_COMPANY_PROFILE);
    setBranding(DEFAULT_BRANDING_SETTINGS);
    setRegional(DEFAULT_REGIONAL_SETTINGS);
    setWorkingSchedule(DEFAULT_WORKING_SCHEDULE);
    setHolidays(INITIAL_HOLIDAYS_2026);
    setCrmDefaults(DEFAULT_CRM_DEFAULTS);
    setFinanceDefaults(DEFAULT_FINANCE_DEFAULTS);
    setNotifications(DEFAULT_NOTIFICATION_PREFERENCES);

    logActivityEvent(
      'company_profile',
      'General & Company Profile',
      'allSettings',
      'Modified',
      'Reset to System Defaults',
      'Super Admin initiated system settings baseline reset'
    );

    setStatusMessage({ type: 'success', text: 'All system settings have been reset to factory baseline defaults.' });
  }, [role, logActivityEvent]);

  return (
    <SettingsContext.Provider
      value={{
        activeCategory,
        setActiveCategory,
        companyProfile,
        branding,
        regional,
        workingSchedule,
        holidays,
        crmDefaults,
        financeDefaults,
        notifications,
        activityHistory,
        attendanceScheduleContract,
        statusMessage,
        clearStatusMessage,
        canEditCategory,
        updateCompanyProfile,
        updateBranding,
        updateRegional,
        updateWorkingSchedule,
        addHoliday,
        updateHoliday,
        removeHoliday,
        updateCRMDefaults,
        updateFinanceDefaults,
        updateNotificationPreferences,
        resetToDefaults,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useOptionalSettings = (): SettingsContextType | undefined => {
  return useContext(SettingsContext);
};

export const useSettings = (): SettingsContextType => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
