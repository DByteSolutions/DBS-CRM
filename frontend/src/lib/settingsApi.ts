import { apiRequest } from '@/lib/apiClient';
import {
  BrandingSettings,
  CompanyProfileSettings,
  CRMDefaultSettings,
  FinanceDefaultSettings,
  NotificationPreferenceSettings,
  RegionalSettings,
  SettingsActivityEvent,
  WorkingScheduleSettings,
} from '@/types/settings';

export interface BackendHoliday {
  id: string;
  date: string;
  name: string;
  isMandatory: boolean;
  description?: string;
  year: number;
}

export interface BackendSystemSettings {
  settingsKey: string;
  version: number;
  effectiveFrom: string;
  companyProfile: CompanyProfileSettings;
  branding: BrandingSettings;
  regional: RegionalSettings;
  workingSchedule: WorkingScheduleSettings;
  crmDefaults: CRMDefaultSettings;
  financeDefaults: FinanceDefaultSettings;
  notifications: NotificationPreferenceSettings;
  changeHistory: SettingsActivityEvent[];
}

export async function fetchSystemSettings(): Promise<{
  settings: BackendSystemSettings;
  holidays: BackendHoliday[];
}> {
  return apiRequest<{ settings: BackendSystemSettings; holidays: BackendHoliday[] }>(
    '/settings',
    { method: 'GET' }
  );
}

export async function updateOrganizationSettings(
  payload: Partial<CompanyProfileSettings> & { expectedVersion?: number; reason?: string }
): Promise<{ settings: BackendSystemSettings }> {
  return apiRequest<{ settings: BackendSystemSettings }>('/settings/organization', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateBrandingSettings(
  payload: Partial<BrandingSettings> & { expectedVersion?: number; reason?: string }
): Promise<{ settings: BackendSystemSettings }> {
  return apiRequest<{ settings: BackendSystemSettings }>('/settings/branding', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updatePreferencesSettings(payload: {
  regional?: Partial<RegionalSettings>;
  crmDefaults?: Partial<CRMDefaultSettings>;
  financeDefaults?: Partial<FinanceDefaultSettings>;
  notifications?: Partial<NotificationPreferenceSettings>;
  expectedVersion?: number;
  reason?: string;
}): Promise<{ settings: BackendSystemSettings }> {
  return apiRequest<{ settings: BackendSystemSettings }>('/settings/preferences', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateWorkingScheduleSettings(
  payload: Partial<WorkingScheduleSettings> & { expectedVersion?: number; reason?: string }
): Promise<{ settings: BackendSystemSettings }> {
  return apiRequest<{ settings: BackendSystemSettings }>('/settings/working-schedule', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createBackendHoliday(payload: {
  date: string;
  name: string;
  isMandatory?: boolean;
  description?: string;
  reason?: string;
}): Promise<{ holiday: BackendHoliday }> {
  return apiRequest<{ holiday: BackendHoliday }>('/settings/holidays', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateBackendHoliday(
  id: string,
  payload: {
    date?: string;
    name?: string;
    isMandatory?: boolean;
    description?: string;
    reason?: string;
  }
): Promise<{ holiday: BackendHoliday }> {
  return apiRequest<{ holiday: BackendHoliday }>(`/settings/holidays/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteBackendHoliday(id: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/settings/holidays/${id}`, {
    method: 'DELETE',
  });
}
