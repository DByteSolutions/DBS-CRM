'use client';

import React, { useState } from 'react';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { EmploymentStatus, EmployeeHRRecord } from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';

interface HREmploymentStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: EmployeeHRRecord | null;
}

const STATUS_OPTIONS: { value: EmploymentStatus; label: string; desc: string }[] = [
  { value: 'Active', label: 'Active', desc: 'Confirmed regular employee in active service' },
  { value: 'Probation', label: 'Probation', desc: 'Under observation/probation evaluation period' },
  { value: 'Notice Period', label: 'Notice Period', desc: 'Serving resignation or exit transition notice' },
  { value: 'Inactive', label: 'Inactive', desc: 'Temporarily inactive or on sabbatical' },
  { value: 'Exited', label: 'Exited', desc: 'Completed offboarding and formal company exit' },
];

export const HREmploymentStatusModal: React.FC<HREmploymentStatusModalProps> = ({
  isOpen,
  onClose,
  record,
}) => {
  const { updateEmploymentStatus } = useHR();
  const { employees } = useTeam();
  const [newStatus, setNewStatus] = useState<EmploymentStatus>(record?.employmentStatus || 'Active');
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const empDetails = employees.find((e) => e.id === record?.employeeId);

  React.useEffect(() => {
    if (record) {
      setNewStatus(record.employmentStatus);
      setReason('');
      setError('');
    }
  }, [record]);

  if (!isOpen || !record) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please provide a mandatory reason for this employment status update.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = updateEmploymentStatus(record.employeeId, newStatus, reason.trim());
      if (res.success) {
        onClose();
      } else {
        setError(res.error || 'Failed to update employment status.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to update employment status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Update Employment Lifecycle Status
            </h2>
            <p className="text-xs text-slate-500">
              {empDetails?.fullName || record.employeeId} ({empDetails?.employeeCode}) • {empDetails?.department}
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

          {/* Current Status banner */}
          <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs border border-slate-200/70">
            <span className="text-slate-500 font-medium">Current Status:</span>
            <span className="font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
              {record.employmentStatus}
            </span>
          </div>

          {/* Status Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              New Lifecycle Status <span className="text-rose-500">*</span>
            </label>
            <div className="space-y-2">
              {STATUS_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition ${
                    newStatus === opt.value
                      ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-1 ring-indigo-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value={opt.value}
                    checked={newStatus === opt.value}
                    onChange={() => setNewStatus(opt.value)}
                    className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-500">{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for Status Transition <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Completed 6 months probationary review with strong performance metrics."
              rows={3}
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              This note will be permanently logged in the employee's append-only HR audit trail.
            </p>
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
              <span>{isSubmitting ? 'Updating...' : 'Confirm Status Change'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
