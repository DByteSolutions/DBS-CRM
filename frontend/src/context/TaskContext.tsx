'use client';

import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import {
  Task,
  TaskStatus,
  TaskKpiMetrics,
  TaskFilterState,
  CreateTaskInput,
  UpdateTaskInput,
  UnifiedFollowUp,
} from '@/types/tasks';
import { INITIAL_TASKS } from '@/mocks/tasks';
import {
  isTaskOverdue,
  isTaskDueToday,
  getFormattedCurrentIST,
  buildUnifiedFollowUps,
} from '@/lib/taskSelectors';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useLeads } from '@/context/LeadContext';
import { useDeals } from '@/context/DealContext';
import { useClients } from '@/context/ClientContext';
import { useTeam } from '@/context/TeamContext';

interface TaskContextType {
  tasks: Task[];
  kpis: TaskKpiMetrics;
  filterState: TaskFilterState;
  setFilterState: React.Dispatch<React.SetStateAction<TaskFilterState>>;
  resetFilters: () => void;
  unifiedFollowUps: UnifiedFollowUp[];
  canManageTeamTasks: boolean;
  getTaskById: (id: string) => Task | undefined;
  createTask: (input: CreateTaskInput) => Task;
  updateTask: (taskId: string, updates: UpdateTaskInput) => void;
  changeTaskStatus: (taskId: string, newStatus: TaskStatus) => void;
  assignTask: (taskId: string, employeeId: string, reason?: string) => void;
  completeTask: (taskId: string) => void;
  reopenTask: (taskId: string) => void;
  addTaskComment: (taskId: string, message: string) => void;
  getTasksForEmployee: (employeeId: string) => Task[];
  getTasksForTeam: (teamId: string) => Task[];
  completeUnifiedFollowUp: (followUpId: string) => void;
}

