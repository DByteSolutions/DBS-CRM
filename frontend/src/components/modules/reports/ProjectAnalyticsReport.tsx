'use client';

import React from 'react';
import { ProjectAnalyticsMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface ProjectAnalyticsReportProps {
  metrics: ProjectAnalyticsMetrics;
}

export const ProjectAnalyticsReport: React.FC<ProjectAnalyticsReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'prj-total',
      title: 'Total Projects',
      value: metrics.totalProjects,
      subtitle: `${metrics.activeProjects} actively underway`,
      sourceContext: 'ProjectContext',
      badge: { text: 'Portfolio', variant: 'neutral' },
      href: '/projects',
    },
    {
      id: 'prj-completed',
      title: 'Completed Deliveries',
      value: metrics.completedProjects,
      subtitle: `${metrics.inReviewProjects} currently in final review`,
      sourceContext: 'ProjectContext',
      badge: { text: 'Delivered', variant: 'positive' },
      href: '/projects',
    },
    {
      id: 'prj-overdue',
      title: 'Overdue Projects',
      value: metrics.overdueProjects,
      subtitle: metrics.cancelledProjects > 0 ? `(${metrics.cancelledProjects} Cancelled excluded)` : 'Target end date elapsed',
      sourceContext: 'ProjectContext',
      badge: {
        text: metrics.overdueProjects > 0 ? 'Delivery Alert' : 'On Schedule',
        variant: metrics.overdueProjects > 0 ? 'negative' : 'positive',
      },
      href: '/projects',
    },
    {
      id: 'prj-milestones',
      title: 'Milestone Progress',
      value: `${metrics.milestoneCompletionSummary.completionPercentage}%`,
      subtitle: `${metrics.milestoneCompletionSummary.completedMilestones} of ${metrics.milestoneCompletionSummary.totalMilestones} milestones reached`,
      sourceContext: 'ProjectContext',
      badge: { text: 'Milestones', variant: 'info' },
      href: '/projects',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      {/* Rules Notice */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
        <span className="font-semibold text-slate-900">Project Classification Guarantee:</span> Cancelled projects ({metrics.cancelledProjects}) are strictly excluded from active delivery counts and overdue calculations. Milestone completion calculates actual delivered milestones across all active projects.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <HorizontalBarChart
          title="Project Execution Status"
          description="Operational phases across all client initiatives"
          data={metrics.projectsByStatus}
        />
        <HorizontalBarChart
          title="Delivery Health Monitoring"
          description="System health ratings based on deadlines and blockers"
          data={metrics.projectsByHealth}
        />
        <HorizontalBarChart
          title="Service Categories"
          description="Distribution of project technical disciplines"
          data={metrics.projectsByCategory}
        />
      </div>
    </div>
  );
};
