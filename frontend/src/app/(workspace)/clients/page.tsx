'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useClients } from '@/context/ClientContext';
import { Client, ClientStatus } from '@/types/clients';
import { ClientHeader } from '@/components/modules/clients/ClientHeader';
import { ClientKpiCards } from '@/components/modules/clients/ClientKpiCards';
import { ClientFilters } from '@/components/modules/clients/ClientFilters';
import { ClientTable } from '@/components/modules/clients/ClientTable';
import { ClientFormModal } from '@/components/modules/clients/ClientFormModal';
import { ClientNotesModal } from '@/components/modules/clients/ClientNotesModal';
import { ClientStatusModal } from '@/components/modules/clients/ClientStatusModal';

export default function ClientsPage() {
  const { clients, kpis, filterState, setFilterState, resetFilters } = useClients();

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null);
  const [clientForNote, setClientForNote] = useState<Client | null>(null);
  const [clientForStatus, setClientForStatus] = useState<Client | null>(null);

  // Filter Handlers
  const handleFilterChange = <K extends keyof typeof filterState>(
    key: K,
    value: (typeof filterState)[K]
  ) => {
    setFilterState((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleFilterActiveClients = () => {
    setFilterState((prev) => ({
      ...prev,
      status: 'Active',
      needsAttentionOnly: false,
    }));
  };

  const handleFilterNeedsAttention = () => {
    setFilterState((prev) => ({
      ...prev,
      status: 'All',
      needsAttentionOnly: true,
    }));
  };

  const handleKpiFilterSelect = (type: 'status' | 'needsAttention', value: string) => {
    if (type === 'status') {
      setFilterState((prev) => ({
        ...prev,
        status: value as ClientStatus | 'All',
        needsAttentionOnly: false,
      }));
    } else {
      setFilterState((prev) => ({
        ...prev,
        needsAttentionOnly: value === 'true',
      }));
    }
  };

  // Client Filtering Engine
  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      // 1. Search Query Filter
      if (filterState.searchQuery.trim()) {
        const query = filterState.searchQuery.toLowerCase().trim();
        const matchesName = client.companyName.toLowerCase().includes(query);
        const matchesCode = client.clientCode.toLowerCase().includes(query);
        const matchesPrimaryName = client.primaryContact.fullName.toLowerCase().includes(query);
        const matchesPrimaryEmail = client.primaryContact.email.toLowerCase().includes(query);
        const matchesPrimaryPhone = client.primaryContact.phone.includes(query);
        const matchesSecondary = client.contacts.some(
          (c) =>
            c.fullName.toLowerCase().includes(query) ||
            c.email.toLowerCase().includes(query) ||
            c.phone.includes(query)
        );
        const matchesDomain = client.domain?.toLowerCase().includes(query) || client.website?.toLowerCase().includes(query);
        const matchesCategory = client.serviceCategory.toLowerCase().includes(query);
        const matchesManager = client.accountManager.name.toLowerCase().includes(query);

        if (
          !matchesName &&
          !matchesCode &&
          !matchesPrimaryName &&
          !matchesPrimaryEmail &&
          !matchesPrimaryPhone &&
          !matchesSecondary &&
          !matchesDomain &&
          !matchesCategory &&
          !matchesManager
        ) {
          return false;
        }
      }

      // 2. Status Filter
      if (filterState.status !== 'All' && client.status !== filterState.status) {
        return false;
      }

      // 3. Needs Attention Filter
      if (filterState.needsAttentionOnly && !client.needsAttention) {
        return false;
      }

      // 4. Service Category Filter
      if (
        filterState.serviceCategory !== 'All' &&
        client.serviceCategory !== filterState.serviceCategory
      ) {
        return false;
      }

      // 5. Assigned Account Manager Filter
      if (
        filterState.assignedManagerId !== 'All' &&
        client.accountManager.id !== filterState.assignedManagerId
      ) {
        return false;
      }

      // 6. Project Status Filter
      if (filterState.projectStatus !== 'All') {
        const hasMatchingProject = client.projects.some(
          (p) => p.status === filterState.projectStatus
        );
        if (!hasMatchingProject) return false;
      }

      return true;
    });
  }, [clients, filterState]);

  const hasActiveFilters =
    filterState.status !== 'All' ||
    filterState.serviceCategory !== 'All' ||
    filterState.assignedManagerId !== 'All' ||
    filterState.needsAttentionOnly ||
    filterState.projectStatus !== 'All' ||
    filterState.searchQuery.trim().length > 0;

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <ClientHeader
          onOpenAddModal={() => {
            setClientToEdit(null);
            setIsAddModalOpen(true);
          }}
          onFilterActiveClients={handleFilterActiveClients}
          onFilterNeedsAttention={handleFilterNeedsAttention}
          totalClientsCount={clients.length}
          needsAttentionCount={kpis.needsAttentionClients}
        />

        {/* 6 Data-Driven KPI Cards */}
        <ClientKpiCards
          kpis={kpis}
          activeStatusFilter={filterState.status}
          isNeedsAttentionOnly={filterState.needsAttentionOnly}
          onFilterSelect={handleKpiFilterSelect}
        />

        {/* Search & Filters Bar */}
        <ClientFilters
          filterState={filterState}
          onFilterChange={handleFilterChange}
          onResetFilters={resetFilters}
          totalFilteredCount={filteredClients.length}
          totalAllCount={clients.length}
        />

        {/* Directory Table / Responsive Stacked Cards */}
        <ClientTable
          clients={filteredClients}
          onEditClient={(client) => {
            setClientToEdit(client);
            setIsAddModalOpen(true);
          }}
          onAddNote={(client) => {
            setClientForNote(client);
          }}
          onChangeStatus={(client) => {
            setClientForStatus(client);
          }}
          onOpenAddModal={() => {
            setClientToEdit(null);
            setIsAddModalOpen(true);
          }}
          onResetFilters={resetFilters}
          hasActiveFilters={hasActiveFilters}
        />
      </div>

      {/* Add / Edit Client Modal */}
      <ClientFormModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setClientToEdit(null);
        }}
        clientToEdit={clientToEdit}
      />

      {/* Add Note Modal */}
      <ClientNotesModal
        isOpen={!!clientForNote}
        onClose={() => setClientForNote(null)}
        client={clientForNote}
      />

      {/* Change Status Modal */}
      <ClientStatusModal
        isOpen={!!clientForStatus}
        onClose={() => setClientForStatus(null)}
        client={clientForStatus}
      />
    </PageContainer>
  );
}
