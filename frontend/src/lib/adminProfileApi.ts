import { apiRequest, getApiBaseUrl } from './apiClient';

export interface AdminProfileOverview {
  profile: {
    userId: string;
    employeeId: string;
    employeeCode: string;
    fullName: string;
    email: string;
    workEmail: string;
    workPhone: string;
    alternatePhone: string;
    dateOfBirth: string;
    gender: string;
    address: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      country?: string;
    };
    designation: string;
    department: string;
    primaryRole: string;
    roleDisplay: string;
    accountStatus: string;
    joinDate: string;
    memberSince: string;
    lastLoginAt: string | null;
    initials: string;
    avatarUrl: string;
    organizationName: string;
    mfaEnabled: boolean;
    mfaMandatory: boolean;
  };
  summary: {
    role: string;
    accessLevel: string;
    managedTeams: string;
    managedDepartments: string;
    canManagePortalSettings: boolean;
  };
}

export interface AdminSecurityOverview {
  mfa: {
    enabled: boolean;
    mandatory: boolean;
    policyMessage: string;
  };
  securityPreferences: {
    notifyNewLogins: boolean;
    requireMfaAllLogins: boolean;
  };
  recoveryOptions: {
    recoveryEmail: string;
    recoveryEmailVerified: boolean;
    recoveryPhone: string;
    recoveryPhoneVerified: boolean;
  };
  securityStatus: {
    scorePercent: number;
    strongPassword: boolean;
    mfaConfigured: boolean;
    recoveryConfigured: boolean;
    noUnusualActivity: boolean;
    recentFailedLogins: number;
  };
  activeSessions: Array<{
    id: string;
    device: string;
    browser: string;
    ipAddress: string;
    lastActivityAt: string;
    expiresAt: string;
    assuranceLevel: string;
    isCurrent: boolean;
  }>;
}

export interface AdminPreferencesData {
  notifications: {
    enabled: boolean;
    projectTaskUpdates: boolean;
    teamEmployeeUpdates: boolean;
    systemSecurityAlerts: boolean;
  };
  emailAlerts: {
    dailySummary: boolean;
    projectUpdates: boolean;
    employeeHrUpdates: boolean;
    securityAlerts: boolean;
  };
  inApp: {
    mentionsAssignments: boolean;
    approvalsRequests: boolean;
    announcements: boolean;
  };
  display: {
    language: string;
    timezone: string;
    dateFormat: 'DD MMM, YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
    currencyDisplay: string;
    theme: 'light' | 'dark' | 'system';
  };
  dashboardDefault: '/dashboard' | '/tasks' | '/projects' | '/team';
  tableDensity: 'comfortable' | 'standard' | 'compact';
}

export interface PortalSettingsData {
  organizationName: string;
  portalName: string;
  supportEmail: string;
  phone: string;
  businessAddress: string;
  website: string;
  portalLogoUrl: string;
  timezone: string;
  currency: string;
  regionalSetting: string;
}

export function resolveBackendAssetUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/v1/')) {
    return `${getApiBaseUrl().replace(/\/api\/v1\/?$/, '')}${url}`;
  }
  return url;
}

export async function fetchAdminProfileOverview(): Promise<AdminProfileOverview> {
  return apiRequest<AdminProfileOverview>('/admin/profile');
}

export async function updateAdminProfileOverview(payload: {
  fullName?: string;
  workPhone?: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    country?: string;
  };
}): Promise<AdminProfileOverview> {
  return apiRequest<AdminProfileOverview>('/admin/profile', {
    method: 'PATCH',
    body: payload,
  });
}

export async function uploadAdminAvatar(payload: {
  fileName: string;
  mimeType: string;
  fileBase64: string;
}): Promise<{ avatarUrl: string }> {
  return apiRequest<{ avatarUrl: string }>('/admin/profile/avatar', {
    method: 'POST',
    body: payload,
  });
}

export async function removeAdminAvatar(): Promise<{ avatarUrl: string }> {
  return apiRequest<{ avatarUrl: string }>('/admin/profile/avatar', {
    method: 'DELETE',
  });
}

export async function fetchAdminSecurityOverview(): Promise<AdminSecurityOverview> {
  return apiRequest<AdminSecurityOverview>('/admin/profile/security');
}

