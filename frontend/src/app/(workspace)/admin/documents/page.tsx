'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Users, UploadCloud, ArrowLeft } from 'lucide-react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useHR } from '@/context/HRContext';
import { HRHeader } from '@/components/modules/hr/HRHeader';
import { HRDocumentVault } from '@/components/modules/hr/HRDocumentVault';
import { HRAccessRestricted } from '@/components/modules/hr/HRAccessRestricted';

export default function AdminDocumentsPage() {
  const { role } = useRolePreview();
  const { isAuthorizedForHR } = useHR();

  // Security gate: strictly SUPER_ADMIN and HR
  if (!isAuthorizedForHR) {
    return <HRAccessRestricted currentRole={role} />;
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      {/* Header */}
      <HRHeader
        title="Employee Documents Vault"
        description="Confidential personnel document repository for employment agreements, identity metadata, and statutory verification workflows. Maintained in-memory for frontend simulation."
        badge="Confidential Document Vault (Local Simulation)"
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Documents Vault' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/employees"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <Users className="h-3.5 w-3.5 text-indigo-600" />
              <span>HR Employee Directory →</span>
            </Link>
          </div>
        }
      />

      <div className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
        <HRDocumentVault />
      </div>
    </div>
  );
}
