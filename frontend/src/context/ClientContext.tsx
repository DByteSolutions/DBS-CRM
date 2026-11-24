'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  Client,
  ClientStatus,
  ClientFilterState,
  ClientKpiMetrics,
  ClientContact,
  ClientActivity,
  DuplicateClientMatch,
} from '@/types/clients';
import { INITIAL_CLIENTS } from '@/mocks/clients';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useRolePreview } from './RolePreviewContext';
import { useLeads, getFormattedISTNow } from './LeadContext';
import { useProspects } from './ProspectContext';
import { detectClientDuplicates } from '@/lib/clientDuplicateDetection';

export interface AddClientInput {
  companyName: string;
  contactName?: string;
  phone?: string;
  email?: string;
  alternatePhone?: string;
  designation?: string;
  serviceCategory: string;
  serviceRequirement?: string;
  industry?: string;
  website?: string;
  city?: string;
  state?: string;
  country?: string;
  billingStreet?: string;
  postalCode?: string;
  taxIdOrGst?: string;
  assignedManagerId?: string;
  status?: ClientStatus;
  notes?: string;
  relatedLeadId?: string;
  relatedDealId?: string;
}

export interface AddClientNoteInput {
  channel: 'Phone Call' | 'Meeting' | 'WhatsApp' | 'Email' | 'System Note';
  details: string;
  nextAction?: string;
  followUpDate?: string;
}

export interface AddContactInput {
  fullName: string;
  designation: string;
  email: string;
  phone: string;
  department?: string;
  isPrimary?: boolean;
}

interface ClientContextType {
  clients: Client[];
  kpis: ClientKpiMetrics;
  filterState: ClientFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<ClientFilterState>>;
  resetFilters: () => void;
  addClient: (input: AddClientInput) => Client;
  updateClient: (id: string, updates: Partial<Client>) => void;
  changeClientStatus: (id: string, newStatus: ClientStatus, reason?: string) => void;
  archiveClient: (id: string) => void;
  addClientContact: (clientId: string, contact: AddContactInput) => void;
  updateClientContact: (clientId: string, contactId: string, updates: Partial<ClientContact>) => void;
  removeClientContact: (clientId: string, contactId: string) => void;
  addClientNote: (clientId: string, note: AddClientNoteInput) => void;
  getClientById: (id: string) => Client | undefined;
  checkDuplicates: (
    input: { companyName: string; email?: string; phone?: string; website?: string },
    currentClientId?: string
  ) => DuplicateClientMatch[];
}

const DEFAULT_FILTER_STATE: ClientFilterState = {
  searchQuery: '',
  status: 'All',
  serviceCategory: 'All',
  assignedManagerId: 'All',
  needsAttentionOnly: false,
  projectStatus: 'All',
  createdPeriod: 'All',
};

const ClientContext = createContext<ClientContextType | undefined>(undefined);

