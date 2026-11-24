'use client';

import React, { useMemo } from 'react';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useLeads } from '@/context/LeadContext';
import { useProspects } from '@/context/ProspectContext';
import { useDeals } from '@/context/DealContext';
import { useClients } from '@/context/ClientContext';
import { useProjects } from '@/context/ProjectContext';
import { useTasks } from '@/context/TaskContext';
import { useTeam } from '@/context/TeamContext';
import {
  deriveAdminKpis,
  deriveAdminAttentionItems,
  deriveAdminRecentActivity,
  deriveAdminEmployeeWorkload,
} from '@/lib/adminSelectors';
import { AdminDashboardHeader } from '@/components/modules/admin/AdminDashboardHeader';
import { AdminKpiCards } from '@/components/modules/admin/AdminKpiCards';
import { AdminAttentionCenter } from '@/components/modules/admin/AdminAttentionCenter';
import { AdminBusinessOverview } from '@/components/modules/admin/AdminBusinessOverview';
import { AdminEmployeeOverview } from '@/components/modules/admin/AdminEmployeeOverview';
import { AdminProjectOverview } from '@/components/modules/admin/AdminProjectOverview';
import { AdminTaskOverview } from '@/components/modules/admin/AdminTaskOverview';
import { AdminRecentActivity } from '@/components/modules/admin/AdminRecentActivity';
import { AdminQuickNavigation } from '@/components/modules/admin/AdminQuickNavigation';
import { AdminRolesSummary } from '@/components/modules/admin/AdminRolesSummary';
import { AdminAccessRestricted } from '@/components/modules/admin/AdminAccessRestricted';

export default function AdminDashboardPage() {
  const { role } = useRolePreview();

  // CRM context hooks
  const { leads } = useLeads();
  const { prospects } = useProspects();
  const { deals } = useDeals();
  const { clients } = useClients();
  const { projects } = useProjects();
  const { tasks } = useTasks();
  const { employees, teams } = useTeam();

  // Role Gate: Non-Super-Admins receive clean access-restricted view
  if (role !== 'SUPER_ADMIN') {
    return <AdminAccessRestricted currentRole={role} />;
  }

  // Derive all data from existing contexts
  const kpis = useMemo(() => {
    return deriveAdminKpis(employees, leads, prospects, deals, clients, projects, tasks);
  }, [employees, leads, prospects, deals, clients, projects, tasks]);

  const attentionItems = useMemo(() => {
    return deriveAdminAttentionItems(tasks, projects, prospects, leads, deals, clients);
  }, [tasks, projects, prospects, leads, deals, clients]);

  const recentActivity = useMemo(() => {
    return deriveAdminRecentActivity(leads, deals, projects, clients, tasks);
  }, [leads, deals, projects, clients, tasks]);

  const workloadRows = useMemo(() => {
    return deriveAdminEmployeeWorkload(employees, leads, deals, tasks);
  }, [employees, leads, deals, tasks]);

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-slate-50">
      {/* Header */}
      <AdminDashboardHeader />

      {/* Main Container */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
        <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8">
          {/* 1. Executive KPI Cards */}
          <AdminKpiCards kpis={kpis} />

          {/* 2. Operational Attention Center (CRITICAL) */}
          <AdminAttentionCenter items={attentionItems} />

          {/* 3. Business Performance Overview */}
          <AdminBusinessOverview kpis={kpis} />

          {/* 4. Project Delivery & Urgent Tasks Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AdminProjectOverview projects={projects} />
            <AdminTaskOverview tasks={tasks} />
          </div>

          {/* 5. Employees & Team Overview */}
          <AdminEmployeeOverview
            workloadRows={workloadRows}
            teams={teams}
            totalEmployees={kpis.totalEmployees}
            activeEmployees={kpis.activeEmployees}
          />

          {/* 6. Administrative Management Centers (Quick Navigation) */}
          <AdminQuickNavigation />

          {/* 7. Recent Operational Activity */}
          <AdminRecentActivity activities={recentActivity} />

          {/* 8. Roles & Permissions Governance Summary */}
          <AdminRolesSummary />
        </div>
      </main>
    </div>
  );
}
