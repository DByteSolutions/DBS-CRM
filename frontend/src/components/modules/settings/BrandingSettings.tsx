/**
 * Dream Byte Solutions — Company Branding & Theme Settings
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { BrandingSettings as BrandingType } from '@/types/settings';
import { Palette, Upload, Trash2, Save, Undo2, AlertCircle, Check, Image as ImageIcon } from 'lucide-react';

export const BrandingSettings: React.FC = () => {
  const { branding, updateBranding, canEditCategory } = useSettings();
  const isEditable = canEditCategory('branding');

  const [draftBranding, setDraftBranding] = useState<BrandingType>(branding);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setDraftBranding(branding);
  }, [branding]);

  // Clean up object URL when component unmounts
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const isDirty = JSON.stringify(draftBranding) !== JSON.stringify(branding);

  const handleFieldChange = (field: keyof BrandingType, value: unknown) => {
    setDraftBranding((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleLogoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Invalid format. Please upload PNG, JPG, or SVG.');
      return;
    }

    // Validate size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('File exceeds 2MB limit.');
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const previewUrl = URL.createObjectURL(file);
    objectUrlRef.current = previewUrl;

    setDraftBranding((prev) => ({
      ...prev,
      logoUrl: previewUrl,
      logoFileName: file.name,
    }));
  };

  const handleClearLogo = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraftBranding((prev) => ({
      ...prev,
      logoUrl: null,
      logoFileName: undefined,
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraftBranding(branding);
    setErrors({});
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    const res = updateBranding(draftBranding, 'Updated branding titles and logo configuration');
    if (!res.success) {
      if (res.errors) setErrors(res.errors);
      return;
    }

    setErrors({});
    setUploadError(null);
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
              <Palette className="h-5 w-5 text-indigo-600" />
              Company Branding & Theme
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize company logos, CRM application display names, and theme color palette previews.
            </p>
          </div>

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

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: Logo & Media */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Company Logo
          </h3>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
            {/* Logo Preview Box */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 shadow-2xs overflow-hidden">
              {draftBranding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draftBranding.logoUrl}
                  alt="Company Logo Preview"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-extrabold text-indigo-600">DBS</span>
                  <span className="text-[9px] font-semibold text-slate-400">LOGO</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {draftBranding.logoFileName || 'Default Vector Badge'}
                </span>
                {draftBranding.logoUrl && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                    Custom Selected
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Recommended dimensions: 240x60px. Accepted formats: SVG, PNG, JPG (Max 2MB).
              </p>
              <p className="text-[10px] text-amber-600 font-medium">
                Note: Image previews run in browser memory and reset to standard vector badge on full page reload.
              </p>

              {isEditable && (
                <div className="pt-2 flex items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/svg+xml"
                    onChange={handleLogoFileSelect}
                    className="hidden"
                    id="company-logo-upload"
                  />
                  <label
                    htmlFor="company-logo-upload"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5 text-slate-500" />
                    Upload Image
                  </label>

                  {draftBranding.logoUrl && (
                    <button
                      type="button"
                      onClick={handleClearLogo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              )}

              {uploadError && (
                <p className="text-xs text-rose-600 flex items-center gap-1 font-medium mt-1">
                  <AlertCircle className="h-3.5 w-3.5" /> {uploadError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Display Titles */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Display Names
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Application Display Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftBranding.appDisplayName}
                onChange={(e) => handleFieldChange('appDisplayName', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.appDisplayName
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
                placeholder="e.g. Dream Byte CRM"
              />
              {errors.appDisplayName && (
                <p className="mt-1 text-[11px] text-rose-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.appDisplayName}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Browser Title Bar Prefix
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draftBranding.faviconTitle}
                onChange={(e) => handleFieldChange('faviconTitle', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Design System Palette Preview */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Design System Accent Palette (Read-Only Standard)
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Dream Byte Solutions utilizes an enterprise-grade WCAG 2.2 AA compliant color tokens architecture.
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="h-8 rounded-lg bg-indigo-600 mb-2"></div>
              <span className="block text-xs font-bold text-slate-900">Primary Indigo</span>
              <span className="text-[11px] text-slate-500">#4F46E5 • Accent Action</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="h-8 rounded-lg bg-slate-900 mb-2"></div>
              <span className="block text-xs font-bold text-slate-900">Dark Charcoal</span>
              <span className="text-[11px] text-slate-500">#0F172A • Headings & Text</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="h-8 rounded-lg bg-emerald-600 mb-2"></div>
              <span className="block text-xs font-bold text-slate-900">Success Emerald</span>
              <span className="text-[11px] text-slate-500">#10B981 • Paid & Positive</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
              <div className="h-8 rounded-lg bg-violet-600 mb-2"></div>
              <span className="block text-xs font-bold text-slate-900">Recruitment Violet</span>
              <span className="text-[11px] text-slate-500">#7C3AED • Candidates</span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
