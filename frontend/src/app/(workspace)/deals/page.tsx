'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useDeals } from '@/context/DealContext';
import { Deal, DealStage, ACTIVE_DEAL_STAGES } from '@/types/deals';
import { DealHeader } from '@/components/modules/deals/DealHeader';
import { DealKpiCards } from '@/components/modules/deals/DealKpiCards';
import { DealFilters } from '@/components/modules/deals/DealFilters';
import { DealKanbanBoard } from '@/components/modules/deals/DealKanbanBoard';
import { DealListView } from '@/components/modules/deals/DealListView';
import { DealFormModal } from '@/components/modules/deals/DealFormModal';
import { DealUpdateModal } from '@/components/modules/deals/DealUpdateModal';
import { DealStageModal } from '@/components/modules/deals/DealStageModal';
import { DealClientConversionModal } from '@/components/modules/deals/DealClientConversionModal';

export default function DealsPage() {
  const { deals, kpis, filterState, setFilterState, resetFilters, changeDealStage } = useDeals();

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');

  // Modal Triggers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [dealForUpdate, setDealForUpdate] = useState<Deal | null>(null);
  const [dealForStage, setDealForStage] = useState<Deal | null>(null);
  const [dealForWon, setDealForWon] = useState<Deal | null>(null);
  const [dealForLost, setDealForLost] = useState<Deal | null>(null);

  // Filter Change Handler
  const handleFilterChange = <K extends keyof typeof filterState>(
    key: K,
    value: (typeof filterState)[K]
  ) => {
    setFilterState((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Quick Action Buttons in Header
  const handleQuickFilter = (type: 'active' | 'followups' | 'all') => {
    if (type === 'active') {
      setViewMode('kanban');
      setFilterState((prev) => ({ ...prev, stage: 'Active' }));
    } else if (type === 'followups') {
      setViewMode('list');
      setFilterState((prev) => ({ ...prev, stage: 'All', followUpStatus: 'Overdue' }));
    } else {
      setViewMode('kanban');
      resetFilters();
    }
  };

  // KPI Card Selection Handler
  const handleKpiFilterSelect = (type: 'stage' | 'followup', value: string) => {
    if (type === 'stage') {
      setFilterState((prev) => ({
        ...prev,
        stage: value as DealStage | 'All' | 'Active',
      }));
    } else {
      setViewMode('list');
      setFilterState((prev) => ({
        ...prev,
        followUpStatus: value as any,
      }));
    }
  };

  // Deals Filtering Engine
  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      // 1. Search Query Filter
      if (filterState.searchQuery.trim()) {
        const query = filterState.searchQuery.toLowerCase().trim();
        const matchesTitle = deal.title.toLowerCase().includes(query);
        const matchesCode = deal.dealCode.toLowerCase().includes(query);
        const matchesCompany = deal.companyName.toLowerCase().includes(query);
        const matchesOwner = deal.salesOwner.name.toLowerCase().includes(query);
        const matchesLead = deal.leadCode?.toLowerCase().includes(query);
        const matchesCategory = deal.serviceCategory.toLowerCase().includes(query);

        if (
          !matchesTitle &&
          !matchesCode &&
          !matchesCompany &&
          !matchesOwner &&
          !matchesLead &&
          !matchesCategory
        ) {
          return false;
        }
      }

      // 2. Stage Filter
      if (filterState.stage !== 'All') {
        if (filterState.stage === 'Active') {
          if (!ACTIVE_DEAL_STAGES.includes(deal.stage)) return false;
        } else if (deal.stage !== filterState.stage) {
          return false;
        }
      }

      // 3. Sales Owner Filter
      if (
        filterState.salesOwnerId !== 'All' &&
        deal.salesOwner.id !== filterState.salesOwnerId
      ) {
        return false;
      }

      // 4. Priority Filter
      if (filterState.priority !== 'All' && deal.priority !== filterState.priority) {
        return false;
      }

      // 5. Service Category Filter
      if (
        filterState.serviceCategory !== 'All' &&
        deal.serviceCategory !== filterState.serviceCategory
      ) {
        return false;
      }

      // 6. Follow-up Status Filter
      if (filterState.followUpStatus !== 'All') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (filterState.followUpStatus === 'Overdue') {
          if (!deal.nextFollowUpDate || deal.stage === 'Won' || deal.stage === 'Lost') return false;
          const fDate = new Date(deal.nextFollowUpDate);
          if (isNaN(fDate.getTime()) || fDate >= today) return false;
        } else if (filterState.followUpStatus === 'Upcoming') {
          if (!deal.nextFollowUpDate) return false;
          const fDate = new Date(deal.nextFollowUpDate);
          if (isNaN(fDate.getTime()) || fDate < today) return false;
        } else if (filterState.followUpStatus === 'None') {
          if (deal.nextFollowUpDate) return false;
        }
      }

      return true;
    });
  }, [deals, filterState]);

  const hasActiveFilters =
    filterState.stage !== 'All' ||
    filterState.salesOwnerId !== 'All' ||
    filterState.priority !== 'All' ||
    filterState.serviceCategory !== 'All' ||
    filterState.followUpStatus !== 'All' ||
    filterState.searchQuery.trim().length > 0;

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header with View Switcher */}
        <DealHeader
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onQuickFilter={handleQuickFilter}
          totalActiveValueRupees={kpis.totalActivePipelineValueRupees}
          activeDealsCount={kpis.activeDeals}
          overdueFollowUpsCount={kpis.overdueFollowUps}
        />

        {/* 6 Data-Driven KPI Cards */}
        <DealKpiCards
          kpis={kpis}
          activeStageFilter={filterState.stage}
          onFilterSelect={handleKpiFilterSelect}
        />

        {/* Search & Filters */}
        <DealFilters
          filterState={filterState}
          onFilterChange={handleFilterChange}
          onResetFilters={resetFilters}
          totalFilteredCount={filteredDeals.length}
          totalAllCount={deals.length}
        />

        {/* View Content: Kanban vs List */}
        {viewMode === 'kanban' ? (
          <DealKanbanBoard
            deals={filteredDeals}
            onChangeStage={(deal, newSt) => changeDealStage(deal.id, newSt)}
            onOpenStageModal={(deal) => setDealForStage(deal)}
            onOpenUpdateModal={(deal) => setDealForUpdate(deal)}
            onOpenWonModal={(deal) => setDealForWon(deal)}
            onOpenLostModal={(deal) => setDealForLost(deal)}
            onOpenCreateModal={() => setIsCreateModalOpen(true)}
          />
        ) : (
          <DealListView
            deals={filteredDeals}
            onOpenStageModal={(deal) => setDealForStage(deal)}
            onOpenUpdateModal={(deal) => setDealForUpdate(deal)}
            onOpenWonModal={(deal) => setDealForWon(deal)}
            onOpenLostModal={(deal) => setDealForLost(deal)}
            onOpenCreateModal={() => setIsCreateModalOpen(true)}
            onResetFilters={resetFilters}
            hasActiveFilters={hasActiveFilters}
          />
        )}
      </div>

      {/* Create Deal Modal */}
      <DealFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {/* Deal Update Modal */}
      <DealUpdateModal
        isOpen={!!dealForUpdate}
        onClose={() => setDealForUpdate(null)}
        deal={dealForUpdate}
        onOpenWonModal={(d) => setDealForWon(d)}
      />

      {/* Stage Change Modal */}
      <DealStageModal
        isOpen={!!dealForStage || !!dealForLost}
        onClose={() => {
          setDealForStage(null);
          setDealForLost(null);
        }}
        deal={dealForStage || dealForLost}
        onOpenWonModal={(d) => setDealForWon(d)}
      />

      {/* Won Deal -> Client Conversion Modal */}
      <DealClientConversionModal
        isOpen={!!dealForWon}
        onClose={() => setDealForWon(null)}
        deal={dealForWon}
      />
    </PageContainer>
  );
}
