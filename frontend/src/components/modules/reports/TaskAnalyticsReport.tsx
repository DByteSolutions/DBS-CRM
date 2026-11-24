'use client';

import React from 'react';
import { TaskAnalyticsMetrics, ReportKpiCard } from '@/types/reports';
import { ReportsKpiCards } from './ReportsKpiCards';
import { HorizontalBarChart } from './ReportsChartPanel';

interface TaskAnalyticsReportProps {
  metrics: TaskAnalyticsMetrics;
}

export const TaskAnalyticsReport: React.FC<TaskAnalyticsReportProps> = ({ metrics }) => {
  const kpiCards: ReportKpiCard[] = [
    {
      id: 'task-total',
      title: 'Total Assigned Tasks',
      value: metrics.totalTasks,
      subtitle: `${metrics.completedTasks} completed to date`,
      sourceContext: 'TaskContext',
      badge: { text: 'Workload', variant: 'neutral' },
      href: '/tasks',
    },
    {
      id: 'task-rate',
      title: 'Task Completion Rate',
      value: `${metrics.completionRatePercentage}%`,
      subtitle: 'Completed / Eligible Tasks (excludes cancelled)',
      sourceContext: 'TaskContext',
      badge: { text: 'Completion', variant: 'positive' },
      href: '/tasks',
    },
    {
      id: 'task-today',
      title: 'Tasks Due Today',
      value: metrics.tasksDueToday,
      subtitle: `${metrics.inProgressTasks} currently in progress`,
      sourceContext: 'TaskContext',
      badge: { text: 'Immediate', variant: 'info' },
      href: '/tasks',
    },
    {
      id: 'task-overdue',
      title: 'Overdue Tasks',
      value: metrics.overdueTasks,
      subtitle: metrics.overdueTasks > 0 ? 'Pending past deadline' : 'Zero overdue tasks',
      sourceContext: 'TaskContext',
      badge: {
        text: metrics.overdueTasks > 0 ? `${metrics.overdueTasks} Overdue` : 'Clear',
        variant: metrics.overdueTasks > 0 ? 'negative' : 'positive',
      },
      href: '/tasks',
    },
  ];

  return (
    <div className="space-y-6">
      <ReportsKpiCards cards={kpiCards} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <HorizontalBarChart
          title="Task Status Distribution"
          description="Workflow breakdown from To Do through Completed"
          data={metrics.tasksByStatus}
        />
        <HorizontalBarChart
          title="Priority Breakdown"
          description="Urgency distribution across pending assignments"
          data={metrics.tasksByPriority}
        />
        <HorizontalBarChart
          title="Task Categories"
          description="Operational activity classification"
          data={metrics.tasksByCategory}
        />
        <HorizontalBarChart
          title="Follow-ups by Source CRM Module"
          description="Linked activities across Leads, Deals, Projects, and Clients"
          data={metrics.followupsBySourceModule}
        />
      </div>
    </div>
  );
};
