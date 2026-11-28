'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { OpportunitiesListView } from '@/components/modules/deals/OpportunitiesListView';
import { PipelineKanbanView } from '@/components/modules/deals/PipelineKanbanView';
import { PipelineForecastView } from '@/components/modules/deals/PipelineForecastView';
import { PipelineReportsView } from '@/components/modules/deals/PipelineReportsView';
import { PipelineSettingsView } from '@/components/modules/deals/PipelineSettingsView';

function DealsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  if (tabParam === 'board') return <PipelineKanbanView />;
  if (tabParam === 'forecast') return <PipelineForecastView />;
  if (tabParam === 'reports') return <PipelineReportsView />;
  if (tabParam === 'settings') return <PipelineSettingsView />;

  return <OpportunitiesListView />;
}

export default function DealsPage() {
  return (
    <PageContainer>
      <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading Sales Pipeline...</div>}>
        <DealsContent />
      </Suspense>
    </PageContainer>
  );
}

