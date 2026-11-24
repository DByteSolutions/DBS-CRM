'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  Deal,
  DealStage,
  DealPriority,
  DealActivityType,
  DealDiscussionOutcome,
  DealTimelineEntry,
  DealKpiMetrics,
  DealFilterState,
  DEFAULT_STAGE_PROBABILITIES,
  ACTIVE_DEAL_STAGES,
} from '@/types/deals';
import { INITIAL_DEALS } from '@/mocks/deals';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useRolePreview } from './RolePreviewContext';
import { useLeads, getFormattedISTNow } from './LeadContext';
import { useClients } from './ClientContext';

export interface CreateDealInput {
  title: string;
  leadId: string;
  dealValueRupees: number;
  salesOwnerId?: string;
  stage?: DealStage;
  serviceCategory?: string;
  description?: string;
  expectedClosingDate?: string;
  probabilityPercent?: number;
  priority?: DealPriority;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  notes?: string;
}

export interface AddDealUpdateInput {
  activityType: DealActivityType;
  discussionOutcome?: DealDiscussionOutcome;
  discussionNotes: string;
  newStage?: DealStage;
  newValueRupees?: number;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
}

export interface ConvertWonDealInput {
  dealId: string;
  clientOption: 'link_existing' | 'create_new';
  existingClientId?: string;
  newClientData?: {
    companyName: string;
    serviceCategory: string;
    contactName?: string;
    email?: string;
    phone?: string;
    billingCity?: string;
    billingState?: string;
  };
}

interface DealContextType {
  deals: Deal[];
  kpis: DealKpiMetrics;
  filterState: DealFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<DealFilterState>>;
  resetFilters: () => void;
  createDeal: (input: CreateDealInput) => Deal;
  updateDeal: (id: string, updates: Partial<Deal>) => void;
  changeDealStage: (
    dealId: string,
    newStage: DealStage,
    discussionNotes?: string,
    lostReason?: string
  ) => void;
  addDealUpdate: (dealId: string, input: AddDealUpdateInput) => void;
  convertWonDealToClient: (input: ConvertWonDealInput) => { success: boolean; clientId?: string; error?: string };
  getDealById: (id: string) => Deal | undefined;
}

const DEFAULT_FILTER_STATE: DealFilterState = {
  searchQuery: '',
  stage: 'All',
  salesOwnerId: 'All',
  priority: 'All',
  serviceCategory: 'All',
  followUpStatus: 'All',
};

const DealContext = createContext<DealContextType | undefined>(undefined);

