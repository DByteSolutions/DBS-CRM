'use client';

import React from 'react';
import { LeadAnalyticsMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface LeadAnalyticsReportProps {
  metrics: LeadAnalyticsMetrics;
}

export const LeadAnalyticsReport: React.FC<LeadAnalyticsReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'lead-total',
      title: 'Total Inquiries',
      value: metrics.totalLeads,
      subtitle: `${metrics.leadsCreatedInPeriod} created in period`,
      sourceContext: 'LeadContext',
      badge: { text: 'Total', variant: 'neutral' },
      href: '/leads',
    },
    {
      id: 'lead-interested',
      title: 'Interested Prospects',
      value: metrics.interestedLeads,
      subtitle: 'Qualified for active engagement',
      sourceContext: 'LeadContext',
      badge: { text: 'High Intent', variant: 'positive' },
      href: '/leads',
    },
    {
      id: 'lead-followup',
      title: 'Follow-ups Due',
      value: metrics.followupsDue,
      subtitle: metrics.overdueFollowups > 0 ? `${metrics.overdueFollowups} Overdue` : 'No overdue items',
      sourceContext: 'LeadContext',
      badge: {
        text: metrics.overdueFollowups > 0 ? `${metrics.overdueFollowups} Overdue` : 'Current',
        variant: metrics.overdueFollowups > 0 ? 'warning' : 'positive',
      },
      href: '/leads',
    },
    {
      id: 'lead-won',
      title: 'Converted Won Leads',
      value: metrics.wonLeads,
      subtitle: `${metrics.lostLeads} marked Lost`,
      sourceContext: 'LeadContext',
      badge: { text: 'Closed', variant: 'positive' },
      href: '/leads',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <HorizontalBarChart
          title="Lead Status Breakdown"
          description="Current progression of all recorded inquiries"
          data={metrics.leadsByStatus}
        />
        <HorizontalBarChart
          title="Lead Acquisition Source"
          description="Inbound and outbound marketing channel performance"
          data={metrics.leadsBySource}
        />
        <HorizontalBarChart
          title="Inquiries by Priority"
          description="Commercial urgency distribution"
          data={metrics.leadsByPriority}
        />
        <HorizontalBarChart
          title="Lead Assignments by Team Member"
          description="Inquiry allocation across active sales executives"
          data={metrics.leadsByEmployee}
        />
      </div>
    </div>
  );
};
