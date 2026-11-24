'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ProspectHeader } from '@/components/modules/data-collection/ProspectHeader';
import { ProspectKpiCards } from '@/components/modules/data-collection/ProspectKpiCards';
import { ProspectFilters } from '@/components/modules/data-collection/ProspectFilters';
import { ProspectTable } from '@/components/modules/data-collection/ProspectTable';
import { CollectionActivityPanel } from '@/components/modules/data-collection/CollectionActivityPanel';
import { ProspectFormModal } from '@/components/modules/data-collection/ProspectFormModal';
import { ProspectVerificationModal } from '@/components/modules/data-collection/ProspectVerificationModal';
import { ProspectConversionModal } from '@/components/modules/data-collection/ProspectConversionModal';
import { ProspectImportModal } from '@/components/modules/data-collection/ProspectImportModal';
import { useProspects } from '@/context/ProspectContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { Prospect, ProspectStatus } from '@/types/prospects';
import { ShieldAlert } from 'lucide-react';

export default function DataCollectionPage() {
  const {
    prospects,
    kpis,
    employeeSummaries,
    filterState,
    setFilterState,
    resetFilters,
    addProspect,
    updateProspect,
    verifyProspect,
  } = useProspects();

  const { role, mockUser } = useRolePreview();

  // Active Main View (All Prospects vs Collection Activity Tracker)
  const [activeView, setActiveView] = useState<'list' | 'activity_tracking'>('list');

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [prospectToEdit, setProspectToEdit] = useState<Prospect | null>(null);
  const [prospectToVerify, setProspectToVerify] = useState<Prospect | null>(null);
  const [prospectToConvert, setProspectToConvert] = useState<Prospect | null>(null);

  // Role Scoping: Regular Employee sees their assigned/collected records by default, or all records
  const visibleProspects = useMemo(() => {
    if (role === 'EMPLOYEE') {
      return prospects.filter(
        (p) => p.assignedTo.name === mockUser.name || p.collectedBy.name === mockUser.name
      );
    }
    return prospects;
  }, [prospects, role, mockUser]);

  // Apply Search & Filters
  const filteredProspects = useMemo(() => {
    return visibleProspects.filter((p) => {
      // 1. Text Search across company, contact, phone, email, website, industry, rep
      if (filterState.searchQuery.trim()) {
        const q = filterState.searchQuery.toLowerCase();
        const matchesCompany = p.companyName.toLowerCase().includes(q);
        const matchesCode = p.prospectCode.toLowerCase().includes(q);
        const matchesContact = p.contactPerson.name?.toLowerCase().includes(q) ?? false;
        const matchesPhone = p.contactPerson.phone?.toLowerCase().includes(q) ?? false;
        const matchesEmail = p.contactPerson.email?.toLowerCase().includes(q) ?? false;
        const matchesWebsite = p.website?.toLowerCase().includes(q) ?? false;
        const matchesIndustry = p.industry.toLowerCase().includes(q);
        const matchesRep = p.assignedTo.name.toLowerCase().includes(q);

        if (!matchesCompany && !matchesCode && !matchesContact && !matchesPhone && !matchesEmail && !matchesWebsite && !matchesIndustry && !matchesRep) {
          return false;
        }
      }

      // 2. Verification Status Filter
      if (filterState.verificationStatus !== 'All' && p.verificationStatus !== filterState.verificationStatus) {
        return false;
      }

      // 3. Industry Filter
      if (filterState.industry !== 'All' && p.industry !== filterState.industry) {
        return false;
      }

      // 4. Source Filter
      if (filterState.source !== 'All' && p.source !== filterState.source) {
        return false;
      }

      // 5. Assigned Employee Filter
      if (filterState.assignedEmployeeId !== 'All' && p.assignedTo.id !== filterState.assignedEmployeeId) {
        return false;
      }

      // 6. Added Today Only Filter
      if (filterState.isAddedTodayOnly && !p.isAddedToday) {
        return false;
      }

      // 7. Conversion Filter
      if (filterState.conversionFilter === 'Converted' && p.verificationStatus !== 'Converted to Lead') {
        return false;
      }
      if (filterState.conversionFilter === 'Unconverted' && p.verificationStatus === 'Converted to Lead') {
        return false;
      }

      return true;
    });
  }, [visibleProspects, filterState]);

  const isFiltered =
    filterState.searchQuery !== '' ||
    filterState.verificationStatus !== 'All' ||
    filterState.industry !== 'All' ||
    filterState.source !== 'All' ||
    filterState.assignedEmployeeId !== 'All' ||
    filterState.isAddedTodayOnly ||
    filterState.conversionFilter !== 'All';

  // KPI Click Filter Handler
  const handleKpiFilterSelect = (type: 'status' | 'today', value: string) => {
    setActiveView('list');
    if (type === 'status') {
      setFilterState((prev) => ({
        ...prev,
        verificationStatus: value as ProspectStatus | 'All',
        isAddedTodayOnly: false,
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        isAddedTodayOnly: value === 'true',
        verificationStatus: 'All',
      }));
    }
  };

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
                <strong>Simulated Access Notice:</strong> In production, Data Collection is operated by Sales & Research staff. As <strong>{role}</strong>, you are previewing demonstration records in simulated view mode.
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-800">
              Role Preview
            </span>
          </div>
        )}

        {/* Page Header */}
        <ProspectHeader
          activeView={activeView}
          onViewChange={setActiveView}
          onOpenAddModal={() => {
            setProspectToEdit(null);
            setIsAddModalOpen(true);
          }}
          onOpenImportModal={() => setIsImportModalOpen(true)}
          totalProspectsCount={visibleProspects.length}
          pendingReviewCount={kpis.pendingReview}
        />

        {/* VIEW 1: All Prospects List */}
        {activeView === 'list' && (
          <div className="space-y-5">
            {/* KPI Cards */}
            <ProspectKpiCards
              kpis={kpis}
              activeStatusFilter={filterState.verificationStatus}
              isAddedTodayOnly={filterState.isAddedTodayOnly}
              onFilterSelect={handleKpiFilterSelect}
            />

            {/* Search and Filters */}
            <ProspectFilters
              filterState={filterState}
              onChange={(updates) => setFilterState((prev) => ({ ...prev, ...updates }))}
              onReset={resetFilters}
              isFiltered={isFiltered}
              totalFilteredCount={filteredProspects.length}
              totalCount={visibleProspects.length}
            />

            {/* Prospects Responsive Table */}
            <ProspectTable
              prospects={filteredProspects}
              onOpenVerify={(p) => setProspectToVerify(p)}
              onOpenConvert={(p) => setProspectToConvert(p)}
              onOpenEdit={(p) => {
                setProspectToEdit(p);
                setIsAddModalOpen(true);
              }}
              onResetFilters={resetFilters}
            />
          </div>
        )}

        {/* VIEW 2: Collection Activity Tracker */}
        {activeView === 'activity_tracking' && (
          <CollectionActivityPanel
            prospects={prospects}
            employeeSummaries={employeeSummaries}
            onOpenVerify={(p) => setProspectToVerify(p)}
          />
        )}
      </div>

      {/* Modals */}
      <ProspectFormModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setProspectToEdit(null);
        }}
        prospectToEdit={prospectToEdit}
        onSave={(data) => {
          if (prospectToEdit) {
            updateProspect(prospectToEdit.id, data);
          } else {
            addProspect(data);
          }
        }}
      />

      <ProspectVerificationModal
        isOpen={Boolean(prospectToVerify)}
        onClose={() => setProspectToVerify(null)}
        prospect={prospectToVerify}
        onVerify={(id, decision, notes) => verifyProspect(id, decision, notes)}
      />

      <ProspectConversionModal
        isOpen={Boolean(prospectToConvert)}
        onClose={() => setProspectToConvert(null)}
        prospect={prospectToConvert}
      />

      <ProspectImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </PageContainer>
  );
}
