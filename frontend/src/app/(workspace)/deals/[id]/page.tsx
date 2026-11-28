'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { OpportunityDetailsView } from '@/components/modules/deals/OpportunityDetailsView';

interface DealDetailPageProps {
  params: { id: string };
}

export default function DealDetailPage({ params }: DealDetailPageProps) {
  return (
    <PageContainer>
      <OpportunityDetailsView dealId={params.id} />
    </PageContainer>
  );
}
