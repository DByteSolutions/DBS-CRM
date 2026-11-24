'use client';

import React, { useState, useMemo } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { TaskHeader } from '@/components/modules/tasks/TaskHeader';
import { TaskKpiCards } from '@/components/modules/tasks/TaskKpiCards';
import { TaskFilters } from '@/components/modules/tasks/TaskFilters';
import { TaskListView } from '@/components/modules/tasks/TaskListView';
import { TaskBoardView } from '@/components/modules/tasks/TaskBoardView';
import { FollowUpsPanel } from '@/components/modules/tasks/FollowUpsPanel';
import { TeamTasksPanel } from '@/components/modules/tasks/TeamTasksPanel';
import { TaskFormModal } from '@/components/modules/tasks/TaskFormModal';
import { useTasks } from '@/context/TaskContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { TaskViewMode, Task, TaskStatus } from '@/types/tasks';
import { isTaskOverdue, isTaskDueToday } from '@/lib/taskSelectors';

export default function TasksPage() {
  const { role, mockUser } = useRolePreview();
  const {
    tasks,
    kpis,
    filterState,
    setFilterState,
    resetFilters,
    unifiedFollowUps,
    canManageTeamTasks,
    changeTaskStatus,
    completeUnifiedFollowUp,
  } = useTasks();
  const { employees, teams } = useTeam();

  const [activeTab, setActiveTab] = useState<TaskViewMode>('my_tasks');
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [preselectedEmployeeId, setPreselectedEmployeeId] = useState<string | undefined>(undefined);

  // Identify current user canonical ID
  const currentActorId = useMemo(() => {
    if (role === 'SALES_MANAGER') return 'emp-priya';
    if (role === 'PROJECT_MANAGER') return 'emp-rohan';
    if (role === 'HR') return 'emp-neha';
    if (role === 'FINANCE') return 'emp-vikram';
    if (role === 'SUPER_ADMIN') return 'emp-aditya';
    const matched = employees.find((e) => e.workEmail === mockUser.email || e.fullName === mockUser.name);
    return matched ? matched.id : 'emp-ananya';
  }, [role, mockUser, employees]);

  // Counts for header tabs
  const myTasksCount = useMemo(() => {
    return tasks.filter((t) => t.assignedEmployeeId === currentActorId && t.status !== 'Completed').length;
  }, [tasks, currentActorId]);

  const teamTasksCount = useMemo(() => {
    return tasks.filter((t) => t.status !== 'Completed').length;
  }, [tasks]);

  const followUpsCount = useMemo(() => {
    return unifiedFollowUps.filter((fu) => !fu.isCompleted).length;
  }, [unifiedFollowUps]);

  const completedCount = useMemo(() => {
    return tasks.filter((t) => t.status === 'Completed').length;
  }, [tasks]);

  // Handle KPI card clicks for quick filtering
  const handleKpiFilterClick = (filterType: 'total' | 'pending' | 'dueToday' | 'overdue' | 'inProgress' | 'completed') => {
    switch (filterType) {
      case 'total':
        resetFilters();
        break;
      case 'pending':
        setFilterState((prev) => ({ ...prev, status: 'In Progress' }));
        break;
      case 'dueToday':
        setFilterState((prev) => ({ ...prev, status: 'Due Today' }));
        break;
      case 'overdue':
        setFilterState((prev) => ({ ...prev, status: 'Overdue' }));
        break;
      case 'inProgress':
        setFilterState((prev) => ({ ...prev, status: 'In Progress' }));
        break;
      case 'completed':
        setActiveTab('completed');
        break;
    }
  };

  // Filter tasks for active tab & filter state
  const displayedTasks = useMemo(() => {
    return tasks.filter((task) => {
      // 1. Tab-level scope
      if (activeTab === 'my_tasks') {
        if (task.assignedEmployeeId !== currentActorId) return false;
        if (task.status === 'Completed' && filterState.status !== 'Completed') return false;
      } else if (activeTab === 'completed') {
        if (task.status !== 'Completed') return false;
      }

      // 2. Search Query
      if (filterState.searchQuery.trim()) {
        const q = filterState.searchQuery.toLowerCase().trim();
        const matchesTitle = task.title.toLowerCase().includes(q);
        const matchesCode = task.taskCode.toLowerCase().includes(q);
        const matchesDesc = (task.description || '').toLowerCase().includes(q);
        const matchesAssignee = task.assignedEmployeeName.toLowerCase().includes(q);
        const matchesEntity = (task.relatedEntity?.name || '').toLowerCase().includes(q);

        if (!matchesTitle && !matchesCode && !matchesDesc && !matchesAssignee && !matchesEntity) {
          return false;
        }
      }

      // 3. Status Filter
      if (filterState.status !== 'All') {
        if (filterState.status === 'Overdue') {
          if (!isTaskOverdue(task)) return false;
        } else if (filterState.status === 'Due Today') {
          if (!isTaskDueToday(task)) return false;
        } else if (task.status !== filterState.status) {
          return false;
        }
      }

      // 4. Priority Filter
      if (filterState.priority !== 'All' && task.priority !== filterState.priority) {
        return false;
      }

      // 5. Assigned Employee Filter
      if (
        filterState.assignedEmployeeId !== 'All' &&
        task.assignedEmployeeId !== filterState.assignedEmployeeId
      ) {
        return false;
      }

      // 6. Category Filter
      if (filterState.category !== 'All' && task.category !== filterState.category) {
        return false;
      }

      // 7. Related Module Filter
      if (filterState.relatedModule !== 'All') {
        if (task.relatedEntity?.type !== filterState.relatedModule) return false;
      }

      return true;
    });
  }, [tasks, activeTab, currentActorId, filterState]);

  const handleOpenCreateModal = (employeeId?: string) => {
    setPreselectedEmployeeId(employeeId);
    setTaskToEdit(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (task: Task) => {
    setTaskToEdit(task);
    setIsCreateModalOpen(true);
  };

  const handleSelectEmployeeFilter = (employeeId: string) => {
    setActiveTab('my_tasks');
    setFilterState((prev) => ({ ...prev, assignedEmployeeId: employeeId }));
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Module Header & View Mode Switcher */}
        <TaskHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenCreateModal={() => handleOpenCreateModal()}
          canManageTeamTasks={canManageTeamTasks}
          myTasksCount={myTasksCount}
          teamTasksCount={teamTasksCount}
          followUpsCount={followUpsCount}
          completedCount={completedCount}
        />

        {/* Operational KPI Metric Cards */}
        <TaskKpiCards
          kpis={kpis}
          onFilterClick={handleKpiFilterClick}
        />

        {/* Main Tab Views */}
        {activeTab === 'my_tasks' && (
          <div className="space-y-4">
            <TaskFilters
              filterState={filterState}
              onFilterChange={(updates) => setFilterState((prev) => ({ ...prev, ...updates }))}
              onResetFilters={resetFilters}
              employees={employees}
            />

            {viewMode === 'list' ? (
              <TaskListView
                tasks={displayedTasks}
                onStatusChange={changeTaskStatus}
                onOpenEditModal={handleOpenEditModal}
              />
            ) : (
              <TaskBoardView
                tasks={displayedTasks}
                onStatusChange={changeTaskStatus}
                onOpenCreateModal={() => handleOpenCreateModal()}
              />
            )}
          </div>
        )}

        {activeTab === 'team_tasks' && (
          <TeamTasksPanel
            tasks={tasks}
            employees={employees}
            teams={teams}
            onSelectEmployeeFilter={handleSelectEmployeeFilter}
            onOpenCreateTaskForEmployee={(empId) => handleOpenCreateModal(empId)}
          />
        )}

        {activeTab === 'follow_ups' && (
          <FollowUpsPanel
            followUps={unifiedFollowUps}
            onCompleteFollowUp={completeUnifiedFollowUp}
          />
        )}

        {activeTab === 'completed' && (
          <div className="space-y-4">
            <TaskFilters
              filterState={filterState}
              onFilterChange={(updates) => setFilterState((prev) => ({ ...prev, ...updates }))}
              onResetFilters={resetFilters}
              employees={employees}
            />

            <TaskListView
              tasks={displayedTasks}
              onStatusChange={changeTaskStatus}
              onOpenEditModal={handleOpenEditModal}
            />
          </div>
        )}
      </div>

      {/* Task Create / Edit Modal */}
      <TaskFormModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setTaskToEdit(null);
          setPreselectedEmployeeId(undefined);
        }}
        taskToEdit={taskToEdit}
        defaultAssignedEmployeeId={preselectedEmployeeId}
      />
    </PageContainer>
  );
}
