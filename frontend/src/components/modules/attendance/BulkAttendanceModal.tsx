/**
 * Dream Byte Solutions — Bulk Attendance Marking Modal
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState, useMemo } from 'react';
import {
  X,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  Users,
  Shield,
  HelpCircle,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { useTeam } from '@/context/TeamContext';
import { useHR } from '@/context/HRContext';
import { AttendanceStatus } from '@/types/attendance';
import { isEmployeeEligibleForDate } from '@/lib/attendanceSelectors';

interface BulkAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BulkAttendanceModal({ isOpen, onClose }: BulkAttendanceModalProps) {
  const {
    selectedDate,
    markBulkAttendance,
    records,
  } = useAttendance();

  const { employees } = useTeam();
  const { hrRecords } = useHR();

  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<AttendanceStatus>('Present');
  const [remarks, setRemarks] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Departments list
  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department));
    return ['All', ...Array.from(set)];
  }, [employees]);

  // Affected employees count
  const affectedEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const hr = hrRecords.find((h) => h.employeeId === emp.id);
      const eligibility = isEmployeeEligibleForDate(emp, hr, selectedDate);
      if (!eligibility.eligible) return false;
      return selectedDept === 'All' || emp.department === selectedDept;
    });
  }, [employees, hrRecords, selectedDate, selectedDept]);

  // Existing records that will be overwritten
  const existingFinalizedCount = useMemo(() => {
    const existingDateRecords = records.filter((r) => r.date === selectedDate);
    const affectedIds = new Set(affectedEmployees.map((e) => e.id));
    return existingDateRecords.filter(
      (r) => affectedIds.has(r.employeeId) && r.status !== 'Not Marked'
    ).length;
  }, [records, selectedDate, affectedEmployees]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (affectedEmployees.length === 0) {
      setErrorMsg('No eligible employees in the selected department.');
      return;
    }

    if (existingFinalizedCount > 0 && (!correctionReason || correctionReason.trim().length < 5)) {
      setErrorMsg(
        'Some employees already have saved attendance records. A correction reason is mandatory to apply bulk changes.'
      );
      return;
    }

    const employeeIds = affectedEmployees.map((e) => e.id);
    const res = markBulkAttendance(
      employeeIds,
      selectedDate,
      selectedStatus,
      remarks,
      correctionReason
    );

    if (res.success) {
      setSuccessMsg(`Successfully applied ${selectedStatus} status to ${res.updatedCount} employees.`);
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setErrorMsg(res.error || 'Failed to apply bulk attendance.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <h3 className="text-sm font-bold text-white">Bulk Attendance Marking</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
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

          {/* Target Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Attendance Target Date
            </label>
            <input
              type="text"
              disabled
              value={selectedDate}
              className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-700 font-mono"
            />
          </div>

          {/* Department Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Department Scope
            </label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:ring-1 focus:ring-indigo-500"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Eligible Staff' : d}
                </option>
              ))}
            </select>
          </div>

          {/* Status Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Attendance Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as AttendanceStatus)}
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

          {/* Affected Preview Badge */}
          <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-lg text-indigo-950 flex items-center justify-between">
            <span className="font-semibold">Affected Staff Count:</span>
            <span className="font-bold text-sm bg-indigo-600 text-white px-2 py-0.5 rounded-md">
              {affectedEmployees.length} employees
            </span>
          </div>

          {/* Safeguard Warning if Overwriting Saved Records */}
          {existingFinalizedCount > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-semibold">
                  Notice: {existingFinalizedCount} employee(s) already have recorded attendance on this date.
                </span>
              </div>
              <p className="text-[11px] text-amber-800">
                A correction reason is required to document this batch modification in the audit trail.
              </p>
              <div>
                <label className="block text-[11px] font-bold text-amber-900 mb-1">
                  Correction Reason (Mandatory):
                </label>
                <textarea
                  rows={2}
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Approved team-wide holiday or squad sprint schedule adjustment..."
                  className="w-full p-2 bg-white border border-amber-300 rounded text-xs text-slate-800 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              General Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Regular working day batch mark"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:ring-1 focus:ring-indigo-500"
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
              Apply Bulk Attendance
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
