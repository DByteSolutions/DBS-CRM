'use client';

import React from 'react';
import { ClientAnalyticsMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface ClientAnalyticsReportProps {
  metrics: ClientAnalyticsMetrics;
}

export const ClientAnalyticsReport: React.FC<ClientAnalyticsReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'client-total',
      title: 'Total Client Accounts',
      value: metrics.totalClients,
      subtitle: `${metrics.newClientsInPeriod} added in selected period`,
      sourceContext: 'ClientContext',
      badge: { text: 'Directory', variant: 'neutral' },
      href: '/clients',
    },
    {
      id: 'client-active',
      title: 'Active Retained Clients',
      value: metrics.activeClients,
      subtitle: `${metrics.onboardingClients} in onboarding phase`,
      sourceContext: 'ClientContext',
      badge: { text: 'Active', variant: 'positive' },
      href: '/clients',
    },
    {
      id: 'client-hold',
      title: 'Accounts On Hold',
      value: metrics.onHoldClients,
      subtitle: `${metrics.inactiveClients} inactive accounts`,
      sourceContext: 'ClientContext',
      badge: {
        text: metrics.onHoldClients > 0 ? 'Requires Follow-up' : 'Healthy',
        variant: metrics.onHoldClients > 0 ? 'warning' : 'positive',
      },
      href: '/clients',
    },
    {
      id: 'client-attention',
      title: 'Accounts Needing Attention',
      value: metrics.clientsNeedingAttention,
      subtitle: 'Issues or service pauses flagged',
      sourceContext: 'ClientContext',
      badge: {
        text: metrics.clientsNeedingAttention > 0 ? 'Action Needed' : 'None',
        variant: metrics.clientsNeedingAttention > 0 ? 'warning' : 'positive',
      },
      href: '/clients',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <HorizontalBarChart
          title="Client Relationship Status"
          description="Distribution of client account lifecycle phases"
          data={metrics.clientsByStatus}
        />
        <HorizontalBarChart
          title="Service Category Concentration"
          description="Client engagements by solution offering"
          data={metrics.clientsByServiceCategory}
        />
        <HorizontalBarChart
          title="Accounts by Account Manager"
          description="Relationship portfolio distribution"
          data={metrics.clientsByAccountManager}
        />
      </div>
    </div>
  );
};
