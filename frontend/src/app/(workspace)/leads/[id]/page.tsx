'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle, Users } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { LeadDetailView } from '@/components/modules/leads/LeadDetailView';
import { useLeads } from '@/context/LeadContext';
import { Button } from '@/components/ui/Button';

interface LeadDetailPageProps {
  params: { id: string };
}

export default function LeadDetailPage({ params }: LeadDetailPageProps) {
  const { getLeadById } = useLeads();
  const lead = getLeadById(params.id);

  // Missing Lead Error State
  if (!lead) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto py-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto text-red-600">
            <AlertCircle className="w-7 h-7 stroke-2" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-navy-900">This lead could not be found</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              The lead identifier <strong className="font-mono text-slate-700">&apos;{params.id}&apos;</strong> does not match any active demonstration records in this session, or it may have been reassigned or removed.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/leads">
              <Button variant="primary" size="md" className="gap-2 font-semibold text-xs shadow-xs">
                <ArrowLeft className="w-4 h-4" />
                <span>Return to All Leads</span>
              </Button>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <LeadDetailView lead={lead} />
    </PageContainer>
  );
}
