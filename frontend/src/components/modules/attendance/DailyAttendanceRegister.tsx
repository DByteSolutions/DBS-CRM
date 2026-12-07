/**
 * Dream Byte Solutions — Daily Attendance Register Table Component
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
  HelpCircle,
  Coffee,
  AlertCircle,
  Save,
  RotateCcw,
  Sliders,
  Eye,
  Check,
  Edit2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { useTeam } from '@/context/TeamContext';
import { useHR } from '@/context/HRContext';
import {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceWorkArrangement,
} from '@/types/attendance';
import { isEmployeeEligibleForDate } from '@/lib/attendanceSelectors';
import { calculateWorkDurationMinutes, formatMinutesToHours } from '@/lib/attendanceDateUtils';

interface DailyAttendanceRegisterProps {
  onOpenCorrection: (record: AttendanceRecord) => void;
  onViewEmployeeHistory: (employeeId: string) => void;
  statusFilterFromKpi?: AttendanceStatus | 'All';
}

export function DailyAttendanceRegister({
  onOpenCorrection,
  onViewEmployeeHistory,
  statusFilterFromKpi,
}: DailyAttendanceRegisterProps) {
  const {
    records,
    selectedDate,
    saveDailyRegister,
    canMarkAttendance,
    markBulkAttendance,
  } = useAttendance();

  const { employees } = useTeam();
  const { hrRecords } = useHR();

  // Search and filters
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<string>(statusFilterFromKpi || 'All');

  useEffect(() => {
    if (statusFilterFromKpi) {
      setStatusFilter(statusFilterFromKpi);
    }
  }, [statusFilterFromKpi]);

  // Bulk selected employee IDs
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);

  // Local draft state for entries being edited before clicking "Save Register"
  const [draftEntries, setDraftEntries] = useState<
    Record<
      string,
      {
        status: AttendanceStatus;
        checkInTime?: string;
        checkOutTime?: string;
        workArrangement?: AttendanceWorkArrangement;
        remarks?: string;
      }
    >
  >({});

  const [isDirty, setIsDirty] = useState(false);
  const [saveBannerMessage, setSaveBannerMessage] = useState<string | null>(null);

  // Sync draft whenever selectedDate or records change
  useEffect(() => {
    const existingDateRecords = records.filter((r) => r.date === selectedDate);
    const draft: Record<
      string,
      {
        status: AttendanceStatus;
        checkInTime?: string;
        checkOutTime?: string;
        workArrangement?: AttendanceWorkArrangement;
        remarks?: string;
      }
    > = {};

    employees.forEach((emp) => {
      const rec = existingDateRecords.find((r) => r.employeeId === emp.id);
      if (rec) {
        draft[emp.id] = {
          status: rec.status,
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime,
          workArrangement: rec.workArrangement,
          remarks: rec.remarks,
        };
      } else {
        // Not marked yet by default
        draft[emp.id] = {
          status: 'Not Marked',
          workArrangement: 'In Office',
        };
      }
    });

    setDraftEntries(draft);
    setIsDirty(false);
    setSelectedEmpIds([]);
  }, [selectedDate, records, employees]);

  // Departments list for filter
  const departments = useMemo(() => {
    const set = new Set(employees.map((e) => e.department));
    return ['All', ...Array.from(set)];
  }, [employees]);

  // Filtered list of eligible employees for this date
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const hr = hrRecords.find((h) => h.employeeId === emp.id);
      const eligibility = isEmployeeEligibleForDate(emp, hr, selectedDate);
      if (!eligibility.eligible) return false;

      const matchesSearch =
        searchQuery.trim() === '' ||
        emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.designation.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept =
        departmentFilter === 'All' || emp.department === departmentFilter;

      const currentStatus = draftEntries[emp.id]?.status || 'Not Marked';
      const matchesStatus =
        statusFilter === 'All' || currentStatus === statusFilter;

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [employees, hrRecords, selectedDate, searchQuery, departmentFilter, statusFilter, draftEntries]);

  // Draft update handlers
  const handleStatusChange = (employeeId: string, newStatus: AttendanceStatus) => {
    setDraftEntries((prev) => {
      const curr = prev[employeeId] || { status: 'Not Marked' };
      return {
        ...prev,
        [employeeId]: {
          ...curr,
          status: newStatus,
          // Set default check-in/out times if switching to Present and none set
          checkInTime:
            newStatus === 'Present' && !curr.checkInTime ? '09:30' : curr.checkInTime,
          checkOutTime:
            newStatus === 'Present' && !curr.checkOutTime ? '18:30' : curr.checkOutTime,
        },
      };
    });
    setIsDirty(true);
  };

  const handleTimeChange = (
    employeeId: string,
    field: 'checkInTime' | 'checkOutTime',
    val: string
  ) => {
    setDraftEntries((prev) => {
      const curr = prev[employeeId] || { status: 'Not Marked' };
      return {
        ...prev,
        [employeeId]: {
          ...curr,
          [field]: val,
        },
      };
    });
    setIsDirty(true);
  };

  const handleArrangementChange = (
    employeeId: string,
    val: AttendanceWorkArrangement
  ) => {
    setDraftEntries((prev) => {
      const curr = prev[employeeId] || { status: 'Not Marked' };
      return {
        ...prev,
        [employeeId]: {
          ...curr,
          workArrangement: val,
        },
      };
    });
    setIsDirty(true);
  };

  const handleRemarksChange = (employeeId: string, val: string) => {
    setDraftEntries((prev) => {
      const curr = prev[employeeId] || { status: 'Not Marked' };
      return {
        ...prev,
        [employeeId]: {
          ...curr,
          remarks: val,
        },
      };
    });
    setIsDirty(true);
  };

  // Bulk quick marking of currently selected employees
  const handleApplyBulkStatusToDraft = (status: AttendanceStatus) => {
    if (selectedEmpIds.length === 0) return;
    setDraftEntries((prev) => {
      const updated = { ...prev };
      selectedEmpIds.forEach((id) => {
        updated[id] = {
          ...(updated[id] || { status: 'Not Marked' }),
          status,
          checkInTime: status === 'Present' ? '09:30' : undefined,
          checkOutTime: status === 'Present' ? '18:30' : undefined,
        };
      });
      return updated;
    });
    setIsDirty(true);
  };

  // Toggle selection
  const handleToggleSelectAll = () => {
    if (selectedEmpIds.length === filteredEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(filteredEmployees.map((e) => e.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Save register handler
  const handleSaveAll = () => {
    const recordsToSave = filteredEmployees.map((emp) => {
      const draft = draftEntries[emp.id] || { status: 'Not Marked' };
      return {
        employeeId: emp.id,
        status: draft.status,
        checkInTime: draft.checkInTime,
        checkOutTime: draft.checkOutTime,
        workArrangement: draft.workArrangement,
        remarks: draft.remarks,
      };
    });

    const res = saveDailyRegister(selectedDate, recordsToSave);
    if (res.success) {
      setIsDirty(false);
      setSaveBannerMessage(
        `Successfully saved attendance register for ${res.savedCount} employees on ${selectedDate}.`
      );
      setTimeout(() => setSaveBannerMessage(null), 4000);
    }
  };

  // Reset unsaved changes
  const handleResetDraft = () => {
    const existingDateRecords = records.filter((r) => r.date === selectedDate);
    const draft: Record<string, any> = {};
    employees.forEach((emp) => {
      const rec = existingDateRecords.find((r) => r.employeeId === emp.id);
      if (rec) {
        draft[emp.id] = {
          status: rec.status,
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime,
          workArrangement: rec.workArrangement,
          remarks: rec.remarks,
        };
      } else {
        draft[emp.id] = {
          status: 'Not Marked',
          workArrangement: 'In Office',
        };
      }
    });
    setDraftEntries(draft);
    setIsDirty(false);
  };

  return (
    <div className="space-y-4">
      {/* Save Notification / Alerts */}
      {saveBannerMessage && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{saveBannerMessage}</span>
        </div>
      )}

      {/* Filter and Bulk Action Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 relative min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search employee by name, ID or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Dept:</span>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Present">Present (P)</option>
              <option value="Absent">Absent (A)</option>
              <option value="Half Day">Half Day (HD)</option>
              <option value="On Leave">On Leave (L)</option>
              <option value="Not Marked">Not Marked (—)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Action Sticky Strip when items selected */}
      {selectedEmpIds.length > 0 && canMarkAttendance && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-2 text-indigo-900 font-semibold">
            <Check className="w-4 h-4 text-indigo-600" />
            <span>{selectedEmpIds.length} employees selected</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleApplyBulkStatusToDraft('Present')}
              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md transition shadow-2xs"
            >
              Mark Present
            </button>
            <button
              type="button"
              onClick={() => handleApplyBulkStatusToDraft('Absent')}
              className="px-2.5 py-1 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-md transition shadow-2xs"
            >
              Mark Absent
            </button>
            <button
              type="button"
              onClick={() => handleApplyBulkStatusToDraft('Half Day')}
              className="px-2.5 py-1 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-md transition shadow-2xs"
            >
              Mark Half Day
            </button>
            <button
              type="button"
              onClick={() => handleApplyBulkStatusToDraft('On Leave')}
              className="px-2.5 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md transition shadow-2xs"
            >
              Mark Leave
            </button>
            <button
              type="button"
              onClick={() => setSelectedEmpIds([])}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-800 transition"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Main Register Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              Daily Attendance Register ({filteredEmployees.length} Eligible Staff)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select status or enter manual punch times. Invariant: Unmarked employees remain 'Not Marked'.
            </p>
          </div>

          {/* Save / Reset Register Buttons */}
          {canMarkAttendance && (
            <div className="flex items-center gap-2">
              {isDirty && (
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Reset Changes</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveAll}
                className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-lg shadow-sm transition ${
                  isDirty
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white ring-2 ring-indigo-500/20'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Register {isDirty && '(Unsaved)'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-slate-100/75 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredEmployees.length > 0 &&
                      selectedEmpIds.length === filteredEmployees.length
                    }
                    onChange={handleToggleSelectAll}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </th>
                <th className="py-3 px-4 w-[240px]">Employee</th>
                <th className="py-3 px-3 w-[150px]">Department</th>
                <th className="py-3 px-3 w-[160px]">Attendance Status</th>
                <th className="py-3 px-3 w-[130px]">In / Out Times</th>
                <th className="py-3 px-3 w-[90px]">Duration</th>
                <th className="py-3 px-3 w-[130px]">Work Mode</th>
                <th className="py-3 px-4">Remarks</th>
                <th className="py-3 px-3 w-[90px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No eligible employees matching the criteria for {selectedDate}.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const draft = draftEntries[emp.id] || { status: 'Not Marked' };
                  const duration = calculateWorkDurationMinutes(
                    draft.checkInTime,
                    draft.checkOutTime
                  );
                  const isSelected = selectedEmpIds.includes(emp.id);

                  const existingRecord = records.find(
                    (r) => r.employeeId === emp.id && r.date === selectedDate
                  );

                  return (
                    <tr
                      key={emp.id}
                      className={`hover:bg-slate-50/70 transition ${
                        isSelected ? 'bg-indigo-50/30' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-4 text-center align-middle">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectOne(emp.id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>

                      {/* Employee Info */}
                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                            {emp.fullName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {emp.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {emp.id} • {emp.designation}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-3 px-3 align-middle text-slate-600 font-medium">
                        {emp.department}
                      </td>

                      {/* Status Selector */}
                      <td className="py-3 px-3 align-middle">
                        <select
                          value={draft.status}
                          disabled={!canMarkAttendance}
                          onChange={(e) =>
                            handleStatusChange(emp.id, e.target.value as AttendanceStatus)
                          }
                          className={`w-full text-xs font-semibold rounded-lg px-2 py-1 border transition focus:outline-none ${
                            draft.status === 'Present'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : draft.status === 'Absent'
                              ? 'bg-rose-50 text-rose-800 border-rose-300'
                              : draft.status === 'Half Day'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : draft.status === 'On Leave'
                              ? 'bg-blue-50 text-blue-800 border-blue-300'
                              : draft.status === 'Weekly Off'
                              ? 'bg-slate-100 text-slate-700 border-slate-300'
                              : draft.status === 'Holiday'
                              ? 'bg-purple-50 text-purple-800 border-purple-300'
                              : 'bg-slate-50 text-slate-500 border-slate-300'
                          }`}
                        >
                          <option value="Not Marked">Not Marked (—)</option>
                          <option value="Present">Present (P)</option>
                          <option value="Absent">Absent (A)</option>
                          <option value="Half Day">Half Day (HD)</option>
                          <option value="On Leave">On Leave (L)</option>
                          <option value="Weekly Off">Weekly Off (WO)</option>
                          <option value="Holiday">Holiday (H)</option>
                        </select>
                      </td>

                      {/* In / Out Times */}
                      <td className="py-3 px-3 align-middle">
                        <div className="flex items-center gap-1">
                          <input
                            type="time"
                            value={draft.checkInTime || ''}
                            disabled={!canMarkAttendance}
                            onChange={(e) => handleTimeChange(emp.id, 'checkInTime', e.target.value)}
                            className="w-16 text-[11px] p-1 bg-slate-50 border border-slate-200 rounded font-mono text-slate-700"
                            placeholder="In"
                          />
                          <span className="text-slate-400">-</span>
                          <input
                            type="time"
                            value={draft.checkOutTime || ''}
                            disabled={!canMarkAttendance}
                            onChange={(e) => handleTimeChange(emp.id, 'checkOutTime', e.target.value)}
                            className="w-16 text-[11px] p-1 bg-slate-50 border border-slate-200 rounded font-mono text-slate-700"
                            placeholder="Out"
                          />
                        </div>
                      </td>

                      {/* Work Duration */}
                      <td className="py-3 px-3 align-middle text-slate-600 font-mono text-[11px]">
                        {formatMinutesToHours(duration)}
                      </td>

                      {/* Work Arrangement */}
                      <td className="py-3 px-3 align-middle">
                        <select
                          value={draft.workArrangement || 'In Office'}
                          disabled={!canMarkAttendance}
                          onChange={(e) =>
                            handleArrangementChange(
                              emp.id,
                              e.target.value as AttendanceWorkArrangement
                            )
                          }
                          className="w-full text-[11px] bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-700 focus:outline-none"
                        >
                          <option value="In Office">In Office</option>
                          <option value="Work From Home">Remote / WFH</option>
                          <option value="Client Site">Client Site</option>
                        </select>
                        {existingRecord?.checkInVerificationMethod === 'OFFICE_NETWORK' && (
                          <div className="mt-1 text-[10px] font-medium text-emerald-700 dark:text-[#34D399] truncate">
                            Verified: {existingRecord.verifiedOfficeNetworkName || 'Office Network'}
                          </div>
                        )}
                      </td>

                      {/* Remarks */}
                      <td className="py-3 px-4 align-middle">
                        <input
                          type="text"
                          value={draft.remarks || ''}
                          disabled={!canMarkAttendance}
                          onChange={(e) => handleRemarksChange(emp.id, e.target.value)}
                          placeholder="Optional note..."
                          className="w-full text-xs p-1 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 focus:outline-none text-slate-700 placeholder-slate-400"
                        />
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3 text-right align-middle">
                        <div className="inline-flex items-center gap-1">
                          {existingRecord && existingRecord.isFinalized && (
                            <button
                              type="button"
                              onClick={() => onOpenCorrection(existingRecord)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition"
                              title="Correct attendance with audit reason"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewEmployeeHistory(emp.id)}
                            className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition"
                            title="View employee attendance history"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
