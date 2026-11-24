'use client';

import React, { useState, useMemo } from 'react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useLeads } from '@/context/LeadContext';
import { useProspects } from '@/context/ProspectContext';
import { useDeals } from '@/context/DealContext';
import { useClients } from '@/context/ClientContext';
import { useProjects } from '@/context/ProjectContext';
import { useTasks } from '@/context/TaskContext';
import { useTeam } from '@/context/TeamContext';
import { ReportCategory, ReportPeriod } from '@/types/reports';
import { calculatePeriodRange } from '@/lib/reportDateUtils';
import { getCanonicalActorForRole } from '@/lib/chatSelectors';
import {
  deriveOverviewMetrics,
  deriveLeadMetrics,
  deriveProspectMetrics,
  deriveSalesMetrics,
  deriveClientMetrics,
  deriveProjectMetrics,
  deriveTaskMetrics,
  deriveTeamActivityMetrics,
} from '@/lib/reportSelectors';
import { exportReportToCsv } from '@/lib/reportExport';
import { ReportsHeader } from '@/components/modules/reports/ReportsHeader';
import { ReportsCategoryTabs } from '@/components/modules/reports/ReportsCategoryTabs';
import { BusinessOverviewReport } from '@/components/modules/reports/BusinessOverviewReport';
import { LeadAnalyticsReport } from '@/components/modules/reports/LeadAnalyticsReport';
import { DataCollectionReport } from '@/components/modules/reports/DataCollectionReport';
import { SalesAnalyticsReport } from '@/components/modules/reports/SalesAnalyticsReport';
import { ClientAnalyticsReport } from '@/components/modules/reports/ClientAnalyticsReport';
import { ProjectAnalyticsReport } from '@/components/modules/reports/ProjectAnalyticsReport';
import { TaskAnalyticsReport } from '@/components/modules/reports/TaskAnalyticsReport';
import { TeamActivityReport } from '@/components/modules/reports/TeamActivityReport';

export default function ReportsPage() {
  const { role } = useRolePreview();
  const currentActor = useMemo(() => getCanonicalActorForRole(role), [role]);

  // CRM context hooks
  const { leads } = useLeads();
  const { prospects } = useProspects();
  const { deals } = useDeals();
  const { clients } = useClients();
  const { projects } = useProjects();
  const { tasks } = useTasks();
  const { employees, teams } = useTeam();

  // Filter state
  const [activeCategory, setActiveCategory] = useState<ReportCategory>('overview');
  const [selectedPeriod, setSelectedPeriod] = useState<ReportPeriod>('this_month');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  // Calculate current date range in Asia/Kolkata
  const dateRange = useMemo(() => {
    return calculatePeriodRange(selectedPeriod, customStartDate, customEndDate);
  }, [selectedPeriod, customStartDate, customEndDate]);

  // Reset filters
  const handleResetFilters = () => {
    setSelectedPeriod('this_month');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  // Derive metrics per category
  const overviewMetrics = useMemo(() => {
    return deriveOverviewMetrics(
      leads,
      deals,
      projects,
      tasks,
      clients,
      dateRange,
      role,
      currentActor.id
    );
  }, [leads, deals, projects, tasks, clients, dateRange, role, currentActor.id]);

  const leadMetrics = useMemo(() => {
    return deriveLeadMetrics(leads, dateRange, role, currentActor.id);
  }, [leads, dateRange, role, currentActor.id]);

  const prospectMetrics = useMemo(() => {
    return deriveProspectMetrics(prospects, dateRange, role, currentActor.id);
  }, [prospects, dateRange, role, currentActor.id]);

  const salesMetrics = useMemo(() => {
    return deriveSalesMetrics(deals, dateRange, role, currentActor.id);
  }, [deals, dateRange, role, currentActor.id]);

  const clientMetrics = useMemo(() => {
    return deriveClientMetrics(clients, dateRange, role, currentActor.id);
  }, [clients, dateRange, role, currentActor.id]);

  const projectMetrics = useMemo(() => {
    return deriveProjectMetrics(projects, dateRange, role, currentActor.id);
  }, [projects, dateRange, role, currentActor.id]);

  const taskMetrics = useMemo(() => {
    return deriveTaskMetrics(tasks, dateRange, role, currentActor.id);
  }, [tasks, dateRange, role, currentActor.id]);

  const teamMetrics = useMemo(() => {
    return deriveTeamActivityMetrics(
      employees,
      teams,
      leads,
      prospects,
      deals,
      clients,
      tasks,
      role,
      currentActor.id
    );
  }, [employees, teams, leads, prospects, deals, clients, tasks, role, currentActor.id]);

  // Handle Export CSV
  const handleExport = () => {
    let exportData: Record<string, unknown> = {};

    switch (activeCategory) {
      case 'overview':
        exportData = overviewMetrics as unknown as Record<string, unknown>;
        break;
      case 'leads':
        exportData = { leads };
        break;
      case 'data_collection':
        exportData = { prospects };
        break;
      case 'sales':
        exportData = { deals };
        break;
      case 'clients':
        exportData = { clients };
        break;
      case 'projects':
        exportData = { projects };
        break;
      case 'tasks':
        exportData = { tasks };
        break;
      case 'team':
        exportData = { rows: teamMetrics.employeeActivityRows };
        break;
    }

    exportReportToCsv(activeCategory, dateRange, exportData);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-slate-50">
      {/* Header with period controls and CSV export */}
      <ReportsHeader
        selectedPeriod={selectedPeriod}
        onPeriodChange={setSelectedPeriod}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
        onCustomDateChange={(start, end) => {
          setCustomStartDate(start);
          setCustomEndDate(end);
        }}
        dateRange={dateRange}
        onExport={handleExport}
        onReset={handleResetFilters}
      />

      {/* Category Tabs */}
      <ReportsCategoryTabs
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl">
          {activeCategory === 'overview' && (
            <BusinessOverviewReport metrics={overviewMetrics} />
          )}
          {activeCategory === 'leads' && (
            <LeadAnalyticsReport metrics={leadMetrics} />
          )}
          {activeCategory === 'data_collection' && (
            <DataCollectionReport metrics={prospectMetrics} />
          )}
          {activeCategory === 'sales' && (
            <SalesAnalyticsReport metrics={salesMetrics} />
          )}
          {activeCategory === 'clients' && (
            <ClientAnalyticsReport metrics={clientMetrics} />
          )}
          {activeCategory === 'projects' && (
            <ProjectAnalyticsReport metrics={projectMetrics} />
          )}
          {activeCategory === 'tasks' && (
            <TaskAnalyticsReport metrics={taskMetrics} />
          )}
          {activeCategory === 'team' && (
            <TeamActivityReport metrics={teamMetrics} />
          )}
        </div>
      </main>
    </div>
  );
}
