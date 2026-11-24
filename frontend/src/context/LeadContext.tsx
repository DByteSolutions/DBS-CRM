'use client';

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import {
  Lead,
  LeadStatus,
  LeadPriority,
  ContactActivityType,
  ContactOutcome,
  LeadActivity,
  LeadFollowUp,
  LeadFilterState,
  LeadKpiMetrics,
  DailyEmployeeSummary,
  LeadEmployee,
} from '@/types/leads';
import { INITIAL_LEADS } from '@/mocks/leads';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useRolePreview } from './RolePreviewContext';

interface AddLeadInput {
  companyName?: string;
  contactName: string;
  phone?: string;
  email?: string;
  alternatePhone?: string;
  designation?: string;
  serviceRequirement: string;
  source?: string;
  status?: LeadStatus;
  priority?: LeadPriority;
  estimatedBudgetRupees?: number;
  assignedEmployeeId?: string;
  notes?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
}

interface AddDailyUpdateInput {
  activityType: ContactActivityType;
  outcome: ContactOutcome;
  notes: string;
  newStatus?: LeadStatus;
  followUpDate?: string;
  followUpTime?: string;
}

interface LeadContextType {
  leads: Lead[];
  kpis: LeadKpiMetrics;
  dailySummaries: DailyEmployeeSummary[];
  filterState: LeadFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<LeadFilterState>>;
  resetFilters: () => void;
  addLead: (input: AddLeadInput) => Lead;
  updateLead: (id: string, updates: Partial<Lead>) => void;
  addDailyUpdate: (leadId: string, input: AddDailyUpdateInput) => void;
  reassignLead: (leadId: string, newEmployeeId: string) => void;
  completeFollowUp: (leadId: string, followUpId: string) => void;
  getLeadById: (id: string) => Lead | undefined;
}

const DEFAULT_FILTER_STATE: LeadFilterState = {
  searchQuery: '',
  status: 'All',
  priority: 'All',
  assignedEmployeeId: 'All',
  source: 'All',
  followUpStatus: 'All',
};

const LeadContext = createContext<LeadContextType | undefined>(undefined);

// Helper for Indian Standard Time timestamp formatting
export const getFormattedISTNow = (): string => {
  const now = new Date();
  const day = now.getDate().toString().padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  let hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  const formattedHours = hours.toString().padStart(2, '0');
  return `${day} ${month} ${year}, ${formattedHours}:${minutes} ${ampm} IST`;
};

