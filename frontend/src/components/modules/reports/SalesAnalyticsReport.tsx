'use client';

import React from 'react';
import { SalesPipelineMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { StageFunnelChart, HorizontalBarChart } from './ReportsChartPanel';
import { formatINR } from '@/lib/currency';

interface SalesAnalyticsReportProps {
  metrics: SalesPipelineMetrics;
}

export const SalesAnalyticsReport: React.FC<SalesAnalyticsReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'sales-pipeline-val',
      title: 'Active Pipeline Value',
      value: formatINR(metrics.activePipelineValueINR),
      subtitle: `${metrics.activeDeals} Active Negotiations`,
      sourceContext: 'DealContext',
      badge: { text: 'Open Pipeline', variant: 'info' },
      href: '/deals',
    },
    {
      id: 'sales-weighted-val',
      title: 'Weighted Pipeline (Est.)',
      value: formatINR(metrics.weightedPipelineEstimateINR),
      subtitle: 'Calculated using stage probabilities',
      sourceContext: 'DealContext',
      badge: { text: 'Estimate', variant: 'neutral' },
      href: '/deals',
    },
    {
      id: 'sales-won-val',
      title: 'Won Deal Value',
      value: formatINR(metrics.wonDealValueINR),
      subtitle: `${metrics.wonDeals} Closed-Won Deals`,
      sourceContext: 'DealContext',
      badge: { text: 'Closed Won', variant: 'positive' },
      href: '/deals',
    },
    {
      id: 'sales-win-rate',
      title: 'Sales Win Rate',
      value: metrics.winRatePercentage !== null ? `${metrics.winRatePercentage}%` : 'N/A',
      subtitle: `Won / (Won + Lost) closed population`,
      sourceContext: 'DealContext',
      badge: { text: 'Win Ratio', variant: 'positive' },
      href: '/deals',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      {/* Stage Funnel Chart & Outcome Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <StageFunnelChart
            title="Sales Pipeline Stages & Value Breakdown"
            description="Active opportunity value and probability-weighted estimates in Indian Rupees (₹)"
            stages={metrics.dealsByStage}
          />
        </div>

        <div className="space-y-6">
          <HorizontalBarChart
            title="Won vs Lost Closed Deals"
            description="Outcome ratio of finalized deals"
            data={metrics.wonVsLostComparison}
          />

          <HorizontalBarChart
            title="Deal Ownership Distribution"
            description="Opportunity allocations by sales executive"
            data={metrics.dealsByOwner}
          />
        </div>
      </div>
    </div>
  );
};
