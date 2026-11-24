'use client';

import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle, IndianRupee } from 'lucide-react';
import { EmployeeHRRecord } from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { formatINR } from '@/lib/currency';
import { getNowInIST, formatDateToYMD } from '@/lib/reportDateUtils';

interface HRCompensationModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: EmployeeHRRecord | null;
}

export const HRCompensationModal: React.FC<HRCompensationModalProps> = ({
  isOpen,
  onClose,
  record,
}) => {
  const { addCompensationRevision } = useHR();
  const { employees } = useTeam();

  const [annualCTC, setAnnualCTC] = useState<number>(record?.currentCompensation.annualCtcINR || 1200000);
  const [monthlyGross, setMonthlyGross] = useState<number>(record?.currentCompensation.monthlyGrossINR || 100000);
  const [effectiveDate, setEffectiveDate] = useState<string>(formatDateToYMD(getNowInIST()));
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const empDetails = employees.find((e) => e.id === record?.employeeId);

  React.useEffect(() => {
    if (record) {
      setAnnualCTC(record.currentCompensation.annualCtcINR);
      setMonthlyGross(record.currentCompensation.monthlyGrossINR);
      setEffectiveDate(formatDateToYMD(getNowInIST()));
      setNotes('');
      setError('');
    }
  }, [record]);

  if (!isOpen || !record) return null;

  const handleAnnualCTCChange = (val: number) => {
    setAnnualCTC(val);
    setMonthlyGross(Math.round(val / 12));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setError('Please provide a revision rationale (e.g. Annual Appraisal, Promotion).');
      return;
    }
    if (annualCTC <= 0 || monthlyGross <= 0) {
      setError('Compensation amounts must be positive numbers in INR (₹).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = addCompensationRevision(record.employeeId, {
        annualCtcINR: annualCTC,
        monthlyGrossINR: monthlyGross,
        effectiveDate,
        notes: notes.trim(),
      });
      if (res.success) {
        onClose();
      } else {
        setError(res.error || 'Failed to record compensation revision.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to record compensation revision.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentAnnual = record.currentCompensation.annualCtcINR;
  const percentageDelta = currentAnnual > 0
    ? (((annualCTC - currentAnnual) / currentAnnual) * 100).toFixed(1)
    : '0';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-100 text-indigo-700">
                <IndianRupee className="h-3.5 w-3.5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Add Compensation Revision (INR)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {empDetails?.fullName || record.employeeId} ({empDetails?.employeeCode}) • Current CTC: {formatINR(record.currentCompensation.annualCtcINR)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Current vs Proposed Overview */}
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80 text-xs">
            <div>
              <span className="text-slate-500 block">Existing Annual CTC:</span>
              <span className="text-sm font-bold text-slate-900">{formatINR(currentAnnual)}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Proposed Annual CTC:</span>
              <span className="text-sm font-bold text-indigo-700">
                {formatINR(annualCTC)}{' '}
                <span className={`text-[11px] font-normal ${Number(percentageDelta) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  ({Number(percentageDelta) >= 0 ? `+${percentageDelta}%` : `${percentageDelta}%`})
                </span>
              </span>
            </div>
          </div>

          {/* Annual CTC and Monthly Gross */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Annual CTC (INR / ₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-bold text-slate-400">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={annualCTC}
                  onChange={(e) => handleAnnualCTCChange(Number(e.target.value) || 0)}
                  required
                  className="w-full rounded-lg border border-slate-200 pl-7 pr-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">e.g. 15,00,000 for 15 LPA</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Gross Monthly (INR / ₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-bold text-slate-400">
                  ₹
                </span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={monthlyGross}
                  onChange={(e) => setMonthlyGross(Number(e.target.value) || 0)}
                  required
                  className="w-full rounded-lg border border-slate-200 pl-7 pr-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Annual CTC ÷ 12</p>
            </div>
          </div>

          {/* Effective Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Effective Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Reason / Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Revision Reason / Justification <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Annual Performance Appraisal 2026 — Exceeded client delivery milestones."
              rows={2}
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Recording...' : 'Commit Revision'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