export function LeadProvider({ children }: { children: React.ReactNode }) {
  const [leads, setLeads] = useState<Lead[]>(INITIAL_LEADS);
  const [filterState, setFilterState] = useState<LeadFilterState>(DEFAULT_FILTER_STATE);
  const { role, mockUser } = useRolePreview();

  // Reset filters
  const resetFilters = () => {
    setFilterState(DEFAULT_FILTER_STATE);
  };

  // Find or map the current actor for attribution
  const currentActor: LeadEmployee = useMemo(() => {
    const matched = SALES_TEAM_MEMBERS.find((m) => m.name === mockUser.name || m.email === mockUser.email);
    if (matched) return matched;
    return {
      id: `actor-${mockUser.role.toLowerCase()}`,
      name: mockUser.name,
      email: mockUser.email,
      role: mockUser.title,
    };
  }, [mockUser]);

  // Add a new lead to in-memory state
  const addLead = (input: AddLeadInput): Lead => {
    const timestamp = getFormattedISTNow();
    const leadNum = 100 + leads.length + 1;
    const newId = `lead-${leadNum}`;
    const newLeadCode = `LEAD-2026-0${leadNum}`;

    const assignedEmp =
      SALES_TEAM_MEMBERS.find((e) => e.id === input.assignedEmployeeId) ??
      (role === 'EMPLOYEE' ? currentActor : SALES_TEAM_MEMBERS[0]);

    const initialActivities: LeadActivity[] = [
      {
        id: `act-${newId}-1`,
        leadId: newId,
        activityType: 'Lead Created',
        summary: `New Lead recorded (${input.serviceRequirement})`,
        detailedNotes: input.notes ?? 'Lead created in CRM workspace.',
        author: currentActor,
        timestamp,
        newStatus: input.status ?? 'New',
      },
    ];

    const initialFollowUps: LeadFollowUp[] = [];
    if (input.nextFollowUpDate) {
      initialFollowUps.push({
        id: `fu-${newId}-1`,
        leadId: newId,
        title: `Initial scheduled follow-up with ${input.contactName}`,
        dueDate: input.nextFollowUpDate,
        time: input.nextFollowUpTime || '11:00 AM',
        status: 'Upcoming',
        assignedTo: assignedEmp,
        notes: input.notes,
      });
    }

    const newLead: Lead = {
      id: newId,
      leadCode: newLeadCode,
      companyName: input.companyName?.trim() || `${input.contactName}'s Organization`,
      contactPerson: {
        name: input.contactName.trim(),
        phone: input.phone?.trim(),
        email: input.email?.trim(),
        alternatePhone: input.alternatePhone?.trim(),
        designation: input.designation?.trim(),
      },
      source: input.source || 'Website Inbound Form',
      status: input.status || 'New',
      priority: input.priority || 'Medium',
      serviceRequirement: input.serviceRequirement,
      estimatedBudgetRupees: input.estimatedBudgetRupees,
      assignedTo: assignedEmp,
      createdAt: timestamp,
      updatedAt: timestamp,
      lastActivityAt: timestamp,
      hasUpdatedToday: true,
      nextFollowUpDate: input.nextFollowUpDate
        ? `${input.nextFollowUpDate}${input.nextFollowUpTime ? `, ${input.nextFollowUpTime}` : ''}`
        : undefined,
      nextFollowUpStatus: input.nextFollowUpDate ? 'Upcoming' : undefined,
      notes: input.notes,
      activities: initialActivities,
      followUps: initialFollowUps,
    };

    setLeads((prev) => [newLead, ...prev]);
    return newLead;
  };

  // Update existing lead details
  const updateLead = (id: string, updates: Partial<Lead>) => {
    const timestamp = getFormattedISTNow();
    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== id) return lead;
        return {
          ...lead,
          ...updates,
          updatedAt: timestamp,
        };
      })
    );
  };

  // Log Daily Update (Core Mandatory Priority Feature)
  const addDailyUpdate = (leadId: string, input: AddDailyUpdateInput) => {
    const timestamp = getFormattedISTNow();

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;

        const previousStatus = lead.status;
        const targetStatus = input.newStatus || lead.status;

        const newActivity: LeadActivity = {
          id: `act-${leadId}-${Date.now()}`,
          leadId,
          activityType: input.activityType,
          outcome: input.outcome,
          summary: `${input.activityType} (${input.outcome}) recorded by ${currentActor.name}`,
          detailedNotes: input.notes,
          author: currentActor,
          timestamp,
          previousStatus: previousStatus !== targetStatus ? previousStatus : undefined,
          newStatus: targetStatus,
          scheduledFollowUpDate: input.followUpDate,
        };

        const updatedFollowUps = [...lead.followUps];
        let nextFollowUpDate = lead.nextFollowUpDate;
        let nextFollowUpStatus = lead.nextFollowUpStatus;

        if (input.followUpDate) {
          const newFollowUp: LeadFollowUp = {
            id: `fu-${leadId}-${Date.now()}`,
            leadId,
            title: `Follow-up: ${input.activityType} (${input.outcome})`,
            dueDate: input.followUpDate,
            time: input.followUpTime || '11:00 AM',
            status: 'Upcoming',
            assignedTo: lead.assignedTo,
            notes: input.notes,
          };
          updatedFollowUps.unshift(newFollowUp);
          nextFollowUpDate = `${input.followUpDate}${input.followUpTime ? `, ${input.followUpTime}` : ''}`;
          nextFollowUpStatus = 'Upcoming';
        }

        return {
          ...lead,
          status: targetStatus,
          hasUpdatedToday: true,
          lastActivityAt: timestamp,
          updatedAt: timestamp,
          nextFollowUpDate,
          nextFollowUpStatus,
          activities: [newActivity, ...lead.activities],
          followUps: updatedFollowUps,
        };
      })
    );
  };

  // Reassign Lead to another Sales Rep
  const reassignLead = (leadId: string, newEmployeeId: string) => {
    const newEmployee = SALES_TEAM_MEMBERS.find((e) => e.id === newEmployeeId);
    if (!newEmployee) return;

    const timestamp = getFormattedISTNow();

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;

        const reassignmentActivity: LeadActivity = {
          id: `act-${leadId}-${Date.now()}`,
          leadId,
          activityType: 'Lead Reassigned',
          summary: `Lead reassigned from ${lead.assignedTo.name} to ${newEmployee.name}`,
          detailedNotes: `Reassignment executed by ${mockUser.name} (${mockUser.role}).`,
          author: currentActor,
          timestamp,
        };

        return {
          ...lead,
          assignedTo: newEmployee,
          updatedAt: timestamp,
          lastActivityAt: timestamp,
          activities: [reassignmentActivity, ...lead.activities],
        };
      })
    );
  };

  // Mark Follow-Up completed
  const completeFollowUp = (leadId: string, followUpId: string) => {
    const timestamp = getFormattedISTNow();

    setLeads((prev) =>
      prev.map((lead) => {
        if (lead.id !== leadId) return lead;

        const updatedFollowUps = lead.followUps.map((fu) => {
          if (fu.id !== followUpId) return fu;
          return {
            ...fu,
            status: 'Completed' as const,
            completedAt: timestamp,
          };
        });

        // Determine next active follow-up
        const activeFu = updatedFollowUps.find((fu) => fu.status !== 'Completed');

        return {
          ...lead,
          followUps: updatedFollowUps,
          nextFollowUpDate: activeFu ? `${activeFu.dueDate}${activeFu.time ? `, ${activeFu.time}` : ''}` : undefined,
          nextFollowUpStatus: activeFu ? activeFu.status : undefined,
          updatedAt: timestamp,
        };
      })
    );
  };

  // Find a specific lead by ID
  const getLeadById = (id: string): Lead | undefined => {
    return leads.find((l) => l.id === id || l.leadCode.toLowerCase() === id.toLowerCase());
  };

  // Calculate live KPI metrics from actual in-memory leads
  const kpis: LeadKpiMetrics = useMemo(() => {
    return {
      totalLeads: leads.length,
      newLeads: leads.filter((l) => l.status === 'New').length,
      followUpsDue: leads.filter((l) => l.nextFollowUpStatus === 'Due Today').length,
      interestedLeads: leads.filter((l) => l.status === 'Interested' || l.status === 'Negotiation').length,
      wonLeads: leads.filter((l) => l.status === 'Won').length,
      overdueFollowUps: leads.filter((l) => l.nextFollowUpStatus === 'Overdue').length,
    };
  }, [leads]);

  // Calculate daily team updates summary per sales employee
  const dailySummaries: DailyEmployeeSummary[] = useMemo(() => {
    return SALES_TEAM_MEMBERS.map((member) => {
      const memberLeads = leads.filter((l) => l.assignedTo.name === member.name || l.assignedTo.id === member.id);
      const updatedToday = memberLeads.filter((l) => l.hasUpdatedToday).length;
      const notUpdatedToday = memberLeads.length - updatedToday;
      const pendingFollowUps = memberLeads.filter((l) => l.nextFollowUpStatus === 'Due Today' || l.nextFollowUpStatus === 'Upcoming').length;
      const overdueFollowUps = memberLeads.filter((l) => l.nextFollowUpStatus === 'Overdue').length;

      // Find latest activity time among member's leads
      const allActivities = memberLeads.flatMap((l) => l.activities).filter((a) => a.author.name === member.name);
      const latestActivityTime = allActivities[0]?.timestamp;

      return {
        employee: member,
        totalAssigned: memberLeads.length,
        updatedToday,
        notUpdatedToday,
        pendingFollowUps,
        overdueFollowUps,
        latestActivityTime,
      };
    });
  }, [leads]);

  return (
    <LeadContext.Provider
      value={{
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
        completeFollowUp,
        getLeadById,
      }}
    >
      {children}
    </LeadContext.Provider>
  );
}

export function useLeads() {
  const context = useContext(LeadContext);
  if (!context) {
    throw new Error('useLeads must be used within a LeadProvider');
  }
  return context;
}