export function DealProvider({ children }: { children: React.ReactNode }) {
  const [deals, setDeals] = useState<Deal[]>(INITIAL_DEALS);
  const [filterState, setFilterState] = useState<DealFilterState>(DEFAULT_FILTER_STATE);

  const { mockUser } = useRolePreview();
  const { leads, updateLead } = useLeads();
  const { clients, addClient, updateClient } = useClients();

  const resetFilters = () => {
    setFilterState(DEFAULT_FILTER_STATE);
  };

  // Create Deal from existing qualified Lead
  const createDeal = (input: CreateDealInput): Deal => {
    const timestamp = getFormattedISTNow();
    const nextIndex = deals.length + 1;
    const dealCode = `DEAL-2026-${String(nextIndex).padStart(3, '0')}`;
    const dealId = `deal-${Date.now()}`;

    const lead = leads.find((l) => l.id === input.leadId);
    const assignedOwner =
      SALES_TEAM_MEMBERS.find((m) => m.id === input.salesOwnerId) ||
      (lead?.assignedTo ? { id: lead.assignedTo.id, name: lead.assignedTo.name, email: lead.assignedTo.email, role: lead.assignedTo.role } : SALES_TEAM_MEMBERS[3]);

    const stage: DealStage = input.stage || 'Qualification';
    const probability = input.probabilityPercent !== undefined ? input.probabilityPercent : DEFAULT_STAGE_PROBABILITIES[stage];

    const initialTimelineEntry: DealTimelineEntry = {
      id: `timeline-${Date.now()}-1`,
      actor: mockUser.name,
      actorRole: mockUser.title,
      action: 'Opportunity Created in Sales Pipeline',
      activityType: 'Proposal Discussion',
      discussionOutcome: 'Positive',
      discussionNotes: input.notes?.trim() || `Deal created from Lead ${lead ? lead.companyName : 'direct intake'}.`,
      newStage: stage,
      newValueRupees: input.dealValueRupees,
      nextFollowUpDate: input.nextFollowUpDate || undefined,
      timestamp,
    };

    const newDeal: Deal = {
      id: dealId,
      dealCode,
      title: input.title.trim(),
      companyName: lead?.companyName || 'Corporate Prospect',
      leadId: input.leadId,
      leadCode: lead?.leadCode,
      serviceCategory: input.serviceCategory || lead?.serviceRequirement || 'Custom Web Platform',
      description: input.description?.trim(),
      dealValueRupees: input.dealValueRupees,
      stage,
      probabilityPercent: probability,
      priority: input.priority || 'Medium',
      salesOwner: assignedOwner,
      contactPerson: {
        fullName: lead?.contactPerson.name || 'Lead Stakeholder',
        email: lead?.contactPerson.email,
        phone: lead?.contactPerson.phone,
        designation: lead?.contactPerson.designation,
      },
      expectedClosingDate: input.expectedClosingDate || '31 Dec 2026',
      nextFollowUpDate: input.nextFollowUpDate || undefined,
      nextFollowUpTime: input.nextFollowUpTime || undefined,
      timeline: [initialTimelineEntry],
      createdAt: timestamp,
      lastActivity: timestamp,
    };

    // Update the associated lead status to Proposal or Negotiation
    if (lead) {
      updateLead(lead.id, {
        status: stage === 'Negotiation' ? 'Negotiation' : 'Follow-up',
      });
    }

    setDeals((prev) => [newDeal, ...prev]);
    return newDeal;
  };

  // Update Deal details
  const updateDeal = (id: string, updates: Partial<Deal>) => {
    const timestamp = getFormattedISTNow();
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        return {
          ...d,
          ...updates,
          lastActivity: timestamp,
        };
      })
    );
  };

  // Change Deal Stage
  const changeDealStage = (
    dealId: string,
    newStage: DealStage,
    discussionNotes?: string,
    lostReason?: string
  ) => {
    const timestamp = getFormattedISTNow();
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;

        const previousStage = d.stage;
        if (previousStage === newStage) return d;

        const probabilityPercent = DEFAULT_STAGE_PROBABILITIES[newStage];
        const actualCloseDate = newStage === 'Won' || newStage === 'Lost' ? timestamp.split(',')[0] : undefined;

        const newTimelineEntry: DealTimelineEntry = {
          id: `timeline-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: `Stage Changed to ${newStage}`,
          activityType: 'Stage Change',
          discussionOutcome: newStage === 'Won' ? 'Won' : newStage === 'Lost' ? 'Lost' : 'Positive',
          discussionNotes: discussionNotes?.trim() || `Moved deal from ${previousStage} to ${newStage}.`,
          previousStage,
          newStage,
          timestamp,
        };

        // If Won or Lost, sync the originating lead status
        if (d.leadId) {
          if (newStage === 'Won') {
            updateLead(d.leadId, { status: 'Won' });
          } else if (newStage === 'Lost') {
            updateLead(d.leadId, { status: 'Lost' });
          } else if (newStage === 'Negotiation') {
            updateLead(d.leadId, { status: 'Negotiation' });
          }
        }

        return {
          ...d,
          stage: newStage,
          probabilityPercent,
          actualCloseDate,
          lostReason: newStage === 'Lost' ? (lostReason?.trim() || 'Not specified') : undefined,
          timeline: [newTimelineEntry, ...d.timeline],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Add Dealing Activity Update
  const addDealUpdate = (dealId: string, input: AddDealUpdateInput) => {
    const timestamp = getFormattedISTNow();
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;

        const previousStage = d.stage;
        const newStage = input.newStage || d.stage;
        const previousValue = d.dealValueRupees;
        const newValue = input.newValueRupees !== undefined ? input.newValueRupees : d.dealValueRupees;
        const probabilityPercent =
          input.newStage && input.newStage !== previousStage
            ? DEFAULT_STAGE_PROBABILITIES[newStage]
            : d.probabilityPercent;

        const newTimelineEntry: DealTimelineEntry = {
          id: `timeline-${Date.now()}`,
          actor: mockUser.name,
          actorRole: mockUser.title,
          action: input.newStage && input.newStage !== previousStage
            ? `Logged ${input.activityType} & Changed Stage to ${newStage}`
            : `Logged ${input.activityType}`,
          activityType: input.activityType,
          discussionOutcome: input.discussionOutcome || 'Positive',
          discussionNotes: input.discussionNotes.trim(),
          previousStage: input.newStage && input.newStage !== previousStage ? previousStage : undefined,
          newStage: input.newStage && input.newStage !== previousStage ? newStage : undefined,
          previousValueRupees: input.newValueRupees !== undefined && input.newValueRupees !== previousValue ? previousValue : undefined,
          newValueRupees: input.newValueRupees !== undefined && input.newValueRupees !== previousValue ? newValue : undefined,
          nextFollowUpDate: input.nextFollowUpDate || undefined,
          timestamp,
        };

        // If stage changed to Won or Lost
        if (input.newStage && input.newStage !== previousStage && d.leadId) {
          if (newStage === 'Won') updateLead(d.leadId, { status: 'Won' });
          if (newStage === 'Lost') updateLead(d.leadId, { status: 'Lost' });
        }

        return {
          ...d,
          stage: newStage,
          probabilityPercent,
          dealValueRupees: newValue,
          nextFollowUpDate: input.nextFollowUpDate !== undefined ? input.nextFollowUpDate : d.nextFollowUpDate,
          nextFollowUpTime: input.nextFollowUpTime !== undefined ? input.nextFollowUpTime : d.nextFollowUpTime,
          timeline: [newTimelineEntry, ...d.timeline],
          lastActivity: timestamp,
        };
      })
    );
  };

  // Convert Won Deal to Client Account (Idempotent, duplicate safe)
  const convertWonDealToClient = (
    input: ConvertWonDealInput
  ): { success: boolean; clientId?: string; error?: string } => {
    const timestamp = getFormattedISTNow();
    const deal = deals.find((d) => d.id === input.dealId);
    if (!deal) {
      return { success: false, error: 'Deal record not found.' };
    }

    // If deal is already linked to a client
    if (deal.clientId) {
      return { success: true, clientId: deal.clientId };
    }

    let targetClientId = input.existingClientId;
    let targetClientCode: string | undefined;

    if (input.clientOption === 'link_existing' && input.existingClientId) {
      const existingClient = clients.find((c) => c.id === input.existingClientId);
      if (!existingClient) {
        return { success: false, error: 'Selected existing client account could not be found.' };
      }
      targetClientId = existingClient.id;
      targetClientCode = existingClient.clientCode;

      // Append deal summary to existing client's deals list
      const alreadyHasDeal = existingClient.deals.some((d) => d.id === deal.id || d.dealCode === deal.dealCode);
      if (!alreadyHasDeal) {
        updateClient(existingClient.id, {
          deals: [
            ...existingClient.deals,
            {
              id: deal.id,
              dealCode: deal.dealCode,
              title: deal.title,
              status: 'Won',
              valueRupees: deal.dealValueRupees,
              originatingLeadId: deal.leadId,
              closedDate: deal.actualCloseDate || timestamp.split(',')[0],
              timelineNote: `Won deal linked from sales pipeline on ${timestamp}.`,
            },
          ],
        });
      }
    } else if (input.clientOption === 'create_new') {
      const newCompName = input.newClientData?.companyName.trim() || deal.companyName;
      const newService = input.newClientData?.serviceCategory || deal.serviceCategory;

      const createdClient = addClient({
        companyName: newCompName,
        serviceCategory: newService,
        serviceRequirement: deal.description || deal.title,
        contactName: input.newClientData?.contactName || deal.contactPerson.fullName,
        email: input.newClientData?.email || deal.contactPerson.email,
        phone: input.newClientData?.phone || deal.contactPerson.phone,
        city: input.newClientData?.billingCity || 'Bengaluru',
        state: input.newClientData?.billingState || 'Karnataka',
        assignedManagerId: deal.salesOwner.id,
        status: 'Active',
        notes: `Account created upon winning Deal ${deal.dealCode}: ${deal.title}.`,
        relatedDealId: deal.id,
        relatedLeadId: deal.leadId,
      });

      targetClientId = createdClient.id;
      targetClientCode = createdClient.clientCode;
    } else {
      return { success: false, error: 'Invalid client conversion parameters.' };
    }

    // Update Deal with linked client
    const conversionTimelineEntry: DealTimelineEntry = {
      id: `timeline-${Date.now()}`,
      actor: mockUser.name,
      actorRole: mockUser.title,
      action: 'Won Deal Linked to Client Account',
      activityType: 'Client Conversion',
      discussionOutcome: 'Won',
      discussionNotes: `Deal successfully converted and linked to Corporate Client account ${targetClientCode || targetClientId}.`,
      newStage: 'Won',
      timestamp,
    };

    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== deal.id) return d;
        return {
          ...d,
          stage: 'Won',
          probabilityPercent: 100,
          clientId: targetClientId,
          clientCode: targetClientCode,
          actualCloseDate: d.actualCloseDate || timestamp.split(',')[0],
          timeline: [conversionTimelineEntry, ...d.timeline],
          lastActivity: timestamp,
        };
      })
    );

    // Sync originating lead to Won
    if (deal.leadId) {
      updateLead(deal.leadId, { status: 'Won' });
    }

    return { success: true, clientId: targetClientId };
  };

  const getDealById = (id: string): Deal | undefined => {
    return deals.find((d) => d.id === id || d.dealCode.toLowerCase() === id.toLowerCase());
  };

  // Derive KPI Metrics from actual deal state
  const kpis = useMemo<DealKpiMetrics>(() => {
    const totalDeals = deals.length;
    const activeDealsList = deals.filter((d) => ACTIVE_DEAL_STAGES.includes(d.stage));
    const activeDeals = activeDealsList.length;

    const totalActivePipelineValueRupees = activeDealsList.reduce(
      (sum, d) => sum + (d.dealValueRupees || 0),
      0
    );

    const dealsInNegotiation = deals.filter((d) => d.stage === 'Negotiation').length;
    const wonDealsList = deals.filter((d) => d.stage === 'Won');
    const wonDeals = wonDealsList.length;
    const lostDeals = deals.filter((d) => d.stage === 'Lost').length;

    const wonDealValueRupees = wonDealsList.reduce(
      (sum, d) => sum + (d.dealValueRupees || 0),
      0
    );

    // Probability-weighted expected closing revenue from active pipeline
    const expectedClosingValueRupees = Math.round(
      activeDealsList.reduce((sum, d) => {
        const prob = d.probabilityPercent || 0;
        return sum + (d.dealValueRupees * prob) / 100;
      }, 0)
    );

    // Check overdue follow-ups
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const overdueFollowUps = deals.filter((d) => {
      if (!d.nextFollowUpDate || d.stage === 'Won' || d.stage === 'Lost') return false;
      const fDate = new Date(d.nextFollowUpDate);
      return !isNaN(fDate.getTime()) && fDate < today;
    }).length;

    const closedCount = wonDeals + lostDeals;
    const winRatePercent = closedCount > 0 ? Math.round((wonDeals / closedCount) * 100) : 0;

    return {
      totalDeals,
      activeDeals,
      totalActivePipelineValueRupees,
      dealsInNegotiation,
      wonDeals,
      lostDeals,
      wonDealValueRupees,
      expectedClosingValueRupees,
      overdueFollowUps,
      winRatePercent,
    };
  }, [deals]);

  return (
    <DealContext.Provider
      value={{
        deals,
        kpis,
        filterState,
        setFilterState,
        resetFilters,
        createDeal,
        updateDeal,
        changeDealStage,
        addDealUpdate,
        convertWonDealToClient,
        getDealById,
      }}
    >
      {children}
    </DealContext.Provider>
  );
}

export function useDeals() {
  const context = useContext(DealContext);
  if (!context) {
    throw new Error('useDeals must be used within a DealProvider');
  }
  return context;
}
