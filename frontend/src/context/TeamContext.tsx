'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import {
  Employee,
  Team,
  TeamKpiMetrics,
  TeamFilterState,
  CreateTeamInput,
  UpdateTeamInput,
  Department,
  DEPARTMENTS,
} from '@/types/team';
import { INITIAL_EMPLOYEES, INITIAL_TEAMS } from '@/mocks/team';
import { useLeads } from './LeadContext';
import { useProspects } from './ProspectContext';
import { useClients } from './ClientContext';
import { useDeals } from './DealContext';
import { useRolePreview } from './RolePreviewContext';

export interface EmployeeWorkStats {
  assignedLeadsCount: number;
  collectedProspectsCount: number;
  assignedDealsCount: number;
  wonDealsCount: number;
  assignedClientsCount: number;
}

interface TeamContextType {
  employees: Employee[];
  teams: Team[];
  kpis: TeamKpiMetrics;
  filterState: TeamFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<TeamFilterState>>;
  resetFilters: () => void;
  getEmployeeById: (id: string) => Employee | undefined;
  getTeamById: (id: string) => Team | undefined;
  createTeam: (input: CreateTeamInput) => Team;
  updateTeam: (teamId: string, updates: UpdateTeamInput) => void;
  addEmployeeToTeam: (teamId: string, employeeId: string) => void;
  removeEmployeeFromTeam: (teamId: string, employeeId: string) => void;
  transferEmployeeTeam: (fromTeamId: string, toTeamId: string, employeeId: string) => void;
  assignTeamLead: (teamId: string, employeeId: string) => void;
  getEmployeeWorkStats: (employeeId: string) => EmployeeWorkStats;
}