export async function changeAdminPassword(payload: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  revokeOtherSessions: boolean;
}): Promise<{ changed: boolean; revokedOtherCount: number }> {
  return apiRequest('/admin/profile/change-password', {
    method: 'POST',
    body: payload,
  });
}

export async function enrollAdminMfa(): Promise<{
  secretBase32: string;
  otpauthUri: string;
}> {
  return apiRequest('/admin/profile/mfa/enroll', { method: 'POST' });
}

export async function verifyAdminMfa(
  code: string
): Promise<{ enabled: boolean; backupCodes: string[] }> {
  return apiRequest('/admin/profile/mfa/verify', {
    method: 'POST',
    body: { code },
  });
}

export async function disableAdminMfa(payload: {
  currentPassword: string;
  code: string;
}): Promise<{ enabled: boolean }> {
  return apiRequest('/admin/profile/mfa/disable', {
    method: 'POST',
    body: payload,
  });
}

export async function updateAdminSecurityPreferences(payload: {
  notifyNewLogins?: boolean;
  requireMfaAllLogins?: boolean;
  recoveryEmail?: string;
  recoveryPhone?: string;
  currentPasswordForRecovery?: string;
}): Promise<AdminSecurityOverview> {
  return apiRequest<AdminSecurityOverview>('/admin/profile/security-preferences', {
    method: 'PATCH',
    body: payload,
  });
}

export async function fetchAdminPreferences(): Promise<AdminPreferencesData> {
  return apiRequest<AdminPreferencesData>('/admin/profile/preferences');
}

export async function updateAdminPreferences(
  payload: Partial<AdminPreferencesData>
): Promise<AdminPreferencesData> {
  return apiRequest<AdminPreferencesData>('/admin/profile/preferences', {
    method: 'PATCH',
    body: payload,
  });
}

export async function fetchPortalSettings(): Promise<PortalSettingsData> {
  return apiRequest<PortalSettingsData>('/admin/profile/portal-settings');
}

export async function updatePortalSettings(payload: {
  organizationName?: string;
  portalName?: string;
  supportEmail?: string;
  phone?: string;
  businessAddress?: string;
  website?: string;
}): Promise<PortalSettingsData> {
  return apiRequest<PortalSettingsData>('/admin/profile/portal-settings', {
    method: 'PATCH',
    body: payload,
  });
}

export async function uploadPortalLogo(payload: {
  fileName: string;
  mimeType: string;
  fileBase64: string;
}): Promise<{ portalLogoUrl: string }> {
  return apiRequest<{ portalLogoUrl: string }>('/admin/profile/portal-settings/logo', {
    method: 'POST',
    body: payload,
  });
}

export async function removePortalLogo(): Promise<{ portalLogoUrl: string }> {
  return apiRequest<{ portalLogoUrl: string }>('/admin/profile/portal-settings/logo', {
    method: 'DELETE',
  });
}

export async function revokeAdminSession(sessionId: string): Promise<{ revokedSessionId: string }> {
  return apiRequest(`/admin/profile/sessions/${sessionId}/revoke`, {
    method: 'POST',
  });
}

export async function revokeAllOtherAdminSessions(): Promise<{ revokedCount: number }> {
  return apiRequest('/admin/profile/sessions/revoke-others', {
    method: 'POST',
  });
}

export async function fetchAdminLoginHistory(params: {
  page?: number;
  limit?: number;
  result?: 'ALL' | 'ALLOWED' | 'DENIED';
  days?: number;
}): Promise<{
  items: Array<{
    id: string;
    timestamp: string;
    ipAddress: string;
    device: string;
    browser: string;
    result: 'Success' | 'Failed';
  }>;
  total: number;
  page: number;
  limit: number;
  totalLogins30d: number;
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.result) qs.set('result', params.result);
  if (params.days) qs.set('days', String(params.days));
  return apiRequest(`/admin/profile/login-history?${qs.toString()}`);
}

export async function fetchAdminActivityLogs(params: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{
  items: Array<{
    id: string;
    action: string;
    target: string;
    reason: string;
    timestamp: string;
    status: string;
  }>;
  total: number;
  page: number;
  limit: number;
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  return apiRequest(`/admin/profile/activity?${qs.toString()}`);
}
