'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, CheckCircle2, AlertTriangle, UserPlus, IndianRupee } from 'lucide-react';
import {
  EmployeeHRRecord,
  EmploymentStatus,
  WorkArrangement,
  EmploymentType,
} from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { formatINR } from '@/lib/currency';
import { getNowInIST, formatDateToYMD } from '@/lib/reportDateUtils';
import { fetchEmployeeDirectory, EmployeeDirectoryRecord } from '@/lib/accountsApi';

interface HRRecordFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordToEdit?: EmployeeHRRecord | null;
  preselectedEmployeeId?: string;
  onSaved?: () => void;
}

export const HRRecordFormModal: React.FC<HRRecordFormModalProps> = ({
  isOpen,
  onClose,
  recordToEdit,
  preselectedEmployeeId,
  onSaved,
}) => {
  const { createHRRecord, updateHRRecord, hrRecords } = useHR();
  const { employees: teamEmployees } = useTeam();
  const [directoryEmployees, setDirectoryEmployees] = useState<EmployeeDirectoryRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    fetchEmployeeDirectory({ limit: 100 })
      .then((res) => setDirectoryEmployees(res.items || []))
      .catch(() => {});
  }, [isOpen]);

  const employees = useMemo(() => {
    const byId = new Map<
      string,
      { id: string; fullName: string; employeeCode: string; designation: string; department: string }
    >();
    teamEmployees.forEach((e) =>
      byId.set(e.id, {
        id: e.id,
        fullName: e.fullName,
        employeeCode: e.employeeCode,
        designation: e.designation,
        department: e.department,
      })
    );
    directoryEmployees.forEach((e) =>
      byId.set(e.id, {
        id: e.id,
        fullName: e.fullName,
        employeeCode: e.employeeCode,
        designation: e.designation,
        department: e.department,
      })
    );
    return Array.from(byId.values());
  }, [teamEmployees, directoryEmployees]);

  const isEditing = Boolean(recordToEdit);

  // Form states
  const [employeeId, setEmployeeId] = useState<string>(recordToEdit?.employeeId || '');
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>(
    recordToEdit?.employmentStatus || 'Active'
  );
  const [workArrangement, setWorkArrangement] = useState<WorkArrangement>(
    recordToEdit?.workArrangement || 'In Office'
  );
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    recordToEdit?.employmentType || 'Full-time Permanent'
  );
  const [dateOfJoining, setDateOfJoining] = useState<string>(
    recordToEdit?.dateOfJoining || formatDateToYMD(getNowInIST())
  );
  const [probationEndDate, setProbationEndDate] = useState<string>(
    recordToEdit?.probationEndDate || ''
  );
  const [noticePeriodDays, setNoticePeriodDays] = useState<number>(
    recordToEdit?.noticePeriodDays || 60
  );
  const [workLocation, setWorkLocation] = useState<string>(
    recordToEdit?.workLocation || 'Gurugram'
  );
  const [annualCTC, setAnnualCTC] = useState<number>(
    recordToEdit?.currentCompensation.annualCtcINR || 1200000
  );
  const [monthlyGross, setMonthlyGross] = useState<number>(
    recordToEdit?.currentCompensation.monthlyGrossINR || 100000
  );

  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sync when editing record changes
  React.useEffect(() => {
    if (recordToEdit) {
      setEmployeeId(recordToEdit.employeeId);
      setEmploymentStatus(recordToEdit.employmentStatus);
      setWorkArrangement(recordToEdit.workArrangement);
      setEmploymentType(recordToEdit.employmentType);
      setDateOfJoining(recordToEdit.dateOfJoining);
      setProbationEndDate(recordToEdit.probationEndDate || '');
      setNoticePeriodDays(recordToEdit.noticePeriodDays);
      setWorkLocation(recordToEdit.workLocation);
      setAnnualCTC(recordToEdit.currentCompensation.annualCtcINR);
      setMonthlyGross(recordToEdit.currentCompensation.monthlyGrossINR);
      setError('');
    } else {
      if (preselectedEmployeeId) {
        setEmployeeId(preselectedEmployeeId);
      } else {
        const enrolledIds = new Set(hrRecords.map((r: EmployeeHRRecord) => r.employeeId));
        const unenrolled = employees.find((e) => !enrolledIds.has(e.id));
        setEmployeeId(unenrolled ? unenrolled.id : employees[0]?.id || '');
      }
      setAnnualCTC(1200000);
      setMonthlyGross(100000);
      setError('');
    }
  }, [recordToEdit, hrRecords, employees, preselectedEmployeeId]);

  if (!isOpen) return null;

  const handleAnnualCTCChange = (val: number) => {
    setAnnualCTC(val);
    setMonthlyGross(Math.round(val / 12));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) {
      setError('Please select an employee.');
      return;
    }
    const teamEmp = employees.find((e) => e.id === employeeId);
    if (!teamEmp && !isEditing) {
      setError('Selected employee profile could not be found.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      if (isEditing && recordToEdit) {
        const res = await updateHRRecord(recordToEdit.employeeId, {
          employmentStatus,
          workArrangement,
          employmentType,
          dateOfJoining,
          probationEndDate: probationEndDate || undefined,
          noticePeriodDays,
          workLocation,
          currentCompensation: {
            annualCtcINR: annualCTC,
            monthlyGrossINR: monthlyGross,
            effectiveDate: dateOfJoining,
          },
        });
        if (res.success) {
          onSaved?.();
          onClose();
        } else {
          setError(res.error || 'Failed to update record.');
        }
      } else if (teamEmp) {
        const res = await createHRRecord({
          employeeId: teamEmp.id,
          employmentStatus,
          workArrangement,
          leaveStatus: 'No Recorded Leave',
          employmentType,
          dateOfJoining,
          probationEndDate: probationEndDate || undefined,
          noticePeriodDays,
          workLocation,
          currentCompensation: {
            annualCtcINR: annualCTC,
            monthlyGrossINR: monthlyGross,
            effectiveDate: dateOfJoining,
          },
          compensationHistory: [
            {
              id: `rev-initial-${Date.now()}`,
              effectiveDate: dateOfJoining,
              annualCtcINR: annualCTC,
              monthlyGrossINR: monthlyGross,
              revisedBy: 'HR Admin',
              notes: 'Initial joining offer compensation',
            },
          ],
          confidentialNotes: [],
        });
        if (res.success) {
          onSaved?.();
          onClose();
        } else {
          setError(res.error || 'Failed to enroll HR record.');
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to save employee HR record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                {isEditing ? 'Edit Confidential HR Record' : 'Enroll Employee HR Record'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Confidential personnel master record and compensation parameters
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

          {/* Employee Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Canonical Employee <span className="text-rose-500">*</span>
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={isEditing}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-white disabled:bg-slate-50 font-medium"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) — {emp.designation} ({emp.department})
                </option>
              ))}
            </select>
          </div>

          {/* Status & Work Arrangement */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employment Status <span className="text-rose-500">*</span>
              </label>
              <select
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
              >
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="Notice Period">Notice Period</option>
                <option value="Inactive">Inactive</option>
                <option value="Exited">Exited</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work Arrangement <span className="text-rose-500">*</span>
              </label>
              <select
                value={workArrangement}
                onChange={(e) => setWorkArrangement(e.target.value as WorkArrangement)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
              >
                <option value="In Office">In Office</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contract Type <span className="text-rose-500">*</span>
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 bg-white"
              >
                <option value="Full-time Permanent">Full-time Permanent</option>
                <option value="Full-time Contract">Full-time Contract</option>
                <option value="Part-time">Part-time</option>
                <option value="Internship">Internship</option>
              </select>
            </div>
          </div>

          {/* Joining Date, Probation End Date & Notice Period */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Joining Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={dateOfJoining}
                onChange={(e) => setDateOfJoining(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Probation End Date
              </label>
              <input
                type="date"
                value={probationEndDate}
                onChange={(e) => setProbationEndDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Notice Period (Days)
              </label>
              <input
                type="number"
                min="0"
                step="15"
                value={noticePeriodDays}
                onChange={(e) => setNoticePeriodDays(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Location */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Work Location / Base Branch
            </label>
            <input
              type="text"
              value={workLocation}
              onChange={(e) => setWorkLocation(e.target.value)}
              placeholder="e.g. Gurugram, Delhi NCR"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
            />
          </div>

          {/* Compensation Section */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
              <IndianRupee className="h-3.5 w-3.5" />
              <span>Compensation Package (INR / ₹)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Annual CTC (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={annualCTC}
                  onChange={(e) => handleAnnualCTCChange(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">{formatINR(annualCTC)} / year</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Gross Monthly Salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={monthlyGross}
                  onChange={(e) => setMonthlyGross(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">{formatINR(monthlyGross)} / month</span>
              </div>
            </div>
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
              <span>{isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Enroll Record'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
