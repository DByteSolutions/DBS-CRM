/**
 * Dream Byte Solutions — Company Profile & Regional Settings Form
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { CompanyProfileSettings as ProfileType, DateDisplayFormat } from '@/types/settings';
import { Building2, Globe, Mail, Phone, MapPin, Save, Undo2, AlertCircle, Check } from 'lucide-react';

export const CompanyProfileSettings: React.FC = () => {
  const {
    companyProfile,
    regional,
    updateCompanyProfile,
    updateRegional,
    canEditCategory,
  } = useSettings();

  const isEditable = canEditCategory('company_profile');

  // Draft state for form editing
  const [draftProfile, setDraftProfile] = useState<ProfileType>(companyProfile);
  const [draftDateFormat, setDraftDateFormat] = useState<DateDisplayFormat>(regional.dateFormat);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  // Sync draft when context changes
  useEffect(() => {
    setDraftProfile(companyProfile);
    setDraftDateFormat(regional.dateFormat);
  }, [companyProfile, regional.dateFormat]);

  // Compute dirty state
  const isDirty =
    JSON.stringify(draftProfile) !== JSON.stringify(companyProfile) ||
    draftDateFormat !== regional.dateFormat;

  const handleFieldChange = (field: keyof ProfileType, value: string) => {
    setDraftProfile((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleReset = () => {
    setDraftProfile(companyProfile);
    setDraftDateFormat(regional.dateFormat);
    setErrors({});
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    const profileRes = updateCompanyProfile(draftProfile, 'Updated company profile details');
    if (!profileRes.success) {
      if (profileRes.errors) setErrors(profileRes.errors);
      return;
    }

    if (draftDateFormat !== regional.dateFormat) {
      updateRegional({ dateFormat: draftDateFormat }, 'Updated date format display preference');
    }

    setErrors({});
    setIsSavedRecently(true);
    setTimeout(() => setIsSavedRecently(false), 3000);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-5 w-5 text-indigo-600" />
              General & Company Profile
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Legal business entity, official correspondence details, and regional date formatting standards.
            </p>
          </div>

          {/* Action Buttons */}
          {isEditable && (
            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={handleReset}
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Reset
              </button>

              <button
                type="submit"
                disabled={!isDirty}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavedRecently ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved!
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Form Body */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: Business Names */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Company Identity
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Display Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftProfile.displayName}
                onChange={(e) => handleFieldChange('displayName', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.displayName
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
                placeholder="e.g. Dream Byte Solutions"
              />
              {errors.displayName && (
                <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.displayName}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Legal Business Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftProfile.legalName}
                onChange={(e) => handleFieldChange('legalName', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.legalName
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
                placeholder="e.g. Dream Byte Solutions Private Limited"
              />
              {errors.legalName && (
                <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.legalName}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Contact Information */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Contact & Online Presence
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                Official Email <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                disabled={!isEditable}
                value={draftProfile.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.email
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              {errors.email && (
                <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.email}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftProfile.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.phone
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              {errors.phone && (
                <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                Website Domain
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftProfile.website}
                onChange={(e) => handleFieldChange('website', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Physical Address */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-slate-400" />
            Headquarters & Registered Address
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered Office Address
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftProfile.registeredAddress}
                onChange={(e) => handleFieldChange('registeredAddress', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={draftProfile.city}
                  onChange={(e) => handleFieldChange('city', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  State <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={draftProfile.state}
                  onChange={(e) => handleFieldChange('state', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PIN / Postal Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={draftProfile.postalCode}
                  onChange={(e) => handleFieldChange('postalCode', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Country <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={!isEditable}
                  value={draftProfile.country}
                  onChange={(e) => handleFieldChange('country', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Description / Mission Statement
              </label>
              <textarea
                rows={2}
                disabled={!isEditable}
                value={draftProfile.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Regional Standards & Date Formatting */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Regional Standards & Formatting Preferences
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <span className="block text-[11px] font-semibold text-slate-500 uppercase">
                System Currency
              </span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                INR (₹) — Indian Rupee
              </span>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Fixed nationwide standard (en-IN format)
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <span className="block text-[11px] font-semibold text-slate-500 uppercase">
                Standard Timezone
              </span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                Asia/Kolkata (IST +05:30)
              </span>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Indian Standard Time for all audit records
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date Display Format Preference
              </label>
              <select
                disabled={!isEditable}
                value={draftDateFormat}
                onChange={(e) => setDraftDateFormat(e.target.value as DateDisplayFormat)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="DD MMM YYYY">DD MMM YYYY (e.g. 24 Nov 2026)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 24/11/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-11-24)</option>
              </select>
              <span className="text-[10px] text-slate-500 block mt-1">
                Preserves underlying ISO-8601 storage
              </span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
