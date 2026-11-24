'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Briefcase, SearchX } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useDeals } from '@/context/DealContext';
import { DealDetailView } from '@/components/modules/deals/DealDetailView';

interface DealDetailPageProps {
  params: { id: string };
}

export default function DealDetailPage({ params }: DealDetailPageProps) {
  const { getDealById } = useDeals();
  const deal = getDealById(params.id);

  if (!deal) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mx-auto">
            <SearchX className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-navy-900">Deal Opportunity Not Found</h2>
            <p className="text-sm text-slate-500">
              No sales deal with reference code or identifier{' '}
              <span className="font-mono font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                &ldquo;{params.id}&rdquo;
              </span>{' '}
              could be located in the current CRM store.
            </p>
          </div>

          <p className="text-xs text-slate-400">
            The deal may have been removed or the link might be outdated.
          </p>

          <div className="pt-2">
            <Link
              href="/deals"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sales Pipeline</span>
            </Link>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <DealDetailView deal={deal} />
    </PageContainer>
  );
}
