'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, UserX } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { EmployeeProfile } from '@/components/modules/team/EmployeeProfile';
import { useTeam } from '@/context/TeamContext';
import { Button } from '@/components/ui/Button';

interface TeamDetailPageProps {
  params: { id: string };
}

export default function TeamDetailPage({ params }: TeamDetailPageProps) {
  const { getEmployeeById } = useTeam();
  const employee = getEmployeeById(params.id);

  if (!employee) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto py-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
            <UserX className="w-7 h-7 stroke-2" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-navy-900">Team Member Not Found</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              The employee identifier <strong className="font-mono text-slate-700">&apos;{params.id}&apos;</strong> does not match any active personnel in this CRM session.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/team">
              <Button variant="primary" size="md" className="gap-2 font-semibold text-xs shadow-xs">
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Team Directory</span>
              </Button>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <EmployeeProfile employee={employee} />
    </PageContainer>
  );
}
