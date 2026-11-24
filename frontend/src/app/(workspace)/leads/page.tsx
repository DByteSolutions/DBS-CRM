'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { LeadHeader } from '@/components/modules/leads/LeadHeader';
import { LeadKpiCards } from '@/components/modules/leads/LeadKpiCards';
import { LeadFilters } from '@/components/modules/leads/LeadFilters';
import { LeadTable } from '@/components/modules/leads/LeadTable';
import { DailyUpdatesPanel } from '@/components/modules/leads/DailyUpdatesPanel';
import { LeadFormModal } from '@/components/modules/leads/LeadFormModal';
import { DailyUpdateModal } from '@/components/modules/leads/DailyUpdateModal';
import { LeadAssignmentModal } from '@/components/modules/leads/LeadAssignmentModal';
import { useLeads } from '@/context/LeadContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { Lead } from '@/types/leads';
import { AlertCircle, ShieldAlert } from 'lucide-react';

export default function LeadsPage() {
  const {
    leads,
    kpis,
    dailySummaries,
    filterState,
    setFilterState,
    resetFilters,
    addLead,
    updateLead,
    addDailyUpdate,
    reassignLead,
  } = useLeads();

  const { role, mockUser } = useRolePreview();

  // Active Main View (All Leads List vs Daily Team Updates Panel)
  const [activeView, setActiveView] = useState<'list' | 'daily_updates'>('list');

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [leadToEdit, setLeadToEdit] = useState<Lead | null>(null);
  const [leadForDailyUpdate, setLeadForDailyUpdate] = useState<Lead | null>(null);
  const [leadForReassign, setLeadForReassign] = useState<Lead | null>(null);

  // Role Scoping: Regular Employee sees only their assigned leads by default, or all leads if filtering
  const visibleLeads = useMemo(() => {
    if (role === 'EMPLOYEE') {
      return leads.filter((l) => l.assignedTo.name === mockUser.name || l.assignedTo.email === mockUser.email);
    }
    return leads;
  }, [leads, role, mockUser]);

  // Apply Search and Filters
  const filteredLeads = useMemo(() => {
    return visibleLeads.filter((lead) => {
      // 1. Text Search (Lead Name, Company, Phone, Email, Rep)
      if (filterState.searchQuery.trim()) {
        const q = filterState.searchQuery.toLowerCase();
        const matchesName = lead.contactPerson.name.toLowerCase().includes(q);
        const matchesCompany = lead.companyName.toLowerCase().includes(q);
        const matchesCode = lead.leadCode.toLowerCase().includes(q);
        const matchesPhone = lead.contactPerson.phone?.toLowerCase().includes(q) ?? false;
        const matchesEmail = lead.contactPerson.email?.toLowerCase().includes(q) ?? false;
        const matchesRep = lead.assignedTo.name.toLowerCase().includes(q);
        const matchesService = lead.serviceRequirement.toLowerCase().includes(q);

        if (!matchesName && !matchesCompany && !matchesCode && !matchesPhone && !matchesEmail && !matchesRep && !matchesService) {
          return false;
        }
      }

      // 2. Status Filter
      if (filterState.status !== 'All' && lead.status !== filterState.status) {
        return false;
      }

      // 3. Priority Filter
      if (filterState.priority !== 'All' && lead.priority !== filterState.priority) {
        return false;
      }

      // 4. Assigned Rep Filter
      if (filterState.assignedEmployeeId !== 'All' && lead.assignedTo.id !== filterState.assignedEmployeeId) {
        return false;
      }

      // 5. Source Filter
      if (filterState.source !== 'All' && lead.source !== filterState.source) {
        return false;
      }

      // 6. Follow-up Schedule Filter
      if (filterState.followUpStatus !== 'All') {
        if (lead.nextFollowUpStatus !== filterState.followUpStatus) {
          return false;
        }
      }

      return true;
    });
  }, [visibleLeads, filterState]);

  const isFiltered =
    filterState.searchQuery !== '' ||
    filterState.status !== 'All' ||
    filterState.priority !== 'All' ||
    filterState.assignedEmployeeId !== 'All' ||
    filterState.source !== 'All' ||
    filterState.followUpStatus !== 'All';

  // Calculate pending daily updates count for badge
  const pendingDailyCount = visibleLeads.filter((l) => !l.hasUpdatedToday).length;

  // Handlers for modal actions
  const handleOpenAdd = () => {
    setLeadToEdit(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (lead: Lead) => {
    setLeadToEdit(lead);
    setIsAddModalOpen(true);
  };

  const handleOpenDailyUpdate = (lead: Lead) => {
    setLeadForDailyUpdate(lead);
  };

  const handleOpenReassign = (lead: Lead) => {
    setLeadForReassign(lead);
  };

  // KPI Card Filter Clicking
  const handleKpiFilterSelect = (type: 'status' | 'followup', value: string) => {
    setActiveView('list');
    if (type === 'status') {
      setFilterState((prev) => ({
        ...prev,
        status: value as any,
        followUpStatus: 'All',
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        followUpStatus: value as any,
        status: 'All',
      }));
    }
  };

  // Role limitation notification for non-sales roles (HR, Finance, Project Manager)
  const isNonSalesRole = role === 'HR' || role === 'FINANCE' || role === 'PROJECT_MANAGER';

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Role Preview Simulation Notice for Restricted Roles */}
        {isNonSalesRole && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>
                <strong>Simulated Access Notice:</strong> In production, users with the <strong>{role}</strong> role have read-only access to corporate client profiles. Lead Management is operated by the Sales & Executive teams. You are previewing demonstration records.
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-800">
              Role Preview
            </span>
          </div>
        )}

        {/* Page Header */}
        <LeadHeader
          activeView={activeView}
          onViewChange={setActiveView}
          onOpenAddModal={handleOpenAdd}
          totalLeadsCount={visibleLeads.length}
          pendingDailyCount={pendingDailyCount}
        />

        {/* VIEW 1: All Leads (Table + Search + Filters + KPIs) */}
        {activeView === 'list' && (
          <div className="space-y-5">
            {/* KPI Cards */}
            <LeadKpiCards
              kpis={kpis}
              activeStatusFilter={filterState.status}
              activeFollowUpFilter={filterState.followUpStatus}
              onFilterSelect={handleKpiFilterSelect}
            />

            {/* Search and Filters */}
            <LeadFilters
              filterState={filterState}
              onChange={(updates) => setFilterState((prev) => ({ ...prev, ...updates }))}
              onReset={resetFilters}
              isFiltered={isFiltered}
              totalFilteredCount={filteredLeads.length}
              totalCount={visibleLeads.length}
            />

            {/* Lead Responsive Table */}
            <LeadTable
              leads={filteredLeads}
              onOpenDailyUpdate={handleOpenDailyUpdate}
              onOpenEdit={handleOpenEdit}
              onOpenReassign={handleOpenReassign}
              onResetFilters={resetFilters}
            />
          </div>
        )}

        {/* VIEW 2: Daily Team Updates Operational Panel */}
        {activeView === 'daily_updates' && (
          <DailyUpdatesPanel
            leads={leads}
            dailySummaries={dailySummaries}
            onOpenDailyUpdate={handleOpenDailyUpdate}
          />
        )}
      </div>

      {/* Modals */}
      <LeadFormModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setLeadToEdit(null);
        }}
        leadToEdit={leadToEdit}
        onSave={(data) => {
          if (leadToEdit) {
            updateLead(leadToEdit.id, data);
          } else {
            addLead(data);
          }
        }}
      />

      <DailyUpdateModal
        isOpen={Boolean(leadForDailyUpdate)}
        onClose={() => setLeadForDailyUpdate(null)}
        lead={leadForDailyUpdate}
        onSave={(leadId, data) => addDailyUpdate(leadId, data)}
      />

      <LeadAssignmentModal
        isOpen={Boolean(leadForReassign)}
        onClose={() => setLeadForReassign(null)}
        lead={leadForReassign}
        onReassign={(leadId, newEmpId) => reassignLead(leadId, newEmpId)}
      />
    </PageContainer>
  );
}
