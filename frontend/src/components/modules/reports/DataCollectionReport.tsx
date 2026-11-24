'use client';

import React from 'react';
import { DataCollectionMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface DataCollectionReportProps {
  metrics: DataCollectionMetrics;
}

export const DataCollectionReport: React.FC<DataCollectionReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'prospect-total',
      title: 'Total Prospects',
      value: metrics.totalProspects,
      subtitle: `${metrics.collectedInPeriod} collected in period`,
      sourceContext: 'ProspectContext',
      badge: { text: 'Intake', variant: 'neutral' },
      href: '/data-collection',
    },
    {
      id: 'prospect-verified',
      title: 'Verified Records',
      value: metrics.verifiedProspects,
      subtitle: `${metrics.pendingVerification} under verification review`,
      sourceContext: 'ProspectContext',
      badge: { text: 'Vetted', variant: 'positive' },
      href: '/data-collection',
    },
    {
      id: 'prospect-converted',
      title: 'Converted to Leads',
      value: metrics.convertedProspects,
      subtitle: `${metrics.duplicateReviewCount} duplicates flagged`,
      sourceContext: 'ProspectContext',
      badge: { text: 'Converted', variant: 'info' },
      href: '/data-collection',
    },
    {
      id: 'prospect-rate',
      title: 'Conversion Ratio',
      value: metrics.conversionRatePercentage !== null ? `${metrics.conversionRatePercentage}%` : 'N/A',
      subtitle: 'Converted / Eligible Distinct Prospects',
      sourceContext: 'ProspectContext',
      badge: { text: 'Efficiency', variant: 'positive' },
      href: '/data-collection',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
        <span className="font-semibold text-slate-900">Conversion Rate Calculation:</span> Defined as distinct prospects converted to verified leads divided by eligible prospects (total prospects minus flagged duplicates) multiplied by 100.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <HorizontalBarChart
          title="Verification Status Distribution"
          description="Progress from raw field collection to verified lead"
          data={metrics.prospectsByStatus}
        />
        <HorizontalBarChart
          title="Prospects by Industry"
          description="Market sector concentration"
          data={metrics.prospectsByIndustry}
        />
        <HorizontalBarChart
          title="Intake Source Breakdown"
          description="Methods and channels of data collection"
          data={metrics.prospectsBySource}
        />
      </div>
    </div>
  );
};