const DEFAULT_FILTER_STATE: TaskFilterState = {
  searchQuery: '',
  status: 'All',
  priority: 'All',
  assignedEmployeeId: 'All',
  teamId: 'All',
  category: 'All',
  relatedModule: 'All',
  viewMode: 'my_tasks',
};

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export function TaskProvider({ children }: { children: React.ReactNode }) {
  const { role, mockUser } = useRolePreview();
  const { leads, completeFollowUp: completeLeadFollowUp } = useLeads();
  const { deals } = useDeals();
  const { clients } = useClients();
  const { employees, getEmployeeById } = useTeam();

  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);
  const [filterState, setFilterState] = useState<TaskFilterState>(DEFAULT_FILTER_STATE);

  // Determine manager privileges for team tasks
  const canManageTeamTasks = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER' || role === 'HR';
  }, [role]);

  // Current actor identity helper
  const getCurrentActor = useCallback(() => {
    // Map simulated role to appropriate canonical employee
    if (role === 'SALES_MANAGER') return { id: 'emp-priya', name: 'Priya Patel', role: 'Sales Manager' };
    if (role === 'PROJECT_MANAGER') return { id: 'emp-rohan', name: 'Rohan Mehta', role: 'Project Manager' };
    if (role === 'HR') return { id: 'emp-neha', name: 'Neha Kapoor', role: 'HR Lead' };
    if (role === 'FINANCE') return { id: 'emp-vikram', name: 'Vikram Malhotra', role: 'Finance Controller' };
    if (role === 'SUPER_ADMIN') return { id: 'emp-aditya', name: 'Aditya Sharma', role: 'CEO / Super Admin' };
    // EMPLOYEE default: Ananya Gupta or current mock user
    const matched = employees.find((e) => e.workEmail === mockUser.email || e.fullName === mockUser.name);
    return matched
      ? { id: matched.id, name: matched.fullName, role: matched.designation }
      : { id: 'emp-ananya', name: 'Ananya Gupta', role: 'Senior BD Executive' };
  }, [role, mockUser, employees]);

  // Reset filters
  const resetFilters = useCallback(() => {
    setFilterState(DEFAULT_FILTER_STATE);
  }, []);

  // Get task by ID
  const getTaskById = useCallback(
    (id: string) => {
      return tasks.find((t) => t.id === id || t.taskCode.toLowerCase() === id.toLowerCase());
    },
    [tasks]
  );

  // Get tasks for an employee
  const getTasksForEmployee = useCallback(
    (employeeId: string) => {
      return tasks.filter((t) => t.assignedEmployeeId === employeeId);
    },
    [tasks]
  );

  // Get tasks for a team squad
  const getTasksForTeam = useCallback(
    (teamId: string) => {
      return tasks.filter((t) => t.teamId === teamId);
    },
    [tasks]
  );

  // Create Task
  const createTask = useCallback(
    (input: CreateTaskInput): Task => {
      const actor = getCurrentActor();
      const assignedEmp = getEmployeeById(input.assignedEmployeeId);
      const assignedName = assignedEmp ? assignedEmp.fullName : input.assignedEmployeeId;

      const newId = `tsk-${Date.now().toString().slice(-4)}`;
      const taskCode = `TSK-2026-${(tasks.length + 1).toString().padStart(4, '0')}`;
      const nowFormatted = getFormattedCurrentIST();

      const newTask: Task = {
        id: newId,
        taskCode,
        title: input.title.trim(),
        description: input.description?.trim(),
        priority: input.priority,
        status: 'To Do',
        assignedEmployeeId: input.assignedEmployeeId,
        assignedEmployeeName: assignedName,
        createdByEmployeeId: actor.id,
        createdByEmployeeName: actor.name,
        teamId: input.teamId || assignedEmp?.teamIds[0],
        category: input.category || 'Internal Operation',
        dueDate: input.dueDate,
        dueTime: input.dueTime,
        startDate: input.startDate,
        reminderPreference: input.reminderPreference || 'None',
        relatedEntity: input.relatedEntity,
        comments: [],
        activities: [
          {
            id: `act-${newId}-created`,
            taskId: newId,
            actorId: actor.id,
            actorName: actor.name,
            action: 'Task Created',
            timestamp: nowFormatted,
            note: input.notes || `Created and assigned to ${assignedName}`,
          },
        ],
        createdAt: nowFormatted,
        updatedAt: nowFormatted,
      };

      setTasks((prev) => [newTask, ...prev]);
      return newTask;
    },
    [tasks.length, getCurrentActor, getEmployeeById]
  );

  // Update Task
  const updateTask = useCallback(
    (taskId: string, updates: UpdateTaskInput) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;

          const newActivities = [...t.activities];

          // Priority change event
          if (updates.priority && updates.priority !== t.priority) {
            newActivities.unshift({
              id: `act-${taskId}-prio-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Priority Changed',
              timestamp: nowFormatted,
              previousValue: t.priority,
              newValue: updates.priority,
            });
          }

          // Due date change event
          if (updates.dueDate && updates.dueDate !== t.dueDate) {
            newActivities.unshift({
              id: `act-${taskId}-date-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Due Date Modified',
              timestamp: nowFormatted,
              previousValue: t.dueDate || 'No deadline',
              newValue: updates.dueDate,
            });
          }

          // Status change event
          if (updates.status && updates.status !== t.status) {
            newActivities.unshift({
              id: `act-${taskId}-status-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: updates.status === 'Completed' ? 'Task Completed' : 'Status Changed',
              timestamp: nowFormatted,
              previousValue: t.status,
              newValue: updates.status,
            });
          }

          // Reassignment event
          let assignedName = t.assignedEmployeeName;
          if (updates.assignedEmployeeId && updates.assignedEmployeeId !== t.assignedEmployeeId) {
            const newEmp = getEmployeeById(updates.assignedEmployeeId);
            assignedName = newEmp ? newEmp.fullName : updates.assignedEmployeeId;
            newActivities.unshift({
              id: `act-${taskId}-assign-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Task Reassigned',
              timestamp: nowFormatted,
              previousValue: t.assignedEmployeeName,
              newValue: assignedName,
              note: updates.reassignmentReason,
            });
          }

          return {
            ...t,
            title: updates.title !== undefined ? updates.title.trim() : t.title,
            description: updates.description !== undefined ? updates.description.trim() : t.description,
            priority: updates.priority || t.priority,
            status: updates.status || t.status,
            assignedEmployeeId: updates.assignedEmployeeId || t.assignedEmployeeId,
            assignedEmployeeName: assignedName,
            dueDate: updates.dueDate !== undefined ? updates.dueDate : t.dueDate,
            dueTime: updates.dueTime !== undefined ? updates.dueTime : t.dueTime,
            startDate: updates.startDate !== undefined ? updates.startDate : t.startDate,
            teamId: updates.teamId !== undefined ? updates.teamId : t.teamId,
            category: updates.category || t.category,
            relatedEntity: updates.relatedEntity || t.relatedEntity,
            reminderPreference: updates.reminderPreference || t.reminderPreference,
            completedAt: updates.status === 'Completed' ? nowFormatted : updates.status ? undefined : t.completedAt,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor, getEmployeeById]
  );

  // Quick Status Change
  const changeTaskStatus = useCallback(
    (taskId: string, newStatus: TaskStatus) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId || t.status === newStatus) return t;

          const newActivities = [
            {
              id: `act-${taskId}-status-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: (newStatus === 'Completed'
                ? 'Task Completed'
                : newStatus === 'Cancelled'
                ? 'Task Cancelled'
                : 'Status Changed') as any,
              timestamp: nowFormatted,
              previousValue: t.status,
              newValue: newStatus,
            },
            ...t.activities,
          ];

          return {
            ...t,
            status: newStatus,
            completedAt: newStatus === 'Completed' ? nowFormatted : undefined,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Quick Assign / Reassign Task
  const assignTask = useCallback(
    (taskId: string, employeeId: string, reason?: string) => {
      const actor = getCurrentActor();
      const newEmp = getEmployeeById(employeeId);
      const assignedName = newEmp ? newEmp.fullName : employeeId;
      const nowFormatted = getFormattedCurrentIST();

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId || t.assignedEmployeeId === employeeId) return t;

          const newActivities = [
            {
              id: `act-${taskId}-assign-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Task Reassigned' as const,
              timestamp: nowFormatted,
              previousValue: t.assignedEmployeeName,
              newValue: assignedName,
              note: reason,
            },
            ...t.activities,
          ];

          return {
            ...t,
            assignedEmployeeId: employeeId,
            assignedEmployeeName: assignedName,
            teamId: newEmp?.teamIds[0] || t.teamId,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor, getEmployeeById]
  );

  // Complete Task
  const completeTask = useCallback(
    (taskId: string) => {
      changeTaskStatus(taskId, 'Completed');
    },
    [changeTaskStatus]
  );

  // Reopen Task
  const reopenTask = useCallback(
    (taskId: string) => {
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;

          const newActivities = [
            {
              id: `act-${taskId}-reopen-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Task Reopened' as const,
              timestamp: nowFormatted,
              previousValue: t.status,
              newValue: 'In Progress',
            },
            ...t.activities,
          ];

          return {
            ...t,
            status: 'In Progress',
            completedAt: undefined,
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Add Comment
  const addTaskComment = useCallback(
    (taskId: string, message: string) => {
      if (!message.trim()) return;
      const actor = getCurrentActor();
      const nowFormatted = getFormattedCurrentIST();
      const commentId = `comm-${taskId}-${Date.now()}`;

      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;

          const newComment = {
            id: commentId,
            taskId,
            authorId: actor.id,
            authorName: actor.name,
            authorRole: actor.role,
            message: message.trim(),
            timestamp: nowFormatted,
          };

          const newActivities = [
            {
              id: `act-${taskId}-comm-${Date.now()}`,
              taskId,
              actorId: actor.id,
              actorName: actor.name,
              action: 'Comment Added' as const,
              timestamp: nowFormatted,
              note: `Comment posted by ${actor.name}`,
            },
            ...t.activities,
          ];

          return {
            ...t,
            comments: [...t.comments, newComment],
            activities: newActivities,
            updatedAt: nowFormatted,
          };
        })
      );
    },
    [getCurrentActor]
  );

  // Unified Follow-up Completion Adapter
  const completeUnifiedFollowUp = useCallback(
    (followUpId: string) => {
      if (followUpId.startsWith('lead-')) {
        // e.g. lead-sample-lead-101-fu-101-1
        const parts = followUpId.replace('lead-', '').split('-');
        const leadId = parts.slice(0, -1).join('-');
        const actualFuId = parts[parts.length - 1];
        // Alternatively find lead containing this follow-up
        for (const l of leads) {
          const matchedFu = l.followUps?.find((fu) => followUpId.includes(fu.id));
          if (matchedFu) {
            completeLeadFollowUp(l.id, matchedFu.id);
            return;
          }
        }
        if (leadId && actualFuId) {
          completeLeadFollowUp(leadId, actualFuId);
        }
      } else if (followUpId.startsWith('task-')) {
        const taskId = followUpId.replace('task-', '');
        completeTask(taskId);
      }
    },
    [leads, completeLeadFollowUp, completeTask]
  );

  // Compute Unified Follow-ups
  const unifiedFollowUps = useMemo(() => {
    return buildUnifiedFollowUps(leads, deals, clients, tasks);
  }, [leads, deals, clients, tasks]);

  // Compute Task KPIs
  const kpis: TaskKpiMetrics = useMemo(() => {
    const actor = getCurrentActor();
    // Scope metrics by role view permissions
    const relevantTasks = role === 'EMPLOYEE'
      ? tasks.filter((t) => t.assignedEmployeeId === actor.id)
      : tasks;

    const totalTasks = relevantTasks.length;
    const completedTasks = relevantTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = relevantTasks.filter((t) => t.status === 'In Progress').length;
    const pendingTasks = relevantTasks.filter(
      (t) => t.status === 'To Do' || t.status === 'In Progress' || t.status === 'In Review'
    ).length;
    const dueToday = relevantTasks.filter((t) => isTaskDueToday(t)).length;
    const overdueTasks = relevantTasks.filter((t) => isTaskOverdue(t)).length;

    return {
      totalTasks,
      pendingTasks,
      dueToday,
      overdueTasks,
      inProgress,
      completedTasks,
    };
  }, [tasks, role, getCurrentActor]);

  return (
    <TaskContext.Provider
      value={{
        tasks,
        kpis,
        filterState,
        setFilterState,
        resetFilters,
        unifiedFollowUps,
        canManageTeamTasks,
        getTaskById,
        createTask,
        updateTask,
        changeTaskStatus,
        assignTask,
        completeTask,
        reopenTask,
        addTaskComment,
        getTasksForEmployee,
        getTasksForTeam,
        completeUnifiedFollowUp,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
}
