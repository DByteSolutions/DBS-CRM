/**
 * Dream Byte Solutions — Finance & Invoice Defaults Settings
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { FinanceDefaultSettings as FinanceType } from '@/types/settings';
import {
  ReceiptText,
  Save,
  Undo2,
  Check,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Building,
  Info,
} from 'lucide-react';

export const FinanceDefaultsSettings: React.FC = () => {
  const { financeDefaults, updateFinanceDefaults, canEditCategory } = useSettings();
  const isEditable = canEditCategory('finance_defaults');

  const [draft, setDraft] = useState<FinanceType>(financeDefaults);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  useEffect(() => {
    setDraft(financeDefaults);
  }, [financeDefaults]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(financeDefaults);

  const handleFieldChange = (field: keyof FinanceType, value: unknown) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleGstRateChange = (newGstRate: number) => {
    const half = Math.round((newGstRate / 2) * 10) / 10;
    setDraft((prev) => ({
      ...prev,
      defaultGstRate: newGstRate,
      defaultCgstRate: half,
      defaultSgstRate: half,
      defaultIgstRate: newGstRate,
    }));
    if (errors.defaultGstRate || errors.defaultCgstRate || errors.defaultIgstRate) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.defaultGstRate;
        delete copy.defaultCgstRate;
        delete copy.defaultIgstRate;
        return copy;
      });
    }
  };

  const handleReset = () => {
    setDraft(financeDefaults);
    setErrors({});
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    const res = updateFinanceDefaults(draft, 'Updated commercial payment terms and invoice presets');
    if (!res.success) {
      if (res.errors) setErrors(res.errors);
      return;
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
              <ReceiptText className="h-5 w-5 text-indigo-600" />
              Finance & Commercial Invoice Defaults
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Standard commercial credit terms, quotation validity days, GST preset splits, and document footer terms.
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
        {/* Section 1: Standard Commercial Terms */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <CreditCard className="h-4 w-4 text-slate-400" />
            Credit Terms & Document Validity
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Standard Payment Terms
              </label>
              <select
                disabled={!isEditable}
                value={draft.paymentTerms}
                onChange={(e) =>
                  handleFieldChange(
                    'paymentTerms',
                    e.target.value as FinanceType['paymentTerms']
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value="Net 15">Net 15 (15 Days)</option>
                <option value="Net 30">Net 30 (30 Days)</option>
                <option value="Net 45">Net 45 (45 Days)</option>
                <option value="Net 60">Net 60 (60 Days)</option>
                <option value="Due on Receipt">Due on Receipt (Immediate)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Invoice Due Days <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={180}
                disabled={!isEditable}
                value={draft.invoiceDueDays}
                onChange={(e) => handleFieldChange('invoiceDueDays', Number(e.target.value))}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.invoiceDueDays
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              {errors.invoiceDueDays && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.invoiceDueDays}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quotation Validity (Days) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={180}
                disabled={!isEditable}
                value={draft.quotationValidityDays}
                onChange={(e) => handleFieldChange('quotationValidityDays', Number(e.target.value))}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.quotationValidityDays
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              {errors.quotationValidityDays && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.quotationValidityDays}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Monetary Currency
              </label>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800">
                INR (₹) — Indian Rupee
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Demo Tax Preset (GST Configuration) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Building className="h-4 w-4 text-slate-400" />
              Standard Demo Tax Presets (GST Simulation)
            </h3>
            <span className="text-xs text-slate-500">
              Total Applicable Tax: <strong className="text-slate-900">{draft.defaultGstRate}%</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Total GST Rate (%)
              </label>
              <select
                disabled={!isEditable}
                value={draft.defaultGstRate}
                onChange={(e) => handleGstRateChange(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              >
                <option value={18}>18% (Standard IT & Software Services)</option>
                <option value={12}>12% (Telecom / Reduced Hardware)</option>
                <option value={5}>5% (Essential Services)</option>
                <option value={0}>0% (Tax Exempt)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Intra-State CGST Split (%)
              </label>
              <input
                type="number"
                disabled
                value={draft.defaultCgstRate}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Central Tax: {draft.defaultCgstRate}%
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Intra-State SGST Split (%)
              </label>
              <input
                type="number"
                disabled
                value={draft.defaultSgstRate}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                State Tax: {draft.defaultSgstRate}%
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Inter-State IGST Rate (%)
              </label>
              <input
                type="number"
                disabled
                value={draft.defaultIgstRate}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Integrated Tax: {draft.defaultIgstRate}%
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Document Footers */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Standard Terms & Conditions (Document Footers)
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Footer Terms & Payment Advice
              </label>
              <textarea
                rows={3}
                disabled={!isEditable}
                value={draft.invoiceFooterText}
                onChange={(e) => handleFieldChange('invoiceFooterText', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quotation Footer Terms & Validity Notice
              </label>
              <textarea
                rows={3}
                disabled={!isEditable}
                value={draft.quotationFooterText}
                onChange={(e) => handleFieldChange('quotationFooterText', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Non-operational Demonstration Credentials */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Supplier Tax & Bank Credentials (Demo Ledger Sandbox)
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            These fictional placeholders are used when rendering proposal prints and demo invoice headers.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Demo GSTIN (Non-Operational)
              </span>
              <span className="text-xs font-mono font-bold text-slate-800 mt-0.5 block">
                {draft.demoSupplierGstin}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Demo PAN Card (Sandbox)
              </span>
              <span className="text-xs font-mono font-bold text-slate-800 mt-0.5 block">
                {draft.demoSupplierPan}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <span className="block text-[10px] font-bold text-slate-500 uppercase">
                Bank Ledger Account
              </span>
              <span className="text-xs font-mono font-bold text-slate-800 mt-0.5 block">
                {draft.demoAccountNumber}
              </span>
            </div>
          </div>
        </div>

        {/* Financial Invariant Protection Callout */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 flex items-start gap-3">
          <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-950">
              Commercial Financial Protection Invariant
            </p>
            <p className="text-[11px] leading-relaxed text-amber-800">
              Modifying standard payment terms or quotation validity periods pre-populates subsequent new drafts in
              FinanceContext. <strong>Finalized, issued tax invoices and previously approved client quotations are strictly immutable</strong> and
              are never overridden or altered by adjustments to default system presets.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
};
