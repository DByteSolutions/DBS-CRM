'use client';

import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import {
  Prospect,
  ProspectStatus,
  ProspectIndustry,
  ProspectActivity,
  ProspectFilterState,
  ProspectKpiMetrics,
  EmployeeCollectionSummary,
  DuplicateMatchInfo,
} from '@/types/prospects';
import { Lead } from '@/types/leads';
import { INITIAL_PROSPECTS } from '@/mocks/prospects';
import { SALES_TEAM_MEMBERS } from '@/mocks/leadsDataConstants';
import { useLeads, getFormattedISTNow } from './LeadContext';
import { useRolePreview } from './RolePreviewContext';
import { detectDuplicates, DuplicateCheckInput } from '@/lib/duplicateDetection';
import { ParsedProspectRow } from '@/lib/csvParser';

export interface AddProspectInput {
  companyName: string;
  contactName?: string;
  phone?: string;
  email?: string;
  alternatePhone?: string;
  designation?: string;
  website?: string;
  industry?: ProspectIndustry;
  location?: string;
  source?: string;
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  assignedEmployeeId?: string;
  researchNotes?: string;
}

export interface ConvertToLeadInput {
  prospectId: string;
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  assignedEmployeeId?: string;
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
  initialFollowUpDate?: string;
  initialFollowUpTime?: string;
  notes?: string;
}

interface ProspectContextType {
  prospects: Prospect[];
  kpis: ProspectKpiMetrics;
  employeeSummaries: EmployeeCollectionSummary[];
  filterState: ProspectFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<ProspectFilterState>>;
  resetFilters: () => void;
  addProspect: (input: AddProspectInput) => { prospect: Prospect; duplicateMatches: DuplicateMatchInfo[] };
  updateProspect: (id: string, updates: Partial<Prospect>) => void;
  verifyProspect: (id: string, decision: 'Verified' | 'Rejected' | 'Correction Requested', notes?: string) => void;
  convertProspectToLead: (input: ConvertToLeadInput) => { success: boolean; lead?: Lead; error?: string };
  importProspects: (rows: ParsedProspectRow[], sourceTag?: string) => { importedCount: number; duplicateCount: number };
  getProspectById: (id: string) => Prospect | undefined;
  checkDuplicatesForInput: (input: DuplicateCheckInput, currentId?: string) => DuplicateMatchInfo[];
}

const DEFAULT_FILTER_STATE: ProspectFilterState = {
  searchQuery: '',
  verificationStatus: 'All',
  industry: 'All',
  source: 'All',
  assignedEmployeeId: 'All',
  isAddedTodayOnly: false,
  conversionFilter: 'All',
};

const ProspectContext = createContext<ProspectContextType | undefined>(undefined);

