'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ProspectDetailView } from '@/components/modules/data-collection/ProspectDetailView';
import { useProspects } from '@/context/ProspectContext';
import { Button } from '@/components/ui/Button';

interface DataCollectionDetailPageProps {
  params: { id: string };
}

export default function DataCollectionDetailPage({ params }: DataCollectionDetailPageProps) {
  const { getProspectById } = useProspects();
  const prospect = getProspectById(params.id);

  if (!prospect) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto py-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto text-red-600">
            <AlertCircle className="w-7 h-7 stroke-2" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-navy-900">This prospect entry could not be found</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              The research record identifier <strong className="font-mono text-slate-700">&apos;{params.id}&apos;</strong> does not match any active demonstration records in this session, or it may have been removed.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/data-collection">
              <Button variant="primary" size="md" className="gap-2 font-semibold text-xs shadow-xs">
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Data Collection</span>
              </Button>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <ProspectDetailView prospect={prospect} />
    </PageContainer>
  );
}
