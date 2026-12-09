'use client';

import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  DailyAttendanceRow,
  bulkMarkEmployeeAttendance,
  correctEmployeeAttendance,
  markEmployeeAttendance,
} from '@/lib/attendanceApi';

interface MarkAttendanceModalProps {
  open: boolean;
  date: string;
  todayStr: string;
  employees: DailyAttendanceRow[];
  preselectedEmployeeIds?: string[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export function MarkAttendanceModal({
  open,
  date,
  todayStr,
  employees,
  preselectedEmployeeIds = [],
  onClose,
  onSaved,
}: MarkAttendanceModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(preselectedEmployeeIds);
  const [status, setStatus] = useState('Present');
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [workArrangement, setWorkArrangement] = useState<
    'In Office' | 'Work From Home' | 'Field Work'
  >('In Office');
  const [remarks, setRemarks] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedIds(preselectedEmployeeIds);
      setError(null);
      setCorrectionReason('');
      if (preselectedEmployeeIds.length === 1) {
        const emp = employees.find((e) => e.employeeId === preselectedEmployeeIds[0]);
        if (emp) {
          setStatus(emp.primaryStatus === 'Not Marked' ? 'Present' : emp.primaryStatus);
          setCheckInTime(emp.checkInTime || '');
          setCheckOutTime(emp.checkOutTime || '');
          setWorkArrangement(emp.workArrangement || 'In Office');
          setRemarks(emp.remarks || '');
        }
      } else {
        setStatus('Present');
        setCheckInTime('');
        setCheckOutTime('');
        setWorkArrangement('In Office');
        setRemarks('');
      }
    }
  }, [open, preselectedEmployeeIds, employees]);

  if (!open) return null;

  const isHistorical = date < todayStr;
  const singleEmp =
    selectedIds.length === 1
      ? employees.find((e) => e.employeeId === selectedIds[0]) || null
      : null;
  // Editing an existing record (today's provisional record included) or any
  // historical/finalized record must go through the audited correction
  // endpoint with a mandatory reason.
  const needsCorrection = Boolean(
    singleEmp && (isHistorical || singleEmp.isFinalized || Boolean(singleEmp.recordId))
  );

  const estimatedWorkMinutes = (() => {
    if (!checkInTime || !checkOutTime) return null;
    const [sh, sm] = checkInTime.split(':').map(Number);
    const [eh, em] = checkOutTime.split(':').map(Number);
    let end = eh * 60 + em;
    const start = sh * 60 + sm;
    if (end < start) end += 24 * 60; // overnight session
    return Math.max(0, end - start);
  })();

  const toggleEmp = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Select at least one employee.');
      return;
    }
    if (needsCorrection && correctionReason.trim().length < 5) {
      setError('Correction reason (at least 5 characters) is required when editing an existing or historical attendance record.');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      if (needsCorrection && singleEmp) {
        await correctEmployeeAttendance({
          employeeId: singleEmp.employeeId,
          attendanceDate: date,
          newStatus: status,
          newCheckIn: checkInTime,
          newCheckOut: checkOutTime,
          workArrangement,
          correctionReason: correctionReason.trim(),
        });
        onSaved(`Corrected attendance for ${singleEmp.fullName} on ${date}.`);
      } else if (selectedIds.length === 1) {
        await markEmployeeAttendance({
          employeeId: selectedIds[0],
          attendanceDate: date,
          status,
          checkInTime: checkInTime || undefined,
          checkOutTime: checkOutTime || undefined,
          workArrangement,
          remarks: remarks || undefined,
        });
        onSaved(`Marked attendance (${status}) for ${singleEmp?.fullName || 'employee'}.`);
      } else {
        const res = await bulkMarkEmployeeAttendance({
          employeeIds: selectedIds,
          attendanceDate: date,
          status,
          checkInTime: checkInTime || undefined,
          checkOutTime: checkOutTime || undefined,
          workArrangement,
          remarks: remarks || undefined,
        });
        const failMsg =
          res.failed.length > 0 ? ` (${res.failed.length} skipped — require correction)` : '';
        onSaved(`Marked attendance for ${res.marked} employee(s)${failMsg}.`);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#202844]">
              {needsCorrection
                ? singleEmp?.recordId
                  ? 'Edit Attendance'
                  : 'Correct Attendance Record'
                : 'Mark Employee Attendance'}
            </h2>
            <p className="text-xs text-[#64718A]">Date: {date} (Asia/Kolkata)</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#202844] mb-1.5">
              Employees ({selectedIds.length} selected)
            </label>
            <div className="max-h-36 overflow-y-auto border border-[#E6E9F5] rounded-xl divide-y divide-[#F1F3FA]">
              {employees.map((emp) => {
                const checked = selectedIds.includes(emp.employeeId);
                return (
                  <label
                    key={emp.employeeId}
                    className="flex items-center justify-between px-3 py-2 hover:bg-[#F7F8FF] cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEmp(emp.employeeId)}
                        className="rounded border-[#D9DEF0]"
                      />
                      <span className="font-semibold text-[#202844]">{emp.fullName}</span>
                      <span className="text-[#7C879B] font-mono">{emp.employeeCode}</span>
                    </div>
                    <span className="text-[11px] text-[#64718A]">{emp.primaryStatus}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Attendance Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="On Leave">On Leave (HR Annotation)</option>
                <option value="Weekly Off">Weekly Off</option>
                <option value="Holiday">Holiday</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Work Arrangement</label>
              <select
                value={workArrangement}
                onChange={(e) => setWorkArrangement(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              >
                <option value="In Office">In Office</option>
                <option value="Work From Home">Work From Home</option>
                <option value="Field Work">Field Work</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">
                Check-In Time (HH:mm)
              </label>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">
                Check-Out Time (HH:mm)
              </label>
              <input
                type="time"
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs"
              />
            </div>
          </div>

          {needsCorrection && (
            <div className="rounded-xl border border-[#E6E9F5] bg-[#F8F9FF] px-3 py-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#64718A]">
                Working Hours (auto-calculated)
              </span>
              <span className="text-xs font-bold text-[#202844]">
                {estimatedWorkMinutes !== null
                  ? `${Math.floor(estimatedWorkMinutes / 60)}h ${estimatedWorkMinutes % 60}m`
                  : '—'}
              </span>
            </div>
          )}

          {needsCorrection ? (
            <div>
              <label className="block font-semibold text-[#202844] mb-1">
                Correction Reason <span className="text-[#DC526A]">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Explain why this historical/finalized record is being corrected..."
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] text-xs"
              />
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Remarks (Optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional note..."
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] text-xs"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E9F5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] font-semibold text-[#64718A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : needsCorrection ? 'Submit Correction' : 'Save Attendance'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
