'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { LeadDetailsView } from '@/components/modules/leads/LeadDetailsView';
import { fetchLeadById, LeadRecord, LeadActivity } from '@/lib/leadsApi';
import { Button } from '@/components/ui/Button';

interface LeadDetailPageProps {
  params: { id: string };
}

export default function LeadDetailPage({ params }: LeadDetailPageProps) {
  const routeParams = useParams();
  const leadId = (params?.id || (routeParams?.id as string)) || '';

  const [lead, setLead] = useState<LeadRecord | null>(null);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLead = useCallback(async () => {
    if (!leadId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetchLeadById(leadId);
      if (res && res.lead) {
        setLead(res.lead);
        setActivities(res.activities || []);
      } else {
        setError('Lead not found');
      }
    } catch (err: any) {
      console.error('Failed to load lead:', err);
      setError(err?.message || 'The requested lead could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    loadLead();
  }, [loadLead]);

  // Loading State
  if (loading) {
    return (
      <PageContainer maxWidth="7xl">
        <div className="py-24 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading lead details from CRM...</p>
        </div>
      </PageContainer>
    );
  }

  // Error / Not Found State
  if (error || !lead) {
    return (
      <PageContainer maxWidth="7xl">
        <div className="max-w-xl mx-auto py-16 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto text-red-600">
            <AlertCircle className="w-7 h-7 stroke-2" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-navy-900">Lead Not Found</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              The lead identifier <strong className="font-mono text-slate-700">&apos;{params.id}&apos;</strong> could not be retrieved from the database, or it may have been removed.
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
    <PageContainer maxWidth="7xl">
      <LeadDetailsView lead={lead} activities={activities} onRefresh={loadLead} />
    </PageContainer>
  );
}
