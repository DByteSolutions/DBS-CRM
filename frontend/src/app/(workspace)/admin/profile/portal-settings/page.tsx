'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  Info,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { AdminProfileShell } from '@/components/modules/admin-profile/AdminProfileShell';
import {
  AdminProfileOverview,
  fetchAdminProfileOverview,
  fetchPortalSettings,
  PortalSettingsData,
  removePortalLogo,
  resolveBackendAssetUrl,
  updatePortalSettings,
  uploadPortalLogo,
} from '@/lib/adminProfileApi';

export default function AdminPortalSettingsPage() {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [overview, setOverview] = useState<AdminProfileOverview | null>(null);
  const [portal, setPortal] = useState<PortalSettingsData | null>(null);
  const [savedPortal, setSavedPortal] = useState<PortalSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ov, ps] = await Promise.all([
        fetchAdminProfileOverview(),
        fetchPortalSettings(),
      ]);
      setOverview(ov);
      setPortal(ps);
      setSavedPortal(ps);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'You do not have permission to view organization portal settings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portal) return;
    try {
      setSaving(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updatePortalSettings({
        organizationName: portal.organizationName,
        portalName: portal.portalName,
        supportEmail: portal.supportEmail,
        phone: portal.phone,
        businessAddress: portal.businessAddress,
        website: portal.website,
      });
      setPortal(updated);
      setSavedPortal(updated);
      setSuccessMsg('Organization portal settings saved to System Settings.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update portal settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Organization branding logo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setLogoBusy(true);
        setError(null);
        const res = await uploadPortalLogo({
          fileName: file.name,
          mimeType: file.type,
          fileBase64: String(reader.result || ''),
        });
        setPortal((prev) => (prev ? { ...prev, portalLogoUrl: res.portalLogoUrl } : prev));
        setSuccessMsg(
          'Organization branding logo uploaded. The CRM shell owl logo remains preserved.'
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to upload portal logo.');
      } finally {
        setLogoBusy(false);
        if (fileRef.current) fileRef.current.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = async () => {
    try {
      setLogoBusy(true);
      setError(null);
      await removePortalLogo();
      setPortal((prev) => (prev ? { ...prev, portalLogoUrl: '' } : prev));
      setSuccessMsg('Organization branding logo removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove portal logo.');
    } finally {
      setLogoBusy(false);
    }
  };

  if (loading || !overview) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-72 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  if (!portal) {
    return (
      <PageContainer>
        <AdminProfileShell
          activeTab="portal-settings"
          title="Admin Profile — Portal Settings"
          subtitle="Manage your organization details, branding, and portal configuration."
          overview={overview}
          onOverviewChange={setOverview}
          hideIdentityCard
        >
          <div className="p-6 bg-white rounded-2xl border border-[#FBCFE8] text-xs text-[#DC526A]">
            {error || 'Portal Settings require organization settings permissions.'}
          </div>
        </AdminProfileShell>
      </PageContainer>
    );
  }

  const logoSrc = resolveBackendAssetUrl(portal.portalLogoUrl);

  return (
    <PageContainer>
      <AdminProfileShell
        activeTab="portal-settings"
        title="Admin Profile — Portal Settings"
        subtitle="Manage your organization details, branding, and portal configuration."
        overview={overview}
        onOverviewChange={setOverview}
        hideIdentityCard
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
          {/* Left 2 Columns */}
          <div className="xl:col-span-2 bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-6">
            <div className="flex items-center gap-2 pb-3 border-b border-[#F1F3FA]">
              <Building2 className="w-4 h-4 text-[#3546F3]" />
              <div>
                <h3 className="text-sm font-bold text-[#202844]">
                  Organization Branding & Portal Settings
                </h3>
                <p className="text-[11px] text-[#64718A]">
                  Configure your organization details, portal identity, and regional settings.
                </p>
              </div>
            </div>

            {/* Branding Logo Upload & Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#202844]">
                  Organization Logo (Portal Branding)
                </p>
                <div className="h-28 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFF] flex items-center justify-center p-4 overflow-hidden">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt="Organization Branding Logo"
                      className="max-h-20 object-contain"
                    />
                  ) : (
                    <span className="text-xs text-[#64718A]">
                      No separate portal logo uploaded yet
                    </span>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleLogoFile}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={logoBusy}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3546F3] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> {logoSrc ? 'Replace' : 'Upload Logo'}
                  </button>
                  {logoSrc && (
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Replace
                    </button>
                  )}
                  {logoSrc && (
                    <button
                      type="button"
                      disabled={logoBusy}
                      onClick={handleRemoveLogo}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FBCFE8] text-xs font-semibold text-[#DC526A] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#EEF4FF] border border-[#D4E2FF] text-[11px] text-[#2B44B8]">
                  This logo is for your organization&apos;s portal branding (documents, reports,
                  emails) and will not replace the CRM&apos;s original owl logo.
                </div>
              </div>

              <div className="space-y-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202844]">
                  <Eye className="w-3.5 h-3.5 text-[#3546F3]" /> Branding Preview
                </p>
                <div className="h-32 rounded-2xl border border-[#E6E9F5] bg-gradient-to-br from-[#EEF6FF] to-[#E6FAF5] flex items-center justify-center p-4">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt="Branding Preview"
                      className="max-h-20 object-contain"
                    />
                  ) : (
                    <div className="text-center">
                      <p className="text-sm font-bold text-[#202844]">{portal.organizationName}</p>
                      <p className="text-[11px] text-[#64718A]">{portal.portalName}</p>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#64718A] text-center">
                  How your organization logo will appear in portal documents and emails.
                </p>
              </div>
            </div>

            {/* Organization Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#202844] mb-1">
                  Organization Name *
                </label>
                <input
                  type="text"
                  required
                  value={portal.organizationName}
                  onChange={(e) => setPortal({ ...portal, organizationName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">Portal Name *</label>
                <input
                  type="text"
                  required
                  value={portal.portalName}
                  onChange={(e) => setPortal({ ...portal, portalName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">
                  Support Email *
                </label>
                <input
                  type="email"
                  required
                  value={portal.supportEmail}
                  onChange={(e) => setPortal({ ...portal, supportEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">Phone Number *</label>
                <input
                  type="text"
                  required
                  value={portal.phone}
                  onChange={(e) => setPortal({ ...portal, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">Address *</label>
                <input
                  type="text"
                  required
                  value={portal.businessAddress}
                  onChange={(e) => setPortal({ ...portal, businessAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">Website</label>
                <input
                  type="text"
                  value={portal.website}
                  onChange={(e) => setPortal({ ...portal, website: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">Timezone *</label>
                <input
                  type="text"
                  readOnly
                  value={`${portal.timezone} (GMT+05:30)`}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F7F9FF] text-[#64718A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#202844] mb-1">
                  Regional Settings *
                </label>
                <input
                  type="text"
                  readOnly
                  value={portal.regionalSetting}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F7F9FF] text-[#64718A]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#F1F3FA]">
              <button
                type="button"
                onClick={() => savedPortal && setPortal(savedPortal)}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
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
                <Info className="w-4 h-4 text-[#3546F3]" />
                <div>
                  <h3 className="text-sm font-bold text-[#202844]">Portal Summary</h3>
                  <p className="text-[11px] text-[#64718A]">
                    Current organization and portal configuration.
                  </p>
                </div>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Organization Name</span>
                <span className="font-semibold text-[#202844] text-right">
                  {portal.organizationName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Portal Name</span>
                <span className="font-semibold text-[#202844] text-right">
                  {portal.portalName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Support Email</span>
                <span className="font-semibold text-[#202844] text-right break-all">
                  {portal.supportEmail}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Phone Number</span>
                <span className="font-semibold text-[#202844] text-right">{portal.phone}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Timezone</span>
                <span className="font-semibold text-[#202844] text-right">
                  {portal.timezone} (GMT+05:30)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64718A]">Regional Settings</span>
                <span className="font-semibold text-[#202844] text-right">
                  {portal.regionalSetting}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Sparkles className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">Portal Branding Tips</h3>
              </div>
              {[
                'Supported formats: JPG, JPEG, PNG, or WEBP.',
                'Recommended size: 512 x 512 px (1:1).',
                'Keep file size under 2 MB.',
                'Use PNG or WEBP for transparent backgrounds.',
                'Changes reflect in documents, reports, and email templates.',
              ].map((tip) => (
                <div key={tip} className="flex items-center gap-2 text-[#202844]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A] shrink-0" />
                  <span>{tip}</span>
                </div>
              ))}
            </div>
          </div>
        </form>
      </AdminProfileShell>
    </PageContainer>
  );
}
