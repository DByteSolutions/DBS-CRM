/**
 * Dream Byte Solutions — Individual Attendance Correction Modal
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState } from 'react';
import {
  X,
  Edit2,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { AttendanceRecord, AttendanceStatus } from '@/types/attendance';
import { formatDisplayDate } from '@/lib/attendanceDateUtils';

interface AttendanceCorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: AttendanceRecord;
}

export function AttendanceCorrectionModal({
  isOpen,
  onClose,
  record,
}: AttendanceCorrectionModalProps) {
  const { correctAttendance } = useAttendance();

  const [newStatus, setNewStatus] = useState<AttendanceStatus>(record.status);
  const [checkInTime, setCheckInTime] = useState<string>(record.checkInTime || '');
  const [checkOutTime, setCheckOutTime] = useState<string>(record.checkOutTime || '');
  const [correctionReason, setCorrectionReason] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmed = correctionReason.trim();
    if (!trimmed || trimmed.length < 5) {
      setErrorMsg('A detailed correction reason (min 5 characters) is required for audit compliance.');
      return;
    }

    const res = correctAttendance(record.id, newStatus, trimmed, {
      checkIn: checkInTime || undefined,
      checkOut: checkOutTime || undefined,
    });

    if (res.success) {
      setSuccessMsg('Attendance record corrected and logged to audit trail.');
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setErrorMsg(res.error || 'Failed to correct record.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit2 className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Correct Attendance Record</h3>
              <p className="text-[11px] text-slate-300">
                {record.employeeName} ({formatDisplayDate(record.date)})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Current Status Badge */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-500 block">Current Status</span>
              <strong className="text-xs text-slate-900">{record.status}</strong>
            </div>
            <div className="text-right">
              <span className="text-[11px] text-slate-500 block">Corrections to Date</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                {record.correctionCount} events
              </span>
            </div>
          </div>

          {/* New Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Corrected Status *
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as AttendanceStatus)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-semibold focus:ring-1 focus:ring-indigo-500"
            >
              <option value="Present">Present (P)</option>
              <option value="Absent">Absent (A)</option>
              <option value="Half Day">Half Day (HD)</option>
              <option value="On Leave">On Leave (L)</option>
              <option value="Weekly Off">Weekly Off (WO)</option>
              <option value="Holiday">Holiday (H)</option>
            </select>
          </div>

          {/* Optional Time Adjustments */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Check-In Time
              </label>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Check-Out Time
              </label>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-800"
              />
            </div>
          </div>

          {/* Mandatory Reason */}
          <div>
            <label className="block text-xs font-bold text-slate-900 mb-1">
              Reason for Correction * (Audit Enforced)
            </label>
            <textarea
              rows={3}
              required
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Explain why this retrospective correction is necessary (e.g. Employee punch missed due to client onsite meeting)..."
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition"
            >
              Save & Log Correction
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
