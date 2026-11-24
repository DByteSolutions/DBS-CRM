'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, UserX, FileText } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { HRHeader } from '@/components/modules/hr/HRHeader';
import { HREmployeeProfile } from '@/components/modules/hr/HREmployeeProfile';
import { HRAccessRestricted } from '@/components/modules/hr/HRAccessRestricted';

interface AdminEmployeeDetailPageProps {
  params: { id: string };
}

export default function AdminEmployeeDetailPage({ params }: AdminEmployeeDetailPageProps) {
  const { role } = useRolePreview();
  const { isAuthorizedForHR, getHRRecordForEmployee, hrRecords } = useHR();
  const { employees } = useTeam();

  // Security gate: strictly SUPER_ADMIN and HR
  if (!isAuthorizedForHR) {
    return <HRAccessRestricted currentRole={role} />;
  }

  // Find record by employeeId (e.g. "emp-aditya") or record id (e.g. "hr-emp-aditya")
  const record =
    getHRRecordForEmployee(params.id) ||
    hrRecords.find((r) => r.id === params.id) ||
    hrRecords.find((r) => r.employeeId === params.id);

  const empDetails = employees.find((e) => e.id === record?.employeeId);
  const fullName = empDetails?.fullName || record?.employeeId || params.id;
  const employeeCode = empDetails?.employeeCode || '';

  if (!record) {
    return (
      <div className="min-h-screen bg-slate-50/50 pb-12">
        <HRHeader
          title="Personnel Record Not Found"
          description={`No confidential HR record was located matching identifier: '${params.id}'.`}
          breadcrumbs={[
            { label: 'Admin', href: '/admin' },
            { label: 'Employee HR Records', href: '/admin/employees' },
            { label: params.id },
          ]}
        />
        <div className="mx-auto max-w-lg p-6 mt-12 text-center bg-white rounded-2xl border border-slate-200 shadow-sm">
          <UserX className="mx-auto h-12 w-12 text-slate-300 mb-3" />
          <h2 className="text-base font-bold text-slate-900">Record Not Found</h2>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            The requested employee identifier <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">{params.id}</code> does not match any enrolled personnel files in the confidential HR repository.
          </p>
          <div className="mt-6">
            <Link
              href="/admin/employees"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to HR Employees Roster</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      {/* Header */}
      <HRHeader
        title={`${fullName} — Confidential HR File`}
        description={`Personnel profile, compensation schedule, executed contracts, and confidential notes for employee ${employeeCode}.`}
        badge="Confidential File"
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Employee HR Records', href: '/admin/employees' },
          { label: `${fullName} (${employeeCode})` },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/employees"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Roster</span>
            </Link>
            <Link
              href="/admin/documents"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>Vault</span>
            </Link>
          </div>
        }
      />

      <div className="mx-auto max-w-7xl p-4 sm:p-6">
        <HREmployeeProfile record={record} />
      </div>
    </div>
  );
}
