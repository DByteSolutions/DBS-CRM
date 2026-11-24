'use client';

/**
 * Dream Byte Solutions — Project Management Context & State Store
 * Phase 2 — Step 2.9 Complete Project Management Frontend UI
 */

import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import {
  Project,
  ProjectStatus,
  ProjectMember,
  ProjectMilestone,
  ProjectActivity,
  ProjectKpis,
  ProjectFilterState,
  CreateProjectInput,
  UpdateProjectInput,
  AddMilestoneInput,
  UpdateMilestoneInput,
  ProjectMemberRole,
} from '@/types/projects';
import { INITIAL_PROJECTS } from '@/mocks/projects';
import {
  calculateMilestoneProgress,
  calculateProjectProgress,
  deriveProjectHealth,
  computeProjectKpis,
  filterProjects,
  getRuntimeTodayIST,
} from '@/lib/projectSelectors';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useClients } from '@/context/ClientContext';
import { useDeals } from '@/context/DealContext';
import { useTeam } from '@/context/TeamContext';

interface ProjectContextType {
  projects: Project[];
  filteredProjects: Project[];
  kpis: ProjectKpis;
  filters: ProjectFilterState;
  setFilters: React.Dispatch<React.SetStateAction<ProjectFilterState>>;
  resetFilters: () => void;
  createProject: (input: CreateProjectInput) => Project;
  updateProject: (id: string, input: UpdateProjectInput) => void;
  changeProjectStatus: (
    id: string,
    newStatus: ProjectStatus,
    notes?: string
  ) => { success: boolean; warning?: string };
  assignProjectManager: (projectId: string, employeeId: string, employeeName: string) => void;
  addProjectMember: (
    projectId: string,
    member: {
      employeeId: string;
      name: string;
      projectRole: ProjectMemberRole;
      allocatedHoursPerWeek?: number;
    }
  ) => void;
  removeProjectMember: (projectId: string, employeeId: string, reason?: string) => void;
  addMilestone: (projectId: string, input: AddMilestoneInput) => void;
  updateMilestone: (
    projectId: string,
    milestoneId: string,
    input: UpdateMilestoneInput
  ) => { success: boolean; error?: string; pendingDeliverables?: string[] };
  toggleDeliverable: (projectId: string, milestoneId: string, deliverableId: string) => void;
  addDeliverable: (
    projectId: string,
    milestoneId: string,
    title: string,
    responsibleEmployeeId?: string
  ) => void;
  getProjectById: (id: string) => Project | undefined;
  getProjectsForClient: (clientId: string) => Project[];
  getProjectsForEmployee: (employeeId: string) => Project[];
  getProjectsForDeal: (dealId: string) => Project[];
  canEditProject: (project: Project) => boolean;
  canViewBudget: boolean;
}