export function ClientProvider({ children }: { children: React.ReactNode }) {
  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS);
  const [filterState, setFilterState] = useState<ClientFilterState>(DEFAULT_FILTER_STATE);

  const { mockUser } = useRolePreview();
  const { leads } = useLeads();
  const { prospects } = useProspects();

  // Reset Filters
  const resetFilters = () => {
    setFilterState(DEFAULT_FILTER_STATE);
  };

  // Add Client
  const addClient = (input: AddClientInput): Client => {
    const timestamp = getFormattedISTNow();
    const nextIndex = clients.length + 1;
    const clientCode = `CLI-DBS-${String(nextIndex).padStart(3, '0')}`;
    const clientId = `client-${Date.now()}`;

    const assignedEmp = SALES_TEAM_MEMBERS.find((m) => m.id === input.assignedManagerId) || SALES_TEAM_MEMBERS[3];

    const primaryContact: ClientContact = {
      id: `contact-${Date.now()}-1`,
      fullName: input.contactName?.trim() || 'Primary Stakeholder',
      designation: input.designation?.trim() || 'Account Representative',
      email: input.email?.trim() || 'contact@client.com',
      phone: input.phone?.trim() || '',
      department: 'Management',
      isPrimary: true,
    };

    const initialActivity: ClientActivity = {
      id: `act-${Date.now()}-1`,
      actor: mockUser.name,
      actorRole: mockUser.title,
      action: 'Client Account Created',
      details: `Created corporate account ${clientCode} with primary contact ${primaryContact.fullName}.`,
      channel: 'System Note',
      timestamp,
    };

    const newClient: Client = {
      id: clientId,
      clientCode,
      companyName: input.companyName.trim(),
      domain: input.website ? input.website.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] : undefined,
      website: input.website?.trim() || undefined,
      industry: input.industry?.trim() || 'General Enterprise Services',
      serviceCategory: input.serviceCategory,
      serviceRequirement: input.serviceRequirement?.trim() || input.serviceCategory,
      status: input.status || 'Active',
      needsAttention: false,
      accountManager: {
        id: assignedEmp.id,
        name: assignedEmp.name,
        email: assignedEmp.email,
        role: assignedEmp.role,
      },
      primaryContact,
      contacts: [primaryContact],
      billingAddress: {
        street: input.billingStreet?.trim() || 'Corporate Office',
        city: input.city?.trim() || 'Bengaluru',
        state: input.state?.trim() || 'Karnataka',
        postalCode: input.postalCode?.trim() || '560001',
        country: input.country?.trim() || 'India',
      },
      taxIdOrGst: input.taxIdOrGst?.trim() || undefined,
      originatingLeadId: input.relatedLeadId || undefined,
      originatingDealId: input.relatedDealId || undefined,
      projects: [],
      deals: [],
      financials: {
        totalInvoicedRupees: 0,
        paidAmountRupees: 0,
        outstandingAmountRupees: 0,
        recentQuotations: [],
        recentInvoices: [],
      },
      documents: [],
      activities: [initialActivity],
      notes: input.notes?.trim() || undefined,
      createdAt: timestamp,
      lastActivity: timestamp,
    };

    setClients((prev) => [newClient, ...prev]);
    return newClient;
  };

  // Update Client
  const updateClient = (id: string, updates: Partial<Client>) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;

        const updatedActivity: ClientActivity = {
          id: `act-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: 'Client Profile Updated',
          details: 'Updated account information and stakeholder records.',
          channel: 'System Note',
          timestamp,
        };

        return {
          ...c,
          ...updates,
          activities: [updatedActivity, ...c.activities],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Change Status
  const changeClientStatus = (id: string, newStatus: ClientStatus, reason?: string) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;

        const statusActivity: ClientActivity = {
          id: `act-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: `Status Changed to ${newStatus}`,
          details: reason ? `Reason: ${reason}` : `Account status shifted from ${c.status} to ${newStatus}.`,
          channel: 'System Note',
          timestamp,
        };

        // If moving out of Onboarding / On Hold, clear attention if it was onboarding-related
        const needsAttention = newStatus === 'On Hold' ? true : c.needsAttention && newStatus === 'Onboarding';

        return {
          ...c,
          status: newStatus,
          needsAttention,
          attentionReason: newStatus === 'On Hold' ? (reason || 'Account placed on hold.') : (needsAttention ? c.attentionReason : undefined),
          activities: [statusActivity, ...c.activities],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Archive Client
  const archiveClient = (id: string) => {
    changeClientStatus(id, 'Archived', 'Account archived by authorized management request.');
  };

  // Add Contact
  const addClientContact = (clientId: string, contactInput: AddContactInput) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;

        const newContact: ClientContact = {
          id: `contact-${Date.now()}`,
          fullName: contactInput.fullName.trim(),
          designation: contactInput.designation.trim(),
          email: contactInput.email.trim(),
          phone: contactInput.phone.trim(),
          department: contactInput.department?.trim() || 'Operations',
          isPrimary: !!contactInput.isPrimary,
        };

        let updatedContacts = [...c.contacts];
        let primaryContact = c.primaryContact;

        if (contactInput.isPrimary) {
          updatedContacts = updatedContacts.map((ct) => ({ ...ct, isPrimary: false }));
          primaryContact = newContact;
        }

        updatedContacts.push(newContact);

        const contactActivity: ClientActivity = {
          id: `act-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: 'Contact Added',
          details: `Added new stakeholder contact ${newContact.fullName} (${newContact.designation}).`,
          channel: 'System Note',
          timestamp,
        };

        return {
          ...c,
          contacts: updatedContacts,
          primaryContact,
          activities: [contactActivity, ...c.activities],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Update Contact
  const updateClientContact = (clientId: string, contactId: string, updates: Partial<ClientContact>) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;

        let primaryContact = c.primaryContact;
        const updatedContacts = c.contacts.map((ct) => {
          if (ct.id !== contactId) {
            return updates.isPrimary ? { ...ct, isPrimary: false } : ct;
          }
          const updated = { ...ct, ...updates };
          if (updated.isPrimary) {
            primaryContact = updated;
          }
          return updated;
        });

        return {
          ...c,
          contacts: updatedContacts,
          primaryContact,
          lastActivity: timestamp,
        };
      })
    );
  };

  // Remove Contact
  const removeClientContact = (clientId: string, contactId: string) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        if (c.contacts.length <= 1) {
          // Cannot delete the only contact
          return c;
        }

        const filtered = c.contacts.filter((ct) => ct.id !== contactId);
        let primaryContact = c.primaryContact;

        if (c.primaryContact.id === contactId) {
          // Reassign primary to the first available contact
          filtered[0] = { ...filtered[0], isPrimary: true };
          primaryContact = filtered[0];
        }

        const removeActivity: ClientActivity = {
          id: `act-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: 'Contact Removed',
          details: 'Removed stakeholder contact association from client account.',
          channel: 'System Note',
          timestamp,
        };

        return {
          ...c,
          contacts: filtered,
          primaryContact,
          activities: [removeActivity, ...c.activities],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Add Client Note / Communication
  const addClientNote = (clientId: string, note: AddClientNoteInput) => {
    const timestamp = getFormattedISTNow();
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;

        const newActivity: ClientActivity = {
          id: `act-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: `Recorded ${note.channel}`,
          details: note.details.trim(),
          channel: note.channel,
          nextAction: note.nextAction?.trim() || undefined,
          followUpDate: note.followUpDate || undefined,
          timestamp,
        };

        return {
          ...c,
          activities: [newActivity, ...c.activities],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Retrieve client by ID
  const getClientById = (id: string): Client | undefined => {
    return clients.find((c) => c.id === id || c.clientCode.toLowerCase() === id.toLowerCase());
  };

  // Duplicate Check
  const checkDuplicates = (
    input: { companyName: string; email?: string; phone?: string; website?: string },
    currentClientId?: string
  ): DuplicateClientMatch[] => {
    return detectClientDuplicates(input, clients, leads, prospects, currentClientId);
  };

  // KPI Calculations
  const kpis = useMemo<ClientKpiMetrics>(() => {
    const totalClients = clients.length;
    const activeClients = clients.filter((c) => c.status === 'Active').length;
    const onboardingClients = clients.filter((c) => c.status === 'Onboarding').length;
    const onHoldClients = clients.filter((c) => c.status === 'On Hold').length;
    const needsAttentionClients = clients.filter((c) => c.needsAttention).length;
    // New clients: defined as Onboarding clients or accounts added within the active mock cycle
    const newClients = onboardingClients;

    return {
      totalClients,
      activeClients,
      newClients,
      onboardingClients,
      onHoldClients,
      needsAttentionClients,
    };
  }, [clients]);

  return (
    <ClientContext.Provider
      value={{
        clients,
        kpis,
        filterState,
        setFilterState,
        resetFilters,
        addClient,
        updateClient,
        changeClientStatus,
        archiveClient,
        addClientContact,
        updateClientContact,
        removeClientContact,
        addClientNote,
        getClientById,
        checkDuplicates,
      }}
    >
      {children}
    </ClientContext.Provider>
  );
}

export function useClients() {
  const context = useContext(ClientContext);
  if (!context) {
    throw new Error('useClients must be used within a ClientProvider');
  }
  return context;
}