export function ProspectProvider({ children }: { children: React.ReactNode }) {
  const [prospects, setProspects] = useState<Prospect[]>(INITIAL_PROSPECTS);
  const [filterState, setFilterState] = useState<ProspectFilterState>(DEFAULT_FILTER_STATE);

  const { leads, addLead } = useLeads();
  const { mockUser } = useRolePreview();

  const resetFilters = () => {
    setFilterState(DEFAULT_FILTER_STATE);
  };

  // Find or map the current actor
  const currentActor = useMemo(() => {
    const matched = SALES_TEAM_MEMBERS.find((m) => m.name === mockUser.name || m.email === mockUser.email);
    if (matched) return matched;
    return {
      id: `actor-${mockUser.role.toLowerCase()}`,
      name: mockUser.name,
      email: mockUser.email,
      role: mockUser.title,
    };
  }, [mockUser]);

  // Check duplicates for an arbitrary input
  const checkDuplicatesForInput = (input: DuplicateCheckInput, currentId?: string): DuplicateMatchInfo[] => {
    return detectDuplicates(input, prospects, leads, currentId);
  };

  // Add Prospect
  const addProspect = (input: AddProspectInput) => {
    const timestamp = getFormattedISTNow();
    const count = prospects.length + 201;
    const newId = `prospect-${count}`;
    const newCode = `PRSP-2026-0${count}`;

    // Duplicate detection check
    const duplicateMatches = checkDuplicatesForInput({
      email: input.email,
      phone: input.phone,
      website: input.website,
      companyName: input.companyName,
    });

    const assignedEmp =
      SALES_TEAM_MEMBERS.find((e) => e.id === input.assignedEmployeeId) ?? currentActor;

    const initialActivity: ProspectActivity = {
      id: `act-${newId}-1`,
      prospectId: newId,
      activityType: 'Harvested',
      summary: `Prospect harvested by ${currentActor.name} (${input.source || 'Manual Ingestion'})`,
      detailedNotes: input.researchNotes || 'Initial research data captured in CRM workspace.',
      author: currentActor,
      timestamp,
    };

    const hasHighDuplicate = duplicateMatches.some((m) => m.severity === 'high');
    const initialStatus: ProspectStatus = hasHighDuplicate ? 'Potential Duplicate' : 'Collected';

    const newProspect: Prospect = {
      id: newId,
      prospectCode: newCode,
      companyName: input.companyName.trim(),
      contactPerson: {
        name: input.contactName?.trim(),
        phone: input.phone?.trim(),
        email: input.email?.trim(),
        alternatePhone: input.alternatePhone?.trim(),
        designation: input.designation?.trim(),
      },
      website: input.website?.trim(),
      industry: input.industry || 'SaaS & Enterprise Tech',
      location: input.location?.trim() || 'India (Pan-India)',
      source: input.source || 'Manual Research Harvest',
      serviceRequirement: input.serviceRequirement,
      estimatedBudgetRupees: input.estimatedBudgetRupees,
      verificationStatus: initialStatus,
      assignedTo: assignedEmp,
      collectedBy: currentActor,
      collectionDate: timestamp,
      isAddedToday: true,
      researchNotes: input.researchNotes?.trim(),
      activities: [initialActivity],
      potentialDuplicates: duplicateMatches.length > 0 ? duplicateMatches : undefined,
    };

    setProspects((prev) => [newProspect, ...prev]);
    return { prospect: newProspect, duplicateMatches };
  };

  // Update existing prospect
  const updateProspect = (id: string, updates: Partial<Prospect>) => {
    setProspects((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          ...updates,
        };
      })
    );
  };

  // Verify Prospect (Manual verification workflow)
  const verifyProspect = (
    id: string,
    decision: 'Verified' | 'Rejected' | 'Correction Requested',
    notes?: string
  ) => {
    const timestamp = getFormattedISTNow();

    setProspects((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;

        let newStatus: ProspectStatus = 'Under Review';
        if (decision === 'Verified') newStatus = 'Verified';
        if (decision === 'Rejected') newStatus = 'Rejected';
        if (decision === 'Correction Requested') newStatus = 'Under Review';

        const newActivity: ProspectActivity = {
          id: `act-${p.id}-${Date.now()}`,
          prospectId: p.id,
          activityType: 'Verification Updated',
          summary: `Verification: ${decision} by ${mockUser.name}`,
          detailedNotes: notes || `Record reviewed under corporate governance protocol.`,
          author: currentActor,
          timestamp,
        };

        return {
          ...p,
          verificationStatus: newStatus,
          verificationInfo: {
            verifiedBy: mockUser.name,
            verifiedByRole: mockUser.title,
            verifiedAt: timestamp,
            notes,
            decision,
          },
          activities: [newActivity, ...p.activities],
        };
      })
    );
  };

  // Convert Prospect to Lead (Mandatory Core Integration with LeadContext)
  const convertProspectToLead = (input: ConvertToLeadInput): { success: boolean; lead?: Lead; error?: string } => {
    const prospect = prospects.find((p) => p.id === input.prospectId);
    if (!prospect) {
      return { success: false, error: 'Prospect not found in session memory.' };
    }

    // Idempotency check: prevent duplicate conversion
    if (prospect.verificationStatus === 'Converted to Lead' && prospect.convertedLeadId) {
      const existingLead = leads.find((l) => l.id === prospect.convertedLeadId);
      return {
        success: true,
        lead: existingLead,
        error: 'This prospect has already been converted into a sales lead.',
      };
    }

    // Duplicate Lead check
    const duplicateMatches = checkDuplicatesForInput({
      email: prospect.contactPerson.email,
      phone: prospect.contactPerson.phone,
      website: prospect.website,
    });
    const highMatchLead = duplicateMatches.find((m) => m.matchedEntity === 'Lead' && m.severity === 'high');
    if (highMatchLead) {
      return {
        success: false,
        error: `Cannot convert: A matching Sales Lead already exists (${highMatchLead.matchedName} - ${highMatchLead.matchedWithCode}).`,
      };
    }

    const timestamp = getFormattedISTNow();
    const contactName = prospect.contactPerson.name?.trim() || `${prospect.companyName} Representative`;
    const serviceReq =
      input.serviceRequirement || prospect.serviceRequirement || 'Custom Technology Solution';
    const assignedEmpId = input.assignedEmployeeId || prospect.assignedTo.id;

    // Create lead in LeadContext
    const createdLead = addLead({
      companyName: prospect.companyName,
      contactName,
      phone: prospect.contactPerson.phone,
      email: prospect.contactPerson.email,
      alternatePhone: prospect.contactPerson.alternatePhone,
      designation: prospect.contactPerson.designation,
      serviceRequirement: serviceReq,
      source: `Data Collection (${prospect.source})`,
      status: 'New',
      priority: input.priority || 'High',
      estimatedBudgetRupees: input.estimatedBudgetRupees || prospect.estimatedBudgetRupees,
      assignedEmployeeId: assignedEmpId,
      notes: input.notes || prospect.researchNotes || `Promoted from Data Collection entry ${prospect.prospectCode}.`,
      nextFollowUpDate: input.initialFollowUpDate,
      nextFollowUpTime: input.initialFollowUpTime,
    });

    // Update prospect in ProspectContext (mark as Converted to Lead, store leadId)
    const conversionActivity: ProspectActivity = {
      id: `act-${prospect.id}-${Date.now()}`,
      prospectId: prospect.id,
      activityType: 'Converted',
      summary: `Successfully promoted into active Sales Lead (${createdLead.leadCode})`,
      detailedNotes: `Converted by ${mockUser.name}. Linked to Lead ID ${createdLead.id}.`,
      author: currentActor,
      timestamp,
    };

    setProspects((prev) =>
      prev.map((p) => {
        if (p.id !== input.prospectId) return p;
        return {
          ...p,
          verificationStatus: 'Converted to Lead' as const,
          convertedLeadId: createdLead.id,
          convertedLeadCode: createdLead.leadCode,
          convertedAt: timestamp,
          activities: [conversionActivity, ...p.activities],
        };
      })
    );

    return {
      success: true,
      lead: createdLead,
    };
  };

  // Bulk import parsed CSV records
  const importProspects = (rows: ParsedProspectRow[], sourceTag?: string) => {
    const timestamp = getFormattedISTNow();
    let importedCount = 0;
    let duplicateCount = 0;

    const newProspects: Prospect[] = [];

    rows.forEach((row, i) => {
      const num = prospects.length + newProspects.length + 201;
      const newId = `prospect-${num}`;
      const newCode = `PRSP-2026-0${num}`;

      // Check duplicates
      const matches = checkDuplicatesForInput({
        email: row.email,
        phone: row.phone,
        website: row.website,
        companyName: row.companyName,
      });

      if (matches.length > 0) duplicateCount++;

      const initialStatus: ProspectStatus =
        matches.some((m) => m.severity === 'high') ? 'Potential Duplicate' : 'Collected';

      const p: Prospect = {
        id: newId,
        prospectCode: newCode,
        companyName: row.companyName,
        contactPerson: {
          name: row.contactName,
          phone: row.phone,
          email: row.email,
        },
        website: row.website,
        industry: row.industry,
        location: row.location || 'India',
        source: sourceTag || 'CSV Bulk Import',
        serviceRequirement: row.serviceRequirement,
        estimatedBudgetRupees: row.estimatedBudgetRupees,
        verificationStatus: initialStatus,
        assignedTo: currentActor,
        collectedBy: currentActor,
        collectionDate: timestamp,
        isAddedToday: true,
        researchNotes: row.notes,
        activities: [
          {
            id: `act-${newId}-1`,
            prospectId: newId,
            activityType: 'Imported',
            summary: `Imported via CSV by ${mockUser.name}`,
            author: currentActor,
            timestamp,
          },
        ],
        potentialDuplicates: matches.length > 0 ? matches : undefined,
      };

      newProspects.push(p);
      importedCount++;
    });

    setProspects((prev) => [...newProspects, ...prev]);
    return { importedCount, duplicateCount };
  };

  const getProspectById = (id: string): Prospect | undefined => {
    return prospects.find((p) => p.id === id || p.prospectCode.toLowerCase() === id.toLowerCase());
  };

  // Live KPI calculation from in-memory records
  const kpis: ProspectKpiMetrics = useMemo(() => {
    return {
      totalProspects: prospects.length,
      pendingReview: prospects.filter((p) => p.verificationStatus === 'Collected' || p.verificationStatus === 'Under Review').length,
      verifiedProspects: prospects.filter((p) => p.verificationStatus === 'Verified').length,
      convertedLeads: prospects.filter((p) => p.verificationStatus === 'Converted to Lead').length,
      duplicateReviewCount: prospects.filter(
        (p) => p.verificationStatus === 'Potential Duplicate' || (p.potentialDuplicates && p.potentialDuplicates.length > 0)
      ).length,
      prospectsAddedToday: prospects.filter((p) => p.isAddedToday).length,
    };
  }, [prospects]);

  // Employee collection tracking summaries
  const employeeSummaries: EmployeeCollectionSummary[] = useMemo(() => {
    return SALES_TEAM_MEMBERS.map((member) => {
      const memberProspects = prospects.filter((p) => p.collectedBy.name === member.name || p.assignedTo.name === member.name);
      const collectedToday = memberProspects.filter((p) => p.isAddedToday).length;
      const pendingReview = memberProspects.filter((p) => p.verificationStatus === 'Collected' || p.verificationStatus === 'Under Review').length;
      const verifiedCount = memberProspects.filter((p) => p.verificationStatus === 'Verified').length;
      const convertedCount = memberProspects.filter((p) => p.verificationStatus === 'Converted to Lead').length;
      const correctionsRequired = memberProspects.filter((p) => p.verificationStatus === 'Potential Duplicate').length;

      const latestActivityTime = memberProspects[0]?.collectionDate;

      return {
        employee: member,
        totalCollected: memberProspects.length,
        collectedToday,
        pendingReview,
        verifiedCount,
        convertedCount,
        correctionsRequired,
        latestActivityTime,
      };
    });
  }, [prospects]);

  return (
    <ProspectContext.Provider
      value={{
        prospects,
        kpis,
        employeeSummaries,
        filterState,
        setFilterState,
        resetFilters,
        addProspect,
        updateProspect,
        verifyProspect,
        convertProspectToLead,
        importProspects,
        getProspectById,
        checkDuplicatesForInput,
      }}
    >
      {children}
    </ProspectContext.Provider>
  );
}

export function useProspects() {
  const context = useContext(ProspectContext);
  if (!context) {
    throw new Error('useProspects must be used within a ProspectProvider');
  }
  return context;
}
