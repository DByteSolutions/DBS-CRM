/**
 * Dream Byte Solutions — System Settings Page Route
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 * Route: /admin/settings
 */

'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useSettings } from '@/context/SettingsContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { SystemSettingsHeader } from '@/components/modules/settings/SystemSettingsHeader';
import { SettingsCategoryNavigation } from '@/components/modules/settings/SettingsCategoryNavigation';
import { SettingsAccessRestricted } from '@/components/modules/settings/SettingsAccessRestricted';
import { CompanyProfileSettings } from '@/components/modules/settings/CompanyProfileSettings';
import { BrandingSettings } from '@/components/modules/settings/BrandingSettings';
import { WorkingScheduleSettings } from '@/components/modules/settings/WorkingScheduleSettings';
import { OfficeNetworkSettings } from '@/components/modules/settings/OfficeNetworkSettings';
import { HolidayManagement } from '@/components/modules/settings/HolidayManagement';
import { CRMPreferencesSettings } from '@/components/modules/settings/CRMPreferencesSettings';
import { FinanceDefaultsSettings } from '@/components/modules/settings/FinanceDefaultsSettings';
import { NotificationPreferences } from '@/components/modules/settings/NotificationPreferences';
import { SecuritySettingsInfo } from '@/components/modules/settings/SecuritySettingsInfo';
import { SettingsHistory } from '@/components/modules/settings/SettingsHistory';

export default function SystemSettingsPage() {
  const { activeCategory } = useSettings();
  const { role } = useRolePreview();

  // Route-level authorization check:
  // Super Admin has full governance over System Settings.
  // Other roles attempting access see dedicated access restricted security gate.
  const isAuthorized = role === 'SUPER_ADMIN';

  return (
    <PageContainer>
      <div className="space-y-6">
        <SystemSettingsHeader />

        {!isAuthorized ? (
          <SettingsAccessRestricted />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            {/* Left Column: Vertical Category Nav (Desktop) / Dropdown (Mobile) */}
            <aside className="lg:col-span-1">
              <div className="sticky top-6 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
                <div className="px-3 py-2 mb-1 border-b border-slate-100 hidden lg:block">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Configuration Menu
                  </span>
                </div>
                <SettingsCategoryNavigation />
              </div>
            </aside>

            {/* Right Column: Active Category Form / Content */}
            <main className="lg:col-span-3">
              {activeCategory === 'company_profile' && <CompanyProfileSettings />}
              {activeCategory === 'branding' && <BrandingSettings />}
              {activeCategory === 'working_schedule' && (
                <div className="space-y-6">
                  <WorkingScheduleSettings />
                  <HolidayManagement />
                </div>
              )}
              {activeCategory === 'office_network' && <OfficeNetworkSettings />}
              {activeCategory === 'crm_defaults' && <CRMPreferencesSettings />}
              {activeCategory === 'finance_defaults' && <FinanceDefaultsSettings />}
              {activeCategory === 'notifications' && <NotificationPreferences />}
              {activeCategory === 'security_permissions' && <SecuritySettingsInfo />}
              {activeCategory === 'change_history' && <SettingsHistory />}
            </main>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
