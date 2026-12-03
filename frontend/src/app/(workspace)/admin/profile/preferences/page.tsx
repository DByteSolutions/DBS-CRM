'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Crown,
  Globe,
  LayoutGrid,
  Mail,
  MessageSquare,
  Monitor,
  Moon,
  Save,
  Sun,
  Table2,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { PageContainer } from '@/components/layout/PageContainer';
import { AdminProfileShell } from '@/components/modules/admin-profile/AdminProfileShell';
import {
  AdminPreferencesData,
  AdminProfileOverview,
  fetchAdminPreferences,
  fetchAdminProfileOverview,
  updateAdminPreferences,
} from '@/lib/adminProfileApi';

export default function AdminPreferencesPage() {
  const { themePreference, setThemePreference } = useTheme();
  const { refreshSession } = useAuth();
  const [overview, setOverview] = useState<AdminProfileOverview | null>(null);
  const [prefs, setPrefs] = useState<AdminPreferencesData | null>(null);
  const [savedPrefs, setSavedPrefs] = useState<AdminPreferencesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ov, pr] = await Promise.all([
        fetchAdminProfileOverview(),
        fetchAdminPreferences(),
      ]);
      setOverview(ov);
      setPrefs(pr);
      setSavedPrefs(pr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load preferences.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Keep Preferences theme field synchronized when TopHeader Appearance changes
  useEffect(() => {
    setPrefs((prev) =>
      prev && prev.display.theme !== themePreference
        ? { ...prev, display: { ...prev.display, theme: themePreference } }
        : prev
    );
  }, [themePreference]);

  const handleSave = async () => {
    if (!prefs) return;
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updateAdminPreferences(prefs);
      setPrefs(updated);
      setSavedPrefs(updated);
      await setThemePreference(updated.display.theme, { persist: false });
      await refreshSession();
      setSuccessMsg('Personal preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !overview || !prefs) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-72 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { summary } = overview;

  return (
    <PageContainer>
      <AdminProfileShell
        activeTab="preferences"
        title="Admin Profile — Preferences"
        subtitle="Customize your notification, display, and workspace preferences for a personalized CRM experience."
        overview={overview}
        onOverviewChange={setOverview}
      >
        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] text-xs text-[#0CA58A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left 2 Columns */}
          <div className="xl:col-span-2 space-y-4">
            {/* Notification Settings & Email Alerts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <Bell className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Notification Settings</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Control how and when you receive notifications.
                    </p>
                  </div>
                </div>
                {(
                  [
                    ['enabled', 'Enable Notifications', 'Receive important updates from the CRM'],
                    [
                      'projectTaskUpdates',
                      'Project & Task Updates',
                      'Get notified about task assignments and due dates',
                    ],
                    [
                      'teamEmployeeUpdates',
                      'Team & Employee Updates',
                      'Get updates on onboarding, leaves, and profile changes',
                    ],
                  ] as const
                ).map(([key, label, desc]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 py-1.5 cursor-pointer"
                  >
                    <span>
                      <span className="block font-semibold text-[#202844]">{label}</span>
                      <span className="text-[11px] text-[#64718A]">{desc}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={prefs.notifications[key]}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          notifications: { ...prefs.notifications, [key]: e.target.checked },
                        })
                      }
                    />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-3 py-1.5 opacity-80">
                  <span>
                    <span className="block font-semibold text-[#202844]">
                      System & Security Alerts (Required)
                    </span>
                    <span className="text-[11px] text-[#64718A]">
                      Security-critical alerts remain enabled per policy.
                    </span>
                  </span>
                  <input type="checkbox" checked disabled />
                </label>
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <Mail className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Email Alerts</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Choose which updates you want via email.
                    </p>
                  </div>
                </div>
                {(
                  [
                    ['dailySummary', 'Daily Summary', 'A daily overview of key activities'],
                    ['projectUpdates', 'Project Updates', 'Status changes and milestones'],
                    [
                      'employeeHrUpdates',
                      'Employee & HR Updates',
                      'Onboarding, leave requests, and approvals',
                    ],
                  ] as const
                ).map(([key, label, desc]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 py-1.5 cursor-pointer"
                  >
                    <span>
                      <span className="block font-semibold text-[#202844]">{label}</span>
                      <span className="text-[11px] text-[#64718A]">{desc}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={prefs.emailAlerts[key]}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          emailAlerts: { ...prefs.emailAlerts, [key]: e.target.checked },
                        })
                      }
                    />
                  </label>
                ))}
                <label className="flex items-center justify-between gap-3 py-1.5 opacity-80">
                  <span>
                    <span className="block font-semibold text-[#202844]">
                      Security Alerts (Required)
                    </span>
                    <span className="text-[11px] text-[#64718A]">
                      Login alerts and password changes.
                    </span>
                  </span>
                  <input type="checkbox" checked disabled />
                </label>
              </div>
            </div>

            {/* In-App Notifications + Display & Regional Preferences */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <MessageSquare className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">In-App Notifications</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Manage what appears in your CRM notifications.
                    </p>
                  </div>
                </div>
                {(
                  [
                    ['mentionsAssignments', 'Mentions & Assignments', 'When mentioned or assigned'],
                    ['approvalsRequests', 'Approvals & Requests', 'Leave and approval requests'],
                    ['announcements', 'Announcements', 'Company-wide system announcements'],
                  ] as const
                ).map(([key, label, desc]) => (
                  <label key={key} className="flex items-start gap-2.5 py-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.inApp[key]}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          inApp: { ...prefs.inApp, [key]: e.target.checked },
                        })
                      }
                      className="mt-0.5"
                    />
                    <span>
                      <span className="block font-semibold text-[#202844]">{label}</span>
                      <span className="text-[11px] text-[#64718A]">{desc}</span>
                    </span>
                  </label>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <Globe className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">
                      Display & Regional Preferences
                    </h3>
                    <p className="text-[11px] text-[#64718A]">
                      INR & Asia/Kolkata remain locked as CRM operational standards.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">Language</label>
                    <select
                      value={prefs.display.language}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          display: { ...prefs.display, language: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      <option value="English (India)">English (India)</option>
                      <option value="English (US)">English (US)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">Timezone</label>
                    <input
                      type="text"
                      readOnly
                      value="Asia/Kolkata (GMT+05:30)"
                      className="w-full px-2.5 py-2 rounded-xl border border-[#E6E9F5] bg-[#F7F9FF] text-[#64718A]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">Date Format</label>
                    <select
                      value={prefs.display.dateFormat}
                      onChange={(e) =>
                        setPrefs({
                          ...prefs,
                          display: {
                            ...prefs.display,
                            dateFormat: e.target.value as AdminPreferencesData['display']['dateFormat'],
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    >
                      <option value="DD MMM, YYYY">DD MMM, YYYY</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#202844] mb-1">
                      Currency Display
                    </label>
                    <input
                      type="text"
                      readOnly
                      value="INR - Indian Rupee (₹)"
                      className="w-full px-2.5 py-2 rounded-xl border border-[#E6E9F5] bg-[#F7F9FF] text-[#64718A]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">Theme</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'light', label: 'Light Mode', icon: Sun },
                        { id: 'dark', label: 'Dark Mode', icon: Moon },
                        { id: 'system', label: 'System — Follow Device', icon: Monitor },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = prefs.display.theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPrefs({
                              ...prefs,
                              display: { ...prefs.display, theme: opt.id },
                            });
                            void setThemePreference(opt.id, { persist: false });
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                            active
                              ? 'border-[#3546F3] bg-[#EEF2FF] text-[#3546F3]'
                              : 'border-[#E6E9F5] bg-white text-[#64718A] hover:text-[#202844]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Dashboard Defaults & Table Preferences */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <LayoutGrid className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Dashboard Defaults</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Choose what you see when you open the CRM.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      ['/dashboard', 'CRM Overview (Default)'],
                      ['/tasks', 'My Tasks'],
                      ['/projects', 'My Projects'],
                      ['/team', 'Team Overview'],
                    ] as const
                  ).map(([route, label]) => (
                    <label
                      key={route}
                      className="flex items-center gap-2 p-2 rounded-xl border border-[#E6E9F5] cursor-pointer hover:bg-[#F7F8FF]"
                    >
                      <input
                        type="radio"
                        name="dashboardDefault"
                        checked={prefs.dashboardDefault === route}
                        onChange={() => setPrefs({ ...prefs, dashboardDefault: route })}
                      />
                      <span className="font-medium text-[#202844]">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <Table2 className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Table Preferences</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Customize how data tables are displayed across the CRM.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['comfortable', 'standard', 'compact'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPrefs({ ...prefs, tableDensity: d })}
                      className={`py-2.5 rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                        prefs.tableDensity === d
                          ? 'border-[#3546F3] bg-[#EEF2FF] text-[#3546F3]'
                          : 'border-[#E6E9F5] bg-white text-[#64718A]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  if (savedPrefs) {
                    setPrefs(savedPrefs);
                    void setThemePreference(savedPrefs.display.theme, { persist: false });
                  }
                }}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Crown className="w-4 h-4 text-[#D97706]" />
                <h3 className="text-sm font-bold text-[#202844]">Administrator Summary</h3>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Role</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {summary.role}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Access Level</span>
                <span className="text-[#0CA58A] font-semibold">{summary.accessLevel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Managed Teams</span>
                <span className="font-semibold text-[#202844]">{summary.managedTeams}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Monitor className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">Display Preferences Preview</h3>
              </div>
              <div className="p-3 rounded-xl border border-[#DCE3FA] bg-[#F8FAFF] space-y-2">
                <p className="font-bold text-[#202844]">Dream Byte Solutions CRM</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-white border border-[#E6E9F5]">
                    <p className="text-[10px] text-[#64718A]">Density</p>
                    <p className="font-bold capitalize text-[#3546F3]">{prefs.tableDensity}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E9F5]">
                    <p className="text-[10px] text-[#64718A]">Theme</p>
                    <p className="font-bold capitalize text-[#0CA58A]">{prefs.display.theme}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E9F5]">
                    <p className="text-[10px] text-[#64718A]">Currency</p>
                    <p className="font-bold text-[#202844]">₹ INR</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#202844] pb-2 border-b border-[#F1F3FA]">
                Current Preferences
              </h3>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                <span>Language: {prefs.display.language}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                <span>Timezone: {prefs.display.timezone}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                <span>Date Format: {prefs.display.dateFormat}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                <span>Currency: INR (₹)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                <span>Table Density: {prefs.tableDensity}</span>
              </div>
            </div>
          </div>
        </div>
      </AdminProfileShell>
    </PageContainer>
  );
}
