'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Plus, FileText, UserPlus, Search, Users, ShieldCheck } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useHR } from '@/context/HRContext';
import { deriveHRKpis } from '@/lib/hrSelectors';
import { HRHeader } from '@/components/modules/hr/HRHeader';
import { HRKpiCards } from '@/components/modules/hr/HRKpiCards';
import { HREmployeeDirectory } from '@/components/modules/hr/HREmployeeDirectory';
import { HRAccessRestricted } from '@/components/modules/hr/HRAccessRestricted';
import { HRRecordFormModal } from '@/components/modules/hr/HRRecordFormModal';
import { CreateEmployeeModal } from '@/components/modules/hr/CreateEmployeeModal';
import {
  EmployeeDirectoryRecord,
  fetchEmployeeDirectory,
} from '@/lib/accountsApi';

export default function AdminEmployeesPage() {
  const { role } = useRolePreview();
  const { isAuthorizedForHR, hrRecords, documents } = useHR();

  const [activeKpiFilter, setActiveKpiFilter] = useState<string>('all');
  const [activeView, setActiveView] = useState<'hr' | 'directory'>('hr');
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState<boolean>(false);
  const [isCreateEmployeeOpen, setIsCreateEmployeeOpen] = useState<boolean>(false);
  const [preselectedEmpId, setPreselectedEmpId] = useState<string | undefined>(undefined);

  // Canonical Employee Directory state
  const [directoryItems, setDirectoryItems] = useState<EmployeeDirectoryRecord[]>([]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryDept, setDirectoryDept] = useState('');
  const [directoryLoading, setDirectoryLoading] = useState(false);

  const loadDirectory = useCallback(async () => {
    try {
      setDirectoryLoading(true);
      const res = await fetchEmployeeDirectory({
        limit: 100,
        search: directorySearch.trim() || undefined,
        department: directoryDept || undefined,
      });
      setDirectoryItems(res.items || []);
    } catch {
      // Ignore if unauthenticated in preview mode
    } finally {
      setDirectoryLoading(false);
    }
  }, [directorySearch, directoryDept]);

  useEffect(() => {
    if (isAuthorizedForHR) {
      loadDirectory();
    }
  }, [isAuthorizedForHR, loadDirectory]);

  const kpis = useMemo(() => {
    return deriveHRKpis(hrRecords, documents);
  }, [hrRecords, documents]);

  // Security gate: strictly SUPER_ADMIN and HR
  if (!isAuthorizedForHR) {
    return <HRAccessRestricted currentRole={role} />;
  }

  const handleKpiFilterClick = (filterType: string) => {
    setActiveKpiFilter(filterType);
  };

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      {/* Header */}
      <HRHeader
        title="Employee HR Records & Personnel Administration"
        description="Maintain confidential employee lifecycle records, statutory compliance documentation, compensation packages in INR, and confidential HR notes."
        badge="Confidential HR Records"
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Employee Management' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/documents"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>Document Vault →</span>
            </Link>
            <button
              type="button"
              onClick={() => setIsCreateEmployeeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700 transition cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Create New Employee</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreselectedEmpId(undefined);
                setIsEnrollModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Enroll HR Record</span>
            </button>
          </div>
        }
      />

      <div className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
        {/* KPI Cards */}
        <HRKpiCards
          kpis={kpis}
          onFilterClick={handleKpiFilterClick}
          activeFilter={activeKpiFilter}
        />

        {/* View Switcher: Preserved HR Records vs Canonical Employee Directory */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveView('hr')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                activeView === 'hr'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              HR Records ({hrRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('directory')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeView === 'directory'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Canonical Employee Directory ({directoryItems.length})</span>
            </button>
          </div>
        </div>

        {activeView === 'hr' ? (
          <HREmployeeDirectory externalStatusFilter={activeKpiFilter} />
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="Search by name, code (EMP-DBS-...), email..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs w-72 outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={directoryDept}
                onChange={(e) => setDirectoryDept(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none"
              >
                <option value="">All Departments</option>
                <option value="Development">Development</option>
                <option value="Sales & Business Development">Sales &amp; Business Development</option>
                <option value="Project Operations">Project Operations</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Finance">Finance</option>
                <option value="Design">Design</option>
              </select>
            </div>

            {directoryLoading && directoryItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Loading canonical employee directory...
              </div>
            ) : directoryItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No canonical employees matched your search.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase">
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Department &amp; Designation</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">CRM Account</th>
                      <th className="py-2.5 px-4">Location</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {directoryItems.map((emp) => {
                      const hasHr = hrRecords.some((r) => r.employeeId === emp.id);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                                {emp.initials}
                              </div>
                              <div>
                                <div className="font-semibold text-slate-900">{emp.fullName}</div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  {emp.employeeCode} • {emp.workEmail}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-slate-800">{emp.designation}</div>
                            <div className="text-[11px] text-slate-500">{emp.department}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              {emp.employmentStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-4">
                            {emp.account?.status ? (
                              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                                {emp.account.status}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                Unprovisioned
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{emp.location}</td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                            {!hasHr && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreselectedEmpId(emp.id);
                                  setIsEnrollModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold cursor-pointer"
                              >
                                Enroll HR
                              </button>
                            )}
                            {!emp.hasAccount && (
                              <Link
                                href={`/admin/accounts?employeeId=${emp.id}`}
                                className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>Provision Account</span>
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create New Canonical Employee Modal */}
      <CreateEmployeeModal
        open={isCreateEmployeeOpen}
        onClose={() => setIsCreateEmployeeOpen(false)}
        onCreated={() => {
          loadDirectory();
        }}
        onEnrollHrRecord={(emp) => {
          setPreselectedEmpId(emp.id);
          setIsEnrollModalOpen(true);
        }}
      />

      {/* Enroll HR Record Modal */}
      <HRRecordFormModal
        isOpen={isEnrollModalOpen}
        preselectedEmployeeId={preselectedEmpId}
        onClose={() => {
          setIsEnrollModalOpen(false);
          setPreselectedEmpId(undefined);
        }}
      />
    </div>
  );
}
