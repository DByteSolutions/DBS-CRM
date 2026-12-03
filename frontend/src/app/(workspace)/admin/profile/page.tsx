'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Crown,
  KeyRound,
  MapPin,
  Save,
  Settings,
  Shield,
  User,
  Zap,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { AdminProfileShell } from '@/components/modules/admin-profile/AdminProfileShell';
import {
  AdminProfileOverview,
  fetchAdminProfileOverview,
  updateAdminProfileOverview,
} from '@/lib/adminProfileApi';
import { useAuth } from '@/context/AuthContext';

export default function AdminMyProfilePage() {
  const { refreshSession } = useAuth();
  const [overview, setOverview] = useState<AdminProfileOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [fullName, setFullName] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [country, setCountry] = useState('India');

  const hydrate = useCallback((data: AdminProfileOverview) => {
    const p = data.profile;
    setFullName(p.fullName);
    setWorkPhone(p.workPhone);
    setAlternatePhone(p.alternatePhone);
    setDateOfBirth(p.dateOfBirth);
    setGender(p.gender);
    setLine1(p.address?.line1 ?? '');
    setLine2(p.address?.line2 ?? '');
    setCity(p.address?.city ?? '');
    setStateName(p.address?.state ?? '');
    setPinCode(p.address?.pinCode ?? '');
    setCountry(p.address?.country ?? 'India');
    setDirty(false);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAdminProfileOverview();
      setOverview(data);
      hydrate(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin profile.');
    } finally {
      setLoading(false);
    }
  }, [hydrate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updateAdminProfileOverview({
        fullName: fullName.trim(),
        workPhone: workPhone.trim(),
        alternatePhone: alternatePhone.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender: gender.trim(),
        address: {
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          country: country.trim(),
        },
      });
      setOverview(updated);
      hydrate(updated);
      await refreshSession();
      setSuccessMsg('Personal profile changes saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !overview) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-28 bg-[#F5F7FD] rounded-xl" />
          <div className="h-72 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { profile, summary } = overview;

  return (
    <PageContainer>
      <AdminProfileShell
        activeTab="profile"
        title="Admin Profile"
        subtitle="Manage your personal profile, security, preferences, and portal settings."
        overview={overview}
        onOverviewChange={setOverview}
        rightBadgeMode="access"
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

        <form onSubmit={handleSave} className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left 2 Columns: Personal Information + Address Information */}
          <div className="xl:col-span-2 bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-6">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#F1F3FA]">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Personal Information</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Update your personal and contact information.
                    </p>
                  </div>
                </div>
                {dirty && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#D97706] text-[11px] font-semibold">
                    Unsaved edits
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] focus:outline-none focus:border-[#3546F3]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Email Address (Login Identity)
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={profile.email}
                    title="Login email changes require identity verification via Security / Account Admin"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F7F9FF] text-[#64718A]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={workPhone}
                    onChange={(e) => {
                      setWorkPhone(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Alternate Phone
                  </label>
                  <input
                    type="text"
                    value={alternatePhone}
                    onChange={(e) => {
                      setAlternatePhone(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="+91 Enter alternate number"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => {
                      setDateOfBirth(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => {
                      setGender(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[#F1F3FA]">
                <MapPin className="w-4 h-4 text-[#3546F3]" />
                <div>
                  <h3 className="text-sm font-bold text-[#202844]">Address Information</h3>
                  <p className="text-[11px] text-[#64718A]">Your registered address details.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Address Line 1
                  </label>
                  <input
                    type="text"
                    value={line1}
                    onChange={(e) => {
                      setLine1(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Address Line 2
                  </label>
                  <input
                    type="text"
                    value={line2}
                    onChange={(e) => {
                      setLine2(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => {
                      setStateName(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={pinCode}
                    onChange={(e) => {
                      setPinCode(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">Country</label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#F1F3FA]">
              <button
                type="button"
                onClick={() => hydrate(overview)}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Right Column: Administrator Summary + Quick Actions */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Crown className="w-4 h-4 text-[#D97706]" />
                <div>
                  <h3 className="text-sm font-bold text-[#202844]">Administrator Summary</h3>
                  <p className="text-[11px] text-[#64718A]">Your role and access in the CRM.</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Role</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {summary.role}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Access Level</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] font-semibold">
                  {summary.accessLevel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Managed Teams</span>
                <span className="font-semibold text-[#202844]">{summary.managedTeams}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Managed Departments</span>
                <span className="font-semibold text-[#202844]">{summary.managedDepartments}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-2 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Zap className="w-4 h-4 text-[#3546F3]" />
                <div>
                  <h3 className="text-sm font-bold text-[#202844]">Quick Actions</h3>
                  <p className="text-[11px] text-[#64718A]">Common administrative tasks.</p>
                </div>
              </div>
              <Link
                href="/admin/profile/security"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5 text-[#3546F3]" /> Change Password
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </Link>
              <Link
                href="/admin/profile/security#mfa"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#0CA58A]" /> Update Two-Factor Authentication
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      profile.mfaEnabled
                        ? 'bg-[#E5F8F3] text-[#0CA58A]'
                        : 'bg-[#FEF3C7] text-[#D97706]'
                    }`}
                  >
                    {profile.mfaEnabled ? 'Enabled' : 'Not Configured'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
                </span>
              </Link>
              <Link
                href="/admin/profile/preferences"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[#3546F3]" /> Notification Preferences
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </Link>
              {summary.canManagePortalSettings && (
                <Link
                  href="/admin/profile/portal-settings"
                  className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-[#3546F3]" /> Manage Portal Settings
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
                </Link>
              )}
            </div>
          </div>
        </form>
      </AdminProfileShell>
    </PageContainer>
  );
}
