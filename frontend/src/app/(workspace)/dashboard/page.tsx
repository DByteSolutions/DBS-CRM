'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useTasks } from '@/context/TaskContext';
import { useCalendar } from '@/context/CalendarContext';
import {
  DashboardPeriod,
  getDashboardDataForRole,
  DashboardTask,
  DashboardScheduleEvent,
} from '@/mocks/dashboard';
import { DashboardHeader } from '@/components/modules/dashboard/DashboardHeader';
import { DashboardKpiCard } from '@/components/modules/dashboard/DashboardKpiCard';
import { DashboardQuickActions } from '@/components/modules/dashboard/DashboardQuickActions';
import { DashboardTaskPanel } from '@/components/modules/dashboard/DashboardTaskPanel';
import { DashboardActivityFeed } from '@/components/modules/dashboard/DashboardActivityFeed';
import { DashboardSchedule } from '@/components/modules/dashboard/DashboardSchedule';
import { DashboardPerformance } from '@/components/modules/dashboard/DashboardPerformance';
import { formatDisplayDate, isTaskOverdue } from '@/lib/taskSelectors';
import { CANONICAL_TODAY_STR } from '@/lib/calendarSelectors';

export default function DashboardPage() {
  const { role, mockUser } = useRolePreview();
  const { tasks: realTasks, kpis: taskKpis } = useTasks();
  const { unifiedItems } = useCalendar();
  const [selectedPeriod, setSelectedPeriod] = useState<DashboardPeriod>('this_month');

  // Compute reactive mock dataset based on selected role & period filter
  const data = useMemo(() => {
    return getDashboardDataForRole(role, selectedPeriod);
  }, [role, selectedPeriod]);

  // Synchronize KPI cards linking to /tasks with real TaskContext metrics
  const synchronizedKpis = useMemo(() => {
    return data.kpis.map((kpi) => {
      if (kpi.href === '/tasks') {
        return {
          ...kpi,
          value: taskKpis.pendingTasks,
        };
      }
      return kpi;
    });
  }, [data.kpis, taskKpis.pendingTasks]);

  // Synchronize Priority Tasks queue with live TaskContext items
  const synchronizedPriorityTasks: DashboardTask[] = useMemo(() => {
    const activeTasks = realTasks.filter(
      (t) => t.status !== 'Completed' && t.status !== 'Cancelled'
    );

    if (activeTasks.length === 0) {
      return data.priorityTasks;
    }

    return activeTasks.slice(0, 5).map((t) => ({
      id: t.id,
      taskCode: t.taskCode,
      title: t.title,
      priority: t.priority,
      status: (t.status === 'In Review' ? 'Under Review' : t.status) as any,
      dueDate: t.dueDate
        ? `${formatDisplayDate(t.dueDate)}${t.dueTime ? `, ${t.dueTime}` : ''}`
        : 'Today',
      isOverdue: isTaskOverdue(t),
      assignedTo: {
        name: t.assignedEmployeeName,
      },
      entity: {
        type: (t.relatedEntity?.type || 'General') as any,
        name: t.relatedEntity?.name || 'Internal Operation',
        href: t.relatedEntity?.href || `/tasks/${t.id}`,
      },
      href: `/tasks/${t.id}`,
    }));
  }, [realTasks, data.priorityTasks]);

  // Synchronize Upcoming Schedule with live CalendarContext events
  const synchronizedUpcomingSchedule: DashboardScheduleEvent[] = useMemo(() => {
    const upcoming = unifiedItems.filter(
      (item) =>
        item.date >= CANONICAL_TODAY_STR &&
        item.status === 'Scheduled' &&
        !item.isPrivate
    );

    if (upcoming.length === 0) {
      return data.upcomingSchedule;
    }

    return upcoming.slice(0, 4).map((item) => {
      let mappedType: DashboardScheduleEvent['type'] = 'Meeting';
      if (item.type === 'Client Call') mappedType = 'Client Call';
      else if (item.type === 'Lead Follow-up' || item.type === 'Deal Follow-up') mappedType = 'Lead Follow-up';
      else if (item.type === 'Project Deadline') mappedType = 'Project Milestone';

      const isToday = item.date === CANONICAL_TODAY_STR;

      return {
        id: item.id,
        title: item.title,
        type: mappedType,
        time: item.startTime
          ? `${item.startTime}${item.endTime ? ` - ${item.endTime}` : ''}`
          : 'All Day',
        date: isToday ? 'Today' : formatDisplayDate(item.date),
        locationOrPlatform: item.locationOrPlatform,
        participants: item.participants,
        entityName: item.relatedRecord?.name,
        href: item.relatedRecord?.href || '/calendar',
      };
    });
  }, [unifiedItems, data.upcomingSchedule]);

  return (
    <PageContainer className="space-y-6">
      {/* Section A: Welcome Header with Dynamic Greeting & Period Filter */}
      <DashboardHeader
        userName={mockUser.name}
        role={role}
        summaryGreeting={data.summaryGreeting}
        selectedPeriod={selectedPeriod}
        onPeriodChange={setSelectedPeriod}
      />

      {/* Section B: KPI Summary Cards (4 Columns on Desktop, 2 on Tablet, 1 on Mobile) */}
      <section aria-label="Key Performance Indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {synchronizedKpis.map((kpi) => (
            <DashboardKpiCard key={kpi.id} kpi={kpi} />
          ))}
        </div>
      </section>

      {/* Section C: Role-Tailored Quick Actions */}
      <section aria-label="Quick Navigation Actions">
        <DashboardQuickActions actions={data.quickActions} />
      </section>

      {/* Section D & G: Main Operational Grid (Priority Tasks & Performance Overview) */}
      <section aria-label="Operational Priorities & Performance">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Priority Tasks (7 Columns on Desktop) */}
          <div className="lg:col-span-7">
            <DashboardTaskPanel tasks={synchronizedPriorityTasks} />
          </div>

          {/* Performance & Velocity Breakdown (5 Columns on Desktop) */}
          <div className="lg:col-span-5">
            <DashboardPerformance performance={data.performance} />
          </div>
        </div>
      </section>

      {/* Section E & F: Operational Context (Upcoming Schedule & Activity Stream) */}
      <section aria-label="Schedule and Recent Activity">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Upcoming Schedule (5 Columns on Desktop) */}
          <div className="lg:col-span-5">
            <DashboardSchedule events={synchronizedUpcomingSchedule} />
          </div>

          {/* Activity Stream (7 Columns on Desktop) */}
          <div className="lg:col-span-7">
            <DashboardActivityFeed activities={data.recentActivities} />
          </div>
        </div>
      </section>
    </PageContainer>
  );
}
