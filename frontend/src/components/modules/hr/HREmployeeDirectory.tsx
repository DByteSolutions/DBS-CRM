'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  Eye,
  UserCheck,
  Building2,
  Lock,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { EmployeeHRRecord } from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { formatINR } from '@/lib/currency';
import { getEmploymentStatusBadge } from '@/lib/hrSelectors';
import { Pagination } from '@/components/ui/Pagination';
import { HREmploymentStatusModal } from './HREmploymentStatusModal';
import { HRRecordFormModal } from './HRRecordFormModal';
import { HRCompensationModal } from './HRCompensationModal';
import { fetchEmployeeDirectory, EmployeeDirectoryRecord } from '@/lib/accountsApi';

interface HREmployeeDirectoryProps {
  externalStatusFilter?: string;
}

export const HREmployeeDirectory: React.FC<HREmployeeDirectoryProps> = ({
  externalStatusFilter,
}) => {
  const { hrRecords, documents } = useHR();
  const { employees } = useTeam();
  const { role } = useRolePreview();
  const [directoryEmployees, setDirectoryEmployees] = useState<EmployeeDirectoryRecord[]>([]);

  React.useEffect(() => {
    fetchEmployeeDirectory({ limit: 100 })
      .then((res) => setDirectoryEmployees(res.items || []))
      .catch(() => {});
  }, []);

  // Map employees by canonical ID (combining TeamContext + real MongoDB directory)
  const employeeMap = useMemo(() => {
    const map = new Map<string, {
      id: string;
      employeeCode: string;
      fullName: string;
      workEmail: string;
      department: string;
      designation: string;
      initials: string;
      reportingManagerId?: string | null;
      reportingManagerName?: string | null;
    }>(employees.map((e) => [e.id, e]));
    directoryEmployees.forEach((d) => {
      map.set(d.id, {
        id: d.id,
        employeeCode: d.employeeCode,
        fullName: d.fullName,
        workEmail: d.workEmail,
        department: d.department,
        designation: d.designation,
        initials: d.initials,
        reportingManagerId: d.reportingManager?.id || null,
        reportingManagerName: d.reportingManager?.fullName || null,
      });
    });
    return map;
  }, [employees, directoryEmployees]);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>(externalStatusFilter || 'All');
  const [multiStatusFilter, setMultiStatusFilter] = useState<string[] | null>(null); // For 'active' KPI filter
  const [selectedDocFilter, setSelectedDocFilter] = useState<string>('All');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(8);

  // Modal states
  const [statusModalRecord, setStatusModalRecord] = useState<EmployeeHRRecord | null>(null);
  const [compModalRecord, setCompModalRecord] = useState<EmployeeHRRecord | null>(null);
  const [isAddRecordOpen, setIsAddRecordOpen] = useState<boolean>(false);

  // Clear open modals on role switch or filter change
  React.useEffect(() => {
    setStatusModalRecord(null);
    setCompModalRecord(null);
    setIsAddRecordOpen(false);
  }, [role, multiStatusFilter]);

  // Sync external filter if passed
  React.useEffect(() => {
    if (externalStatusFilter) {
      if (externalStatusFilter === 'active') {
        // "Active Staff" KPI includes Active, Probation, and Notice Period
        setMultiStatusFilter(['Active', 'Probation', 'Notice Period']);
        setSelectedStatus('All');
      } else if (['probation', 'notice'].includes(externalStatusFilter)) {
        const map: Record<string, string> = {
          probation: 'Probation',
          notice: 'Notice Period',
        };
        setMultiStatusFilter(null);
        setSelectedStatus(map[externalStatusFilter] || 'All');
      } else if (externalStatusFilter === 'all') {
        setMultiStatusFilter(null);
        setSelectedStatus('All');
      }
    }
  }, [externalStatusFilter]);

  React.useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedDepartment, selectedStatus, selectedDocFilter, multiStatusFilter]);

  // Unique departments for filter
  const departments = useMemo(() => {
    const depts = new Set<string>();
    hrRecords.forEach((r) => {
      const emp = employeeMap.get(r.employeeId);
      if (emp?.department) depts.add(emp.department);
    });
    return ['All', ...Array.from(depts)];
  }, [hrRecords, employeeMap]);

  // Compute document review summaries per employee
  const employeeDocSummary = useMemo(() => {
    const map = new Map<string, { total: number; verified: number; pending: number; rejected: number }>();
    documents.forEach((doc) => {
      const current = map.get(doc.employeeId) || { total: 0, verified: 0, pending: 0, rejected: 0 };
      current.total += 1;
      if (doc.verificationStatus === 'Verified') current.verified += 1;
      else if (doc.verificationStatus === 'Pending Review') current.pending += 1;
      else if (doc.verificationStatus === 'Rejected') current.rejected += 1;
      map.set(doc.employeeId, current);
    });
    return map;
  }, [documents]);

  // Filtered Records
  const filteredRecords = useMemo(() => {
    return hrRecords.filter((rec) => {
      const emp = employeeMap.get(rec.employeeId);
      const fullName = emp?.fullName || rec.employeeId;
      const employeeCode = emp?.employeeCode || '';
      const workEmail = emp?.workEmail || '';
      const designation = emp?.designation || '';
      const department = emp?.department || '';

      // Search
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchesName = fullName.toLowerCase().includes(q);
        const matchesCode = employeeCode.toLowerCase().includes(q);
        const matchesEmail = workEmail.toLowerCase().includes(q);
        const matchesDesig = designation.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesEmail && !matchesDesig) return false;
      }

      // Department
      if (selectedDepartment !== 'All' && department !== selectedDepartment) {
        return false;
      }

      // Employment Status
      if (multiStatusFilter) {
        // Multi-status filter (e.g., when 'active' KPI is clicked)
        if (!multiStatusFilter.includes(rec.employmentStatus)) {
          return false;
        }
      } else if (selectedStatus !== 'All' && rec.employmentStatus !== selectedStatus) {
        return false;
      }

      // Document compliance status filter
      if (selectedDocFilter !== 'All') {
        const docSummary = employeeDocSummary.get(rec.employeeId) || {
          total: 0,
          verified: 0,
          pending: 0,
          rejected: 0,
        };
        if (selectedDocFilter === 'Pending' && docSummary.pending === 0) return false;
        if (selectedDocFilter === 'Verified' && (docSummary.total === 0 || docSummary.pending > 0 || docSummary.rejected > 0)) {
          return false;
        }
        if (selectedDocFilter === 'Rejected' && docSummary.rejected === 0) return false;
      }

      return true;
    });
  }, [hrRecords, searchQuery, selectedDepartment, selectedStatus, selectedDocFilter, employeeDocSummary, employeeMap, multiStatusFilter]);

  return (
    <div className="space-y-4">
      {/* Top Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, employee code (e.g. DBS-DEV-001), designation..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-4 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-hidden"
          >
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                Dept: {dept}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setMultiStatusFilter(null); // Reset multi-status filter on manual change
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-hidden"
          >
            <option value="All">Status: All</option>
            <option value="Active">Active</option>
            <option value="Probation">Probation</option>
            <option value="Notice Period">Notice Period</option>
            <option value="Inactive">Inactive</option>
            <option value="Exited">Exited</option>
          </select>

          {/* Document Verification Filter */}
          <select
            value={selectedDocFilter}
            onChange={(e) => setSelectedDocFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-hidden"
          >
            <option value="All">Docs: All</option>
            <option value="Verified">Fully Verified</option>
            <option value="Pending">Pending Review</option>
            <option value="Rejected">Needs Correction</option>
          </select>

          {/* Enroll Record Button */}
          <button
            onClick={() => setIsAddRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Enroll Record</span>
          </button>
        </div>
      </div>

      {/* Roster Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department & Role</th>
                <th className="py-3 px-4">Lifecycle Status</th>
                <th className="py-3 px-4">Joining Date</th>
                <th className="py-3 px-4">Reporting Manager</th>
                <th className="py-3 px-4">Documents Status</th>
                <th className="py-3 px-4">Annual CTC (INR)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <UserCheck className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">No HR employee records matched your criteria.</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Try clearing filters or search query to view all staff.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map((rec) => {
                  const emp = employeeMap.get(rec.employeeId);
                  const fullName = emp?.fullName || rec.employeeId;
                  const employeeCode = emp?.employeeCode || '';
                  const workEmail = emp?.workEmail || '';
                  const designation = emp?.designation || '';
                  const department = emp?.department || '';
                  const reportingManager = emp?.reportingManagerName || 'Executive Board';

                  const statusBadge = getEmploymentStatusBadge(rec.employmentStatus);
                  const docInfo = employeeDocSummary.get(rec.employeeId) || {
                    total: 0,
                    verified: 0,
                    pending: 0,
                    rejected: 0,
                  };

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Employee details */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs">
                            {fullName
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)}
                          </div>
                          <div>
                            <Link
                              href={`/admin/employees/${rec.employeeId}`}
                              className="font-bold text-slate-900 hover:text-indigo-600 transition"
                            >
                              {fullName}
                            </Link>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                              <span>{employeeCode}</span>
                              <span>•</span>
                              <span className="font-sans truncate max-w-[140px]">{workEmail}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Department & Role */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{designation}</div>
                        <div className="text-[11px] text-slate-500">{department}</div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.bg} ${statusBadge.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full bg-current`} />
                          <span>{rec.employmentStatus}</span>
                        </span>
                        {rec.employmentStatus === 'Probation' && rec.probationEndDate && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Ends: {rec.probationEndDate}
                          </div>
                        )}
                        {rec.employmentStatus === 'Notice Period' && (
                          <div className="text-[10px] text-purple-600 font-medium mt-0.5">
                            Notice: {rec.noticePeriodDays}d
                          </div>
                        )}
                      </td>

                      {/* Joining Date */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {new Date(rec.dateOfJoining).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        <div className="text-[11px] text-slate-400">
                          {rec.workArrangement}
                        </div>
                      </td>

                      {/* Reporting Manager */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="font-medium text-slate-700">{reportingManager}</span>
                      </td>

                      {/* Documents Status */}
                      <td className="py-3.5 px-4">
                        {docInfo.total === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">No docs uploaded</span>
                        ) : docInfo.pending > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">
                            <Clock className="h-3 w-3" />
                            <span>{docInfo.pending} Pending Review</span>
                          </span>
                        ) : docInfo.rejected > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-3 w-3" />
                            <span>{docInfo.rejected} Rejected</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>All {docInfo.total} Verified</span>
                          </span>
                        )}
                      </td>

                      {/* Compensation (Confidential INR) */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-900">
                            {formatINR(rec.currentCompensation.annualCtcINR)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatINR(rec.currentCompensation.monthlyGrossINR)} / mo
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setStatusModalRecord(rec)}
                            title="Update Status"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition"
                          >
                            Status
                          </button>
                          <button
                            onClick={() => setCompModalRecord(rec)}
                            title="Revise Compensation"
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition"
                          >
                            ₹ CTC
                          </button>
                          <Link
                            href={`/admin/employees/${rec.employeeId}`}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View File</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info & Pagination */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3">
          <div className="mb-2 text-[11px] text-slate-400">
            Protected under IT Act 2000 &amp; Company Non-Disclosure Policy
          </div>
          <Pagination
            currentPage={page}
            totalPages={Math.max(1, Math.ceil(filteredRecords.length / pageSize))}
            onPageChange={setPage}
            totalItems={filteredRecords.length}
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
          />
        </div>
      </div>

      {/* Modals */}
      <HREmploymentStatusModal
        isOpen={Boolean(statusModalRecord)}
        onClose={() => setStatusModalRecord(null)}
        record={statusModalRecord}
      />

      <HRCompensationModal
        isOpen={Boolean(compModalRecord)}
        onClose={() => setCompModalRecord(null)}
        record={compModalRecord}
      />

      <HRRecordFormModal
        isOpen={isAddRecordOpen}
        onClose={() => setIsAddRecordOpen(false)}
        recordToEdit={null}
      />
    </div>
  );
};
