'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, FileText } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useHR } from '@/context/HRContext';
import { deriveHRKpis } from '@/lib/hrSelectors';
import { HRHeader } from '@/components/modules/hr/HRHeader';
import { HRKpiCards } from '@/components/modules/hr/HRKpiCards';
import { HREmployeeDirectory } from '@/components/modules/hr/HREmployeeDirectory';
import { HRAccessRestricted } from '@/components/modules/hr/HRAccessRestricted';
import { HRRecordFormModal } from '@/components/modules/hr/HRRecordFormModal';

export default function AdminEmployeesPage() {
  const { role } = useRolePreview();
  const { isAuthorizedForHR, hrRecords, documents } = useHR();

  const [activeKpiFilter, setActiveKpiFilter] = useState<string>('all');
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState<boolean>(false);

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
          { label: 'Employee HR Records' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/documents"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>Document Vault →</span>
            </Link>
            <button
              onClick={() => setIsEnrollModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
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

        {/* Directory Table */}
        <HREmployeeDirectory
          externalStatusFilter={activeKpiFilter}
        />
      </div>

      {/* Enroll Record Modal */}
      <HRRecordFormModal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
      />
    </div>
  );
}