const DEFAULT_FILTERS: ProjectFilterState = {
  search: '',
  status: 'All',
  managerId: 'All',
  teamId: 'All',
  clientId: 'All',
  priority: 'All',
  health: 'All',
  tabScope: 'all',
  viewMode: 'card',
};

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRolePreview();
  const { clients } = useClients();
  const { deals } = useDeals();
  const { employees, teams } = useTeam();

  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [filters, setFilters] = useState<ProjectFilterState>(DEFAULT_FILTERS);

  // Determine current active preview employee identity
  const currentActor = useMemo(() => {
    switch (role) {
      case 'SUPER_ADMIN':
        return { id: 'emp-aditya', name: 'Aditya Sharma', email: 'aditya.sharma@dreambyte.in' };
      case 'PROJECT_MANAGER':
        return { id: 'emp-rohan', name: 'Rohan Mehta', email: 'rohan.mehta@dreambyte.in' };
      case 'EMPLOYEE':
        return { id: 'emp-rahul', name: 'Rahul Sen', email: 'rahul.sen@dreambyte.in' };
      case 'SALES_MANAGER':
        return { id: 'emp-priya', name: 'Priya Verma', email: 'priya.verma@dreambyte.in' };
      case 'FINANCE':
        return { id: 'emp-finance', name: 'Finance Lead', email: 'finance@dreambyte.in' };
      case 'HR':
        return { id: 'emp-hr', name: 'HR Operations', email: 'hr@dreambyte.in' };
      default:
        return { id: 'emp-aditya', name: 'Aditya Sharma', email: 'aditya.sharma@dreambyte.in' };
    }
  }, [role]);

  // Permission checks based on authorization matrix
  const canViewBudget = useMemo(() => {
    return ['SUPER_ADMIN', 'FINANCE', 'PROJECT_MANAGER', 'SALES_MANAGER'].includes(role);
  }, [role]);

  const canEditProject = useCallback(
    (project: Project): boolean => {
      if (role === 'SUPER_ADMIN') return true;
      if (role === 'PROJECT_MANAGER') {
        return project.projectManagerId === currentActor.id;
      }
      return false;
    },
    [role, currentActor]
  );

  // Recalculates milestone progress, overall progress, and health for a project
  const recalculateProjectMetrics = useCallback((prj: Project): Project => {
    const updatedMilestones = prj.milestones.map((m) => ({
      ...m,
      completionPercentage: calculateMilestoneProgress(m),
    }));

    const progress = calculateProjectProgress(updatedMilestones);
    const { health, reason } = deriveProjectHealth(
      prj.status,
      prj.targetDeadline,
      updatedMilestones
    );

    return {
      ...prj,
      milestones: updatedMilestones,
      progressPercentage: progress,
      health,
      healthReason: reason,
      updatedAt: new Date().toISOString(),
    };
  }, []);

  // Filtered projects according to role preview & active filter state
  const visibleProjects = useMemo(() => {
    if (role === 'HR') {
      // HR has no general access to project delivery records by default
      return [];
    }
    if (role === 'EMPLOYEE') {
      // Employees view projects assigned to them or where they are members
      return projects.filter(
        (p) =>
          p.projectManagerId === currentActor.id ||
          p.members.some(
            (m) => m.employeeId === currentActor.id && m.membershipStatus !== 'Removed'
          )
      );
    }
    return projects;
  }, [projects, role, currentActor]);

  const filteredProjects = useMemo(() => {
    return filterProjects(visibleProjects, filters, currentActor.id, undefined);
  }, [visibleProjects, filters, currentActor.id]);

  const kpis = useMemo(() => {
    return computeProjectKpis(visibleProjects);
  }, [visibleProjects]);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  // Actions
  const createProject = useCallback(
    (input: CreateProjectInput): Project => {
      const client = clients.find((c) => c.id === input.clientId);
      const manager = employees.find((e) => e.id === input.projectManagerId);
      const team = teams.find((t) => t.id === input.assignedTeamId);
      const deal = input.originatingDealId
        ? deals.find((d) => d.id === input.originatingDealId)
        : undefined;

      const newId = `prj-${Date.now().toString().slice(-4)}`;
      const seqNumber = String(projects.length + 1).padStart(3, '0');
      const projectCode = `PRJ-2026-${seqNumber}`;

      const initialMembers: ProjectMember[] = [];
      // Always add manager as first member
      if (manager) {
        initialMembers.push({
          employeeId: manager.id,
          name: manager.fullName,
          email: manager.workEmail,
          projectRole: 'Project Manager',
          allocatedHoursPerWeek: 15,
          assignedAt: input.startDate,
          department: manager.department,
        });
      }

      // Add selected additional members
      if (input.initialMemberIds) {
        for (const empId of input.initialMemberIds) {
          if (empId === input.projectManagerId) continue;
          const emp = employees.find((e) => e.id === empId);
          if (emp) {
            initialMembers.push({
              employeeId: emp.id,
              name: emp.fullName,
              email: emp.workEmail,
              projectRole: 'Full Stack Developer',
              allocatedHoursPerWeek: 25,
              assignedAt: input.startDate,
              department: emp.department,
            });
          }
        }
      }

      const initialActivity: ProjectActivity = {
        id: `act-${newId}-created`,
        projectId: newId,
        actorId: currentActor.id,
        actorName: currentActor.name,
        activityType: 'Project Created',
        timestamp: `${new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}, 10:00 AM IST`,
        notes: `Created project for ${client?.companyName || 'Client'}.`,
      };

      const newProject: Project = {
        id: newId,
        projectCode,
        name: input.name,
        description: input.description,
        clientId: input.clientId,
        clientCode: client?.clientCode,
        clientName: client?.companyName || 'Corporate Client',
        originatingDealId: deal?.id,
        originatingDealCode: deal?.dealCode,
        originatingDealTitle: deal?.title,
        projectManagerId: input.projectManagerId,
        projectManagerName: manager ? manager.fullName : 'Assigned Manager',
        assignedTeamId: input.assignedTeamId,
        assignedTeamName: team?.name,
        serviceCategory: input.serviceCategory,
        status: 'Planned',
        priority: input.priority || 'Medium',
        startDate: input.startDate,
        targetDeadline: input.targetDeadline,
        budgetRupees: input.budgetRupees || 0,
        members: initialMembers,
        milestones: [],
        documents: [],
        activities: [initialActivity],
        progressPercentage: 0,
        health: 'On Track',
        healthReason: 'Newly created project scheduled for kickoff',
        chatConversationId: `chat-${newId}`,
        createdBy: currentActor.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setProjects((prev) => [newProject, ...prev]);
      return newProject;
    },
    [clients, employees, teams, deals, projects.length, currentActor]
  );

  const updateProject = useCallback(
    (id: string, input: UpdateProjectInput) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;

          const manager = input.projectManagerId
            ? employees.find((e) => e.id === input.projectManagerId)
            : undefined;
          const team = input.assignedTeamId
            ? teams.find((t) => t.id === input.assignedTeamId)
            : undefined;

          const updated: Project = {
            ...p,
            name: input.name ?? p.name,
            description: input.description ?? p.description,
            projectManagerId: input.projectManagerId ?? p.projectManagerId,
            projectManagerName: manager ? manager.fullName : p.projectManagerName,
            assignedTeamId: input.assignedTeamId ?? p.assignedTeamId,
            assignedTeamName: team ? team.name : p.assignedTeamName,
            serviceCategory: input.serviceCategory ?? p.serviceCategory,
            priority: input.priority ?? p.priority,
            startDate: input.startDate ?? p.startDate,
            targetDeadline: input.targetDeadline ?? p.targetDeadline,
            budgetRupees: input.budgetRupees ?? p.budgetRupees,
            activities: [
              {
                id: `act-${id}-update-${Date.now()}`,
                projectId: id,
                actorId: currentActor.id,
                actorName: currentActor.name,
                activityType: 'Project Created',
                timestamp: `${new Date().toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}, ${new Date().toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })} IST`,
                notes: 'Updated project configuration details.',
              },
              ...p.activities,
            ],
          };

          return recalculateProjectMetrics(updated);
        })
      );
    },
    [employees, teams, currentActor, recalculateProjectMetrics]
  );

  const changeProjectStatus = useCallback(
    (
      id: string,
      newStatus: ProjectStatus,
      notes?: string
    ): { success: boolean; warning?: string } => {
      const prj = projects.find((p) => p.id === id);
      if (!prj) return { success: false };

      let warning: string | undefined;

      if (newStatus === 'Completed') {
        const incompleteMilestones = prj.milestones.filter((m) => m.status !== 'Completed');
        if (incompleteMilestones.length > 0) {
          warning = `Note: Project has ${incompleteMilestones.length} incomplete milestone(s). Marking as Completed anyway.`;
        }
      }

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${id}-status-${Date.now()}`,
              projectId: id,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: newStatus === 'Completed' ? 'Project Completed' : 'Status Changed',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, ${new Date().toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })} IST`,
              notes: notes || `Project status changed from ${p.status} to ${newStatus}.`,
              previousValue: p.status,
              newValue: newStatus,
            },
            ...p.activities,
          ];

          const updated: Project = {
            ...p,
            status: newStatus,
            actualCompletionDate:
              newStatus === 'Completed' ? getRuntimeTodayIST() : p.actualCompletionDate,
            activities: updatedActivities,
          };

          return recalculateProjectMetrics(updated);
        })
      );

      return { success: true, warning };
    },
    [projects, currentActor, recalculateProjectMetrics]
  );

  const assignProjectManager = useCallback(
    (projectId: string, employeeId: string, employeeName: string) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-pm-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: 'Manager Assigned',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, 11:00 AM IST`,
              notes: `Project Manager reassigned to ${employeeName}.`,
              previousValue: p.projectManagerName,
              newValue: employeeName,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            projectManagerId: employeeId,
            projectManagerName: employeeName,
            activities: updatedActivities,
          });
        })
      );
    },
    [currentActor, recalculateProjectMetrics]
  );

  const addProjectMember = useCallback(
    (
      projectId: string,
      member: {
        employeeId: string;
        name: string;
        projectRole: ProjectMemberRole;
        allocatedHoursPerWeek?: number;
      }
    ) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          // Prevent duplicate employee addition
          const existing = p.members.find((m) => m.employeeId === member.employeeId);
          let newMembers = [...p.members];
          if (existing) {
            newMembers = newMembers.map((m) =>
              m.employeeId === member.employeeId
                ? {
                    ...m,
                    membershipStatus: 'Active',
                    projectRole: member.projectRole,
                    allocatedHoursPerWeek: member.allocatedHoursPerWeek ?? m.allocatedHoursPerWeek,
                  }
                : m
            );
          } else {
            newMembers.push({
              employeeId: member.employeeId,
              name: member.name,
              projectRole: member.projectRole,
              allocatedHoursPerWeek: member.allocatedHoursPerWeek || 20,
              assignedAt: getRuntimeTodayIST(),
            });
          }

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-mbr-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: 'Member Added',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, 11:30 AM IST`,
              notes: `Added ${member.name} as ${member.projectRole}.`,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            members: newMembers,
            activities: updatedActivities,
          });
        })
      );
    },
    [currentActor, recalculateProjectMetrics]
  );

  const removeProjectMember = useCallback(
    (projectId: string, employeeId: string, reason?: string) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          const targetMember = p.members.find((m) => m.employeeId === employeeId);
          if (!targetMember) return p;

          const updatedMembers = p.members.filter((m) => m.employeeId !== employeeId);

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-rem-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: 'Member Removed',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, 02:00 PM IST`,
              notes: reason || `Removed ${targetMember.name} from project team.`,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            members: updatedMembers,
            activities: updatedActivities,
          });
        })
      );
    },
    [currentActor, recalculateProjectMetrics]
  );

  const addMilestone = useCallback(
    (projectId: string, input: AddMilestoneInput) => {
      const owner = employees.find((e) => e.id === input.assignedOwnerId);
      const ownerName = owner ? owner.fullName : 'Assigned Owner';

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          const msId = `ms-${projectId}-${Date.now().toString().slice(-4)}`;
          const msCode = `MS-${String(p.milestones.length + 1).padStart(3, '0')}`;

          const initialDeliverables = (input.deliverables || []).map((title, idx) => ({
            id: `del-${msId}-${idx + 1}`,
            title,
            isCompleted: false,
            responsibleEmployeeId: input.assignedOwnerId,
            responsibleEmployeeName: ownerName,
            updatedAt: new Date().toISOString(),
          }));

          const newMilestone: ProjectMilestone = {
            id: msId,
            projectId,
            milestoneCode: msCode,
            title: input.title,
            description: input.description,
            assignedOwnerId: input.assignedOwnerId,
            assignedOwnerName: ownerName,
            targetDate: input.targetDate,
            status: 'Pending',
            completionPercentage: 0,
            deliverables: initialDeliverables,
          };

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-ms-add-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: 'Milestone Added',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, 03:00 PM IST`,
              notes: `Created milestone "${input.title}" with target date ${input.targetDate}.`,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            milestones: [...p.milestones, newMilestone],
            activities: updatedActivities,
          });
        })
      );
    },
    [employees, currentActor, recalculateProjectMetrics]
  );

  const updateMilestone = useCallback(
    (
      projectId: string,
      milestoneId: string,
      input: UpdateMilestoneInput
    ): { success: boolean; error?: string; pendingDeliverables?: string[] } => {
      const prj = projects.find((p) => p.id === projectId);
      if (!prj) return { success: false, error: 'Project not found.' };

      const targetMilestone = prj.milestones.find((m) => m.id === milestoneId);
      if (!targetMilestone) return { success: false, error: 'Milestone not found.' };

      // Deliverables validation: Prevent milestone completion when mandatory deliverables are unfinished
      // Do NOT silently mark deliverables as completed.
      if (input.status === 'Completed') {
        const pending = targetMilestone.deliverables.filter((d) => !d.isCompleted);
        if (pending.length > 0) {
          const deliverableList = pending.map((d) => `"${d.title}"`).join(', ');
          const errorMsg = `Cannot complete milestone "${targetMilestone.title}". There are ${pending.length} unfinished deliverable(s): ${deliverableList}. Please complete all required deliverables through their checklist first.`;
          return {
            success: false,
            error: errorMsg,
            pendingDeliverables: pending.map((d) => d.title),
          };
        }
      }

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          const owner = input.assignedOwnerId
            ? employees.find((e) => e.id === input.assignedOwnerId)
            : undefined;

          const updatedMilestones = p.milestones.map((m) => {
            if (m.id !== milestoneId) return m;

            const isCompleting = input.status === 'Completed';
            const isReopening =
              m.status === 'Completed' && input.status && input.status !== 'Completed';

            const updated: ProjectMilestone = {
              ...m,
              title: input.title ?? m.title,
              description: input.description ?? m.description,
              assignedOwnerId: input.assignedOwnerId ?? m.assignedOwnerId,
              assignedOwnerName: owner ? owner.fullName : m.assignedOwnerName,
              targetDate: input.targetDate ?? m.targetDate,
              status: input.status ?? m.status,
              completedAt: isCompleting
                ? getRuntimeTodayIST()
                : isReopening
                ? undefined
                : m.completedAt,
            };

            return updated;
          });

          const isStatusChanged = input.status && input.status !== targetMilestone.status;
          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-ms-upd-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: 'Milestone Updated',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, 04:00 PM IST`,
              notes: isStatusChanged
                ? `Milestone "${targetMilestone.title}" status changed from ${targetMilestone.status} to ${input.status}.`
                : `Updated milestone details for "${targetMilestone.title}".`,
              previousValue: isStatusChanged ? targetMilestone.status : undefined,
              newValue: isStatusChanged ? input.status : undefined,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            milestones: updatedMilestones,
            activities: updatedActivities,
          });
        })
      );

      return { success: true };
    },
    [projects, employees, currentActor, recalculateProjectMetrics]
  );

  const toggleDeliverable = useCallback(
    (projectId: string, milestoneId: string, deliverableId: string) => {
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          let toggledTitle = '';
          let isNowCompleted = false;

          const updatedMilestones = p.milestones.map((m) => {
            if (m.id !== milestoneId) return m;

            const updatedDeliverables = m.deliverables.map((del) => {
              if (del.id !== deliverableId) return del;

              toggledTitle = del.title;
              isNowCompleted = !del.isCompleted;

              return {
                ...del,
                isCompleted: !del.isCompleted,
                completedAt: !del.isCompleted ? getRuntimeTodayIST() : undefined,
                updatedAt: new Date().toISOString(),
              };
            });

            // Automatically check if all deliverables completed for milestone
            const allComplete =
              updatedDeliverables.length > 0 &&
              updatedDeliverables.every((d) => d.isCompleted);

            return {
              ...m,
              deliverables: updatedDeliverables,
              status: (allComplete
                ? 'Completed'
                : m.status === 'Completed'
                ? 'In Progress'
                : m.status) as any,
              completedAt: allComplete ? getRuntimeTodayIST() : undefined,
            };
          });

          const updatedActivities: ProjectActivity[] = [
            {
              id: `act-${projectId}-del-${Date.now()}`,
              projectId,
              actorId: currentActor.id,
              actorName: currentActor.name,
              activityType: isNowCompleted ? 'Deliverable Completed' : 'Deliverable Reopened',
              timestamp: `${new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}, ${new Date().toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })} IST`,
              notes: `${isNowCompleted ? 'Completed' : 'Reopened'} deliverable "${toggledTitle}".`,
            },
            ...p.activities,
          ];

          return recalculateProjectMetrics({
            ...p,
            milestones: updatedMilestones,
            activities: updatedActivities,
          });
        })
      );
    },
    [currentActor, recalculateProjectMetrics]
  );

  const addDeliverable = useCallback(
    (
      projectId: string,
      milestoneId: string,
      title: string,
      responsibleEmployeeId?: string
    ) => {
      const respEmp = responsibleEmployeeId
        ? employees.find((e) => e.id === responsibleEmployeeId)
        : undefined;

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;

          const updatedMilestones = p.milestones.map((m) => {
            if (m.id !== milestoneId) return m;

            const newDel = {
              id: `del-${milestoneId}-${Date.now().toString().slice(-4)}`,
              title,
              isCompleted: false,
              responsibleEmployeeId: responsibleEmployeeId || m.assignedOwnerId,
              responsibleEmployeeName: respEmp
                ? respEmp.fullName
                : m.assignedOwnerName,
              updatedAt: new Date().toISOString(),
            };

            return {
              ...m,
              deliverables: [...m.deliverables, newDel],
            };
          });

          return recalculateProjectMetrics({
            ...p,
            milestones: updatedMilestones,
          });
        })
      );
    },
    [employees, recalculateProjectMetrics]
  );

  const getProjectById = useCallback(
    (id: string): Project | undefined => {
      return projects.find((p) => p.id === id);
    },
    [projects]
  );

  const getProjectsForClient = useCallback(
    (clientId: string): Project[] => {
      return projects.filter((p) => p.clientId === clientId);
    },
    [projects]
  );

  const getProjectsForEmployee = useCallback(
    (employeeId: string): Project[] => {
      return projects.filter(
        (p) =>
          p.projectManagerId === employeeId ||
          p.members.some((m) => m.employeeId === employeeId && m.membershipStatus !== 'Removed')
      );
    },
    [projects]
  );

  const getProjectsForDeal = useCallback(
    (dealId: string): Project[] => {
      return projects.filter((p) => p.originatingDealId === dealId);
    },
    [projects]
  );

  return (
    <ProjectContext.Provider
      value={{
        projects: visibleProjects,
        filteredProjects,
        kpis,
        filters,
        setFilters,
        resetFilters,
        createProject,
        updateProject,
        changeProjectStatus,
        assignProjectManager,
        addProjectMember,
        removeProjectMember,
        addMilestone,
        updateMilestone,
        toggleDeliverable,
        addDeliverable,
        getProjectById,
        getProjectsForClient,
        getProjectsForEmployee,
        getProjectsForDeal,
        canEditProject,
        canViewBudget,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjects() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProjects must be used within a ProjectProvider');
  }
  return context;
}