const DEFAULT_FILTER_STATE: TeamFilterState = {
  searchQuery: '',
  department: 'All',
  teamId: 'All',
  status: 'All',
  reportingManagerId: 'All',
};

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const [employees, setEmployees] = useState<Employee[]>(INITIAL_EMPLOYEES);
  const [teams, setTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [filterState, setFilterState] = useState<TeamFilterState>(DEFAULT_FILTER_STATE);

  const { leads } = useLeads();
  const { prospects } = useProspects();
  const { clients } = useClients();
  const { deals } = useDeals();

  const resetFilters = () => {
    setFilterState(DEFAULT_FILTER_STATE);
  };

  const getEmployeeById = (id: string): Employee | undefined => {
    return employees.find(
      (e) => e.id.toLowerCase() === id.toLowerCase() || e.employeeCode.toLowerCase() === id.toLowerCase()
    );
  };

  const getTeamById = (id: string): Team | undefined => {
    return teams.find((t) => t.id === id);
  };

  // Create Team
  const createTeam = (input: CreateTeamInput): Team => {
    const teamId = `team-${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const leadEmp = employees.find((e) => e.id === input.leadEmployeeId);

    const initialMembers = Array.from(
      new Set([input.leadEmployeeId, ...(input.memberEmployeeIds || [])])
    );

    const newTeam: Team = {
      id: teamId,
      name: input.name.trim(),
      department: input.department,
      leadEmployeeId: input.leadEmployeeId,
      leadEmployeeName: leadEmp ? leadEmp.fullName : 'Team Lead',
      description: input.description.trim(),
      responsibilities: input.responsibilities || [
        `Deliver high quality ${input.department} projects`,
        'Coordinate team responsibilities and internal sprint delivery',
      ],
      memberEmployeeIds: initialMembers,
      createdAt: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    };

    setTeams((prev) => [...prev, newTeam]);

    // Update employees teamIds
    setEmployees((prev) =>
      prev.map((emp) => {
        if (initialMembers.includes(emp.id) && !emp.teamIds.includes(teamId)) {
          return { ...emp, teamIds: [...emp.teamIds, teamId] };
        }
        return emp;
      })
    );

    return newTeam;
  };

  // Update Team
  const updateTeam = (teamId: string, updates: UpdateTeamInput) => {
    const leadEmp = updates.leadEmployeeId
      ? employees.find((e) => e.id === updates.leadEmployeeId)
      : undefined;

    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          ...updates,
          leadEmployeeName: leadEmp ? leadEmp.fullName : t.leadEmployeeName,
        };
      })
    );

    // If team lead changed, make sure new lead is a member
    if (updates.leadEmployeeId) {
      addEmployeeToTeam(teamId, updates.leadEmployeeId);
    }
  };

  // Add Employee to Team
  const addEmployeeToTeam = (teamId: string, employeeId: string) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        if (t.memberEmployeeIds.includes(employeeId)) return t;
        return {
          ...t,
          memberEmployeeIds: [...t.memberEmployeeIds, employeeId],
        };
      })
    );

    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        if (emp.teamIds.includes(teamId)) return emp;
        return { ...emp, teamIds: [...emp.teamIds, teamId] };
      })
    );
  };

  // Remove Employee from Team
  const removeEmployeeFromTeam = (teamId: string, employeeId: string) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          memberEmployeeIds: t.memberEmployeeIds.filter((id) => id !== employeeId),
        };
      })
    );

    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        return {
          ...emp,
          teamIds: emp.teamIds.filter((id) => id !== teamId),
        };
      })
    );
  };

  // Transfer Employee between Teams
  const transferEmployeeTeam = (fromTeamId: string, toTeamId: string, employeeId: string) => {
    removeEmployeeFromTeam(fromTeamId, employeeId);
    addEmployeeToTeam(toTeamId, employeeId);
  };

  // Assign Team Lead
  const assignTeamLead = (teamId: string, employeeId: string) => {
    const leadEmp = employees.find((e) => e.id === employeeId);
    if (!leadEmp) return;

    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        const updatedMembers = t.memberEmployeeIds.includes(employeeId)
          ? t.memberEmployeeIds
          : [...t.memberEmployeeIds, employeeId];

        return {
          ...t,
          leadEmployeeId: employeeId,
          leadEmployeeName: leadEmp.fullName,
          memberEmployeeIds: updatedMembers,
        };
      })
    );

    // Ensure employee has teamId
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id !== employeeId) return emp;
        if (emp.teamIds.includes(teamId)) return emp;
        return { ...emp, teamIds: [...emp.teamIds, teamId] };
      })
    );
  };

  // Derive Work Stats for an individual employee across connected CRM modules
  const getEmployeeWorkStats = (employeeId: string): EmployeeWorkStats => {
    const empLeads = leads.filter(
      (l) => l.assignedTo && l.assignedTo.id === employeeId
    );
    const empProspects = prospects.filter(
      (p) =>
        (p.collectedBy && p.collectedBy.id === employeeId) ||
        (p.assignedTo && p.assignedTo.id === employeeId)
    );
    const empDeals = deals.filter(
      (d) => d.salesOwner && d.salesOwner.id === employeeId
    );
    const wonDeals = empDeals.filter((d) => d.stage === 'Won');
    const empClients = clients.filter(
      (c) => c.accountManager && c.accountManager.id === employeeId
    );

    return {
      assignedLeadsCount: empLeads.length,
      collectedProspectsCount: empProspects.length,
      assignedDealsCount: empDeals.length,
      wonDealsCount: wonDeals.length,
      assignedClientsCount: empClients.length,
    };
  };

  // KPI calculations
  const kpis = useMemo<TeamKpiMetrics>(() => {
    const totalEmployees = employees.length;
    const activeEmployees = employees.filter((e) => e.status !== 'On Leave').length;
    const totalTeams = teams.length;
    const totalDepartments = DEPARTMENTS.length;

    // Derived operational activity counts from connected state
    const leadsUpdatedCount = leads.reduce((sum, l) => sum + (l.activities?.length || 0), 0);
    const dealsUpdatedCount = deals.reduce((sum, d) => sum + (d.timeline?.length || 0), 0);
    const clientsUpdatedCount = clients.reduce((sum, c) => sum + (c.activities?.length || 0), 0);

    const teamActivitiesTodayCount = leadsUpdatedCount + dealsUpdatedCount + clientsUpdatedCount;
    // Current active assigned work deliverables across teams
    const assignedTasksCount = leads.length + deals.filter(d => d.stage !== 'Lost').length;

    return {
      totalEmployees,
      activeEmployees,
      totalTeams,
      totalDepartments,
      assignedTasksCount,
      teamActivitiesTodayCount,
    };
  }, [employees, teams, leads, deals, clients]);

  return (
    <TeamContext.Provider
      value={{
        employees,
        teams,
        kpis,
        filterState,
        setFilterState,
        resetFilters,
        getEmployeeById,
        getTeamById,
        createTeam,
        updateTeam,
        addEmployeeToTeam,
        removeEmployeeFromTeam,
        transferEmployeeTeam,
        assignTeamLead,
        getEmployeeWorkStats,
      }}
    >
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const context = useContext(TeamContext);
  if (!context) {
    throw new Error('useTeam must be used within a TeamProvider');
  }
  return context;
}
