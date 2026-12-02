'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { TasksDashboardLayout } from '@/components/modules/tasks/TasksDashboardLayout';
import { TasksTable } from '@/components/modules/tasks/TasksTable';
import { TaskCalendarView } from '@/components/modules/tasks/TaskCalendarView';
import { CreateTaskModal } from '@/components/modules/tasks/CreateTaskModal';
import { ScheduleFollowUpModal } from '@/components/modules/tasks/ScheduleFollowUpModal';
import {
  fetchTaskKpis,
  fetchTasks,
  createTask,
  updateTask,
  completeTask,
  reopenTask,
  deleteTask,
  Task,
  CreateTaskInput,
  UpdateTaskInput,
  TaskKpiMetrics,
} from '@/lib/tasksApi';
import { fetchEmployeesList } from '@/lib/leadsApi';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { X, Users, Plus, CalendarClock } from 'lucide-react';

function getTodayKolkataStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDaysKolkataStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export default function TasksPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('all');
  const [kpis, setKpis] = useState<TaskKpiMetrics>({
    totalTasks: 0,
    dueToday: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
    followUpsDue: 0,
    createdByMe: 0,
    byTaskType: {},
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isScheduleFollowUpModalOpen, setIsScheduleFollowUpModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [prefillEmployeeId, setPrefillEmployeeId] = useState<string | undefined>(undefined);
  const [rescheduleTarget, setRescheduleTarget] = useState<Task | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('16:30');
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [customSavedViews, setCustomSavedViews] = useState<Array<{
    id: string;
    name: string;
    statusFilter?: string;
    taskTypeFilter?: string;
    priorityFilter?: string;
  }>>([]);

  const [employees, setEmployees] = useState<any[]>([]);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [taskTypeFilter, setTaskTypeFilter] = useState('');
  const [relatedToFilter, setRelatedToFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [dueDateFilter, setDueDateFilter] = useState('');
  const [kpiFilter, setKpiFilter] = useState('');
  const [savedViewFilter, setSavedViewFilter] = useState('');

  // Advanced Filters Modal states
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [advDateFrom, setAdvDateFrom] = useState('');
  const [advDateTo, setAdvDateTo] = useState('');
  const [advCreatedByMe, setAdvCreatedByMe] = useState(false);
  const [advPriority, setAdvPriority] = useState('');
  const [advOverdueOnly, setAdvOverdueOnly] = useState(false);
  const [advHasReminder, setAdvHasReminder] = useState(false);
  const [advHasRecurrence, setAdvHasRecurrence] = useState(false);

  const loadKpis = useCallback(async () => {
    try {
      const response = await fetchTaskKpis(activeTab === 'my' ? 'my' : 'all');
      setKpis(response.kpis);
    } catch (error) {
      console.error('Failed to load KPIs:', error);
    }
  }, [activeTab]);

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      const todayStr = getTodayKolkataStr();
      const params: any = { page, limit: activeTab === 'calendar' ? 100 : 20 };

      switch (activeTab) {
        case 'my':
          if (user?.employee?.id) {
            params.employeeId = user.employee.id;
          }
          break;
        case 'follow-ups':
          params.taskType = 'Follow-up Call';
          break;
        case 'team':
        case 'calendar':
        case 'all':
        default:
          break;
      }

      if (searchQuery.trim()) params.searchQuery = searchQuery.trim();
      if (statusFilter) params.status = statusFilter;
      if (taskTypeFilter) params.taskType = taskTypeFilter;
      if (relatedToFilter) params.relatedEntityType = relatedToFilter;

      if (ownerFilter === 'me' && user?.employee?.id) {
        params.employeeId = user.employee.id;
      } else if (ownerFilter && ownerFilter !== 'me') {
        params.employeeId = ownerFilter;
      }

      if (dueDateFilter === 'today') {
        params.dueDateFrom = todayStr;
        params.dueDateTo = todayStr;
      } else if (dueDateFilter === 'week') {
        params.dueDateFrom = todayStr;
        params.dueDateTo = addDaysKolkataStr(7);
      } else if (dueDateFilter === 'month') {
        params.dueDateFrom = todayStr;
        params.dueDateTo = addDaysKolkataStr(30);
      } else if (dueDateFilter === 'overdue') {
        params.overdueOnly = true;
      }

      if (kpiFilter) {
        switch (kpiFilter) {
          case 'due-today':
            params.dueDateFrom = todayStr;
            params.dueDateTo = todayStr;
            break;
          case 'upcoming':
            params.dueDateFrom = addDaysKolkataStr(1);
            break;
          case 'overdue':
            params.overdueOnly = true;
            break;
          case 'completed':
            params.status = 'Completed';
            break;
          case 'follow-ups':
            params.taskType = 'Follow-up Call';
            break;
        }
      }

      if (savedViewFilter) {
        switch (savedViewFilter) {
          case 'My Open Tasks':
            params.status = 'To Do';
            if (user?.employee?.id) params.employeeId = user.employee.id;
            break;
          case 'Due Today':
            params.dueDateFrom = todayStr;
            params.dueDateTo = todayStr;
            break;
          case 'Overdue':
            params.overdueOnly = true;
            break;
          case 'Created by Me':
            if (user?.employee?.id) params.createdByEmployeeId = user.employee.id;
            break;
          case 'Completed':
            params.status = 'Completed';
            break;
        }
      }

      if (advDateFrom) params.dueDateFrom = advDateFrom;
      if (advDateTo) params.dueDateTo = advDateTo;
      if (advCreatedByMe && user?.employee?.id) params.createdByEmployeeId = user.employee.id;
      if (advPriority) params.priority = advPriority;
      if (advOverdueOnly) params.overdueOnly = true;
      if (advHasReminder) params.hasReminder = true;
      if (advHasRecurrence) params.hasRecurrence = true;

      const response = await fetchTasks(params);
      setTasks(response.tasks || []);
      setTotal(response.total ?? (response.tasks?.length || 0));
      setTotalPages(response.totalPages || 1);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    activeTab,
    user?.employee?.id,
    searchQuery,
    statusFilter,
    taskTypeFilter,
    relatedToFilter,
    ownerFilter,
    dueDateFilter,
    kpiFilter,
    savedViewFilter,
    advDateFrom,
    advDateTo,
    advCreatedByMe,
    advPriority,
    advOverdueOnly,
    advHasReminder,
    advHasRecurrence,
  ]);

  const loadEmployees = useCallback(async () => {
    try {
      const empList = await fetchEmployeesList();
      setEmployees(empList);
    } catch (error) {
      console.error('Failed to load employees:', error);
    }
  }, []);

  useEffect(() => {
    loadKpis();
    loadEmployees();
  }, [loadKpis, loadEmployees]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('');
    setTaskTypeFilter('');
    setRelatedToFilter('');
    setOwnerFilter('');
    setDueDateFilter('');
    setKpiFilter('');
    setSavedViewFilter('');
    setAdvDateFrom('');
    setAdvDateTo('');
    setAdvCreatedByMe(false);
    setAdvPriority('');
    setAdvOverdueOnly(false);
    setAdvHasReminder(false);
    setAdvHasRecurrence(false);
    setPage(1);
  };

  const handleCreateOrUpdateTask = async (input: CreateTaskInput & UpdateTaskInput) => {
    try {
      if (selectedTask) {
        await updateTask(selectedTask._id, input);
      } else {
        await createTask(input);
      }
      setIsCreateModalOpen(false);
      setSelectedTask(null);
      setPrefillEmployeeId(undefined);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to save task:', error);
    }
  };

  const handleScheduleFollowUp = async (input: CreateTaskInput) => {
    try {
      await createTask(input);
      setIsScheduleFollowUpModalOpen(false);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to schedule follow-up:', error);
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      await completeTask(taskId);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to complete task:', error);
    }
  };

  const handleReopenTask = async (taskId: string) => {
    try {
      await reopenTask(taskId);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to reopen task:', error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await deleteTask(taskId);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to delete task:', error);
    }
  };

  const handleBulkComplete = async (taskIds: string[]) => {
    try {
      await Promise.all(taskIds.map((id) => completeTask(id)));
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Bulk complete failed:', error);
    }
  };

  const handleBulkDelete = async (taskIds: string[]) => {
    if (!window.confirm(`Delete ${taskIds.length} selected task(s)?`)) return;
    try {
      await Promise.all(taskIds.map((id) => deleteTask(id)));
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Bulk delete failed:', error);
    }
  };

  const handleOpenReschedule = (task: Task) => {
    setRescheduleTarget(task);
    setRescheduleDate(task.dueDate ? task.dueDate.slice(0, 10) : getTodayKolkataStr());
    setRescheduleTime(task.dueTime || '16:30');
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleDate) return;
    try {
      await updateTask(rescheduleTarget._id, {
        dueDate: rescheduleDate,
        dueTime: rescheduleTime,
      });
      setRescheduleTarget(null);
      await Promise.all([loadTasks(), loadKpis()]);
    } catch (error) {
      console.error('Failed to reschedule task:', error);
    }
  };

  const handleTaskClick = (task: Task) => {
    router.push(`/tasks/${task._id}`);
  };

  const handleEditTask = (task: Task) => {
    setSelectedTask(task);
    setIsCreateModalOpen(true);
  };

  const handleKpiClick = (kpiType: string) => {
    if (kpiType === 'total' || kpiFilter === kpiType) {
      setKpiFilter('');
    } else {
      setKpiFilter(kpiType);
    }
    setSavedViewFilter('');
    setPage(1);
  };

  const handleTaskTypeClick = (taskType: string) => {
    setTaskTypeFilter(taskType === 'All Tasks' ? '' : taskType);
    setKpiFilter('');
    setSavedViewFilter('');
    setPage(1);
  };

  const handleSavedViewClick = (viewName: string) => {
    const custom = customSavedViews.find((v) => v.name === viewName);
    if (custom) {
      setSavedViewFilter(viewName);
      setStatusFilter(custom.statusFilter || '');
      setTaskTypeFilter(custom.taskTypeFilter || '');
      setAdvPriority(custom.priorityFilter || '');
      setKpiFilter('');
      setPage(1);
      return;
    }
    setSavedViewFilter(savedViewFilter === viewName ? '' : viewName);
    setKpiFilter('');
    setTaskTypeFilter('');
    setPage(1);
  };

  const handleSaveViewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViewName.trim()) return;
    const name = newViewName.trim();
    setCustomSavedViews((prev) => [
      ...prev,
      {
        id: `view_${Date.now()}`,
        name,
        statusFilter,
        taskTypeFilter,
        priorityFilter: advPriority,
      },
    ]);
    setSavedViewFilter(name);
    setNewViewName('');
    setIsSaveViewOpen(false);
  };

  const handleExport = async (format: string) => {
    try {
      const params: any = { page: 1, limit: 1000 };
      if (activeTab === 'my' && user?.employee?.id) params.employeeId = user.employee.id;
      if (activeTab === 'follow-ups') params.taskType = 'Follow-up Call';
      if (searchQuery) params.searchQuery = searchQuery;
      if (statusFilter) params.status = statusFilter;
      if (taskTypeFilter) params.taskType = taskTypeFilter;

      const response = await fetchTasks(params);
      const tasksToExport = response.tasks;

      if (format === 'csv' || format === 'excel') {
        const headers = ['Task Code', 'Title', 'Type', 'Status', 'Priority', 'Assigned To', 'Due Date', 'Related To'];
        const rows = tasksToExport.map((task) => [
          task.taskCode,
          task.title,
          task.taskType,
          task.status,
          task.priority,
          task.assignedToName || 'Unknown',
          new Date(task.dueDate).toLocaleDateString('en-IN'),
          task.relatedEntity ? `${task.relatedEntity.entityType}: ${task.relatedEntity.label || 'Unknown'}` : '—',
        ]);

        const csvContent = [headers, ...rows]
          .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
          .join('\n');

        const blob = new Blob([csvContent], {
          type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/vnd.ms-excel',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `tasks-export-${getTodayKolkataStr()}.${format === 'csv' ? 'csv' : 'xls'}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (format === 'pdf') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
              <title>Tasks Export</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 20px; }
                h1 { color: #1e40af; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
                th { background-color: #f3f4f6; }
              </style>
            </head>
            <body>
              <h1>Tasks Export - ${new Date().toLocaleDateString('en-IN')}</h1>
              <table>
                <thead>
                  <tr>
                    <th>Task Code</th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Assigned To</th>
                    <th>Due Date</th>
                    <th>Related To</th>
                  </tr>
                </thead>
                <tbody>
                  ${tasksToExport
                    .map(
                      (task) => `
                    <tr>
                      <td>${task.taskCode}</td>
                      <td>${task.title}</td>
                      <td>${task.taskType}</td>
                      <td>${task.status}</td>
                      <td>${task.priority}</td>
                      <td>${task.assignedToName || 'Unknown'}</td>
                      <td>${new Date(task.dueDate).toLocaleDateString('en-IN')}</td>
                      <td>${task.relatedEntity ? `${task.relatedEntity.entityType}: ${task.relatedEntity.label || 'Unknown'}` : '—'}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
              <script>window.onload = () => { window.print(); }</script>
            </body>
            </html>
          `;
          printWindow.document.write(htmlContent);
          printWindow.document.close();
        }
      }
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const handleMoreActions = (action: string) => {
    switch (action) {
      case 'refresh':
        loadTasks();
        loadKpis();
        break;
      case 'clear-filters':
        handleClearFilters();
        break;
      case 'calendar':
        setActiveTab('calendar');
        break;
      case 'reports':
        router.push('/reports');
        break;
    }
  };

  return (
    <TasksDashboardLayout
      kpis={kpis}
      activeTab={activeTab}
      activeKpiFilter={kpiFilter}
      activeTaskType={taskTypeFilter || 'All Tasks'}
      activeSavedView={savedViewFilter}
      customSavedViews={customSavedViews}
      onTabChange={(tab) => {
        setActiveTab(tab);
        setPage(1);
      }}
      onCreateTask={() => {
        setSelectedTask(null);
        setPrefillEmployeeId(undefined);
        setIsCreateModalOpen(true);
      }}
      onScheduleFollowUp={() => {
        setSelectedTask(null);
        setIsScheduleFollowUpModalOpen(true);
      }}
      onKpiClick={handleKpiClick}
      onTaskTypeClick={handleTaskTypeClick}
      onSavedViewClick={handleSavedViewClick}
      onOpenSaveViewModal={() => setIsSaveViewOpen(true)}
      onExport={handleExport}
      onMoreActions={handleMoreActions}
    >
      <div className="space-y-4">
        {/* Team Tasks Workload Strip when Team Tasks tab is active */}
        {activeTab === 'team' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Team Member Task Distribution</h3>
              </div>
              {ownerFilter && (
                <button
                  type="button"
                  onClick={() => setOwnerFilter('')}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Show All Members
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {employees.slice(0, 6).map((emp) => {
                const empTasks = tasks.filter((t) => t.assignedTo === emp.id);
                const isSelected = ownerFilter === emp.id;
                return (
                  <div
                    key={emp.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerFilter(isSelected ? '' : emp.id);
                        setPage(1);
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">{emp.fullName}</div>
                      <div className="text-[11px] text-slate-500">
                        {empTasks.length} task{empTasks.length === 1 ? '' : 's'} shown
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTask(null);
                        setPrefillEmployeeId(emp.id);
                        setIsCreateModalOpen(true);
                      }}
                      title={`Assign task to ${emp.fullName}`}
                      className="p-1.5 rounded-md bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Content based on active tab */}
        {activeTab === 'calendar' ? (
          <TaskCalendarView tasks={tasks} onTaskClick={handleTaskClick} />
        ) : (
          <TasksTable
            tasks={tasks}
            loading={loading}
            total={total}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            searchQuery={searchQuery}
            onSearchChange={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            statusFilter={statusFilter}
            onStatusFilterChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            taskTypeFilter={taskTypeFilter}
            onTaskTypeFilterChange={(val) => {
              setTaskTypeFilter(val);
              setPage(1);
            }}
            relatedToFilter={relatedToFilter}
            onRelatedToFilterChange={(val) => {
              setRelatedToFilter(val);
              setPage(1);
            }}
            ownerFilter={ownerFilter}
            onOwnerFilterChange={(val) => {
              setOwnerFilter(val);
              setPage(1);
            }}
            dueDateFilter={dueDateFilter}
            onDueDateFilterChange={(val) => {
              setDueDateFilter(val);
              setPage(1);
            }}
            employees={employees}
            onClearFilters={handleClearFilters}
            onTaskClick={handleTaskClick}
            onCompleteTask={handleCompleteTask}
            onReopenTask={handleReopenTask}
            onEditTask={handleEditTask}
            onRescheduleTask={handleOpenReschedule}
            onDeleteTask={handleDeleteTask}
            onBulkComplete={handleBulkComplete}
            onBulkDelete={handleBulkDelete}
            onAdvancedFilters={() => setShowAdvancedFilters(true)}
          />
        )}
      </div>

      {/* Create / Edit Task Modal */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setSelectedTask(null);
          setPrefillEmployeeId(undefined);
        }}
        onSubmit={handleCreateOrUpdateTask}
        employees={employees}
        editingTask={selectedTask}
        prefill={
          selectedTask
            ? {
                relatedEntityType: selectedTask.relatedEntity?.entityType as string | undefined,
                relatedEntityId: selectedTask.relatedEntity?.entityId || undefined,
                relatedEntityName: selectedTask.relatedEntity?.label || undefined,
                assignedToId: selectedTask.assignedTo,
              }
            : prefillEmployeeId
            ? { assignedToId: prefillEmployeeId }
            : undefined
        }
      />

      {/* Schedule Follow-up Modal */}
      <ScheduleFollowUpModal
        isOpen={isScheduleFollowUpModalOpen}
        onClose={() => setIsScheduleFollowUpModalOpen(false)}
        onSubmit={handleScheduleFollowUp}
        employees={employees}
      />

      {/* Save View Modal (Matches Client & Project Management compact modal) */}
      {isSaveViewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Save View</h3>
              <button
                type="button"
                onClick={() => setIsSaveViewOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveViewSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">View Name</label>
                <input
                  type="text"
                  placeholder="e.g. High Priority Follow-ups"
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 outline-none"
                  autoFocus
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSaveViewOpen(false)}
                  className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newViewName.trim()}
                  className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition disabled:opacity-50"
                >
                  Save View
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Task Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Reschedule Task</h3>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="p-5 space-y-4 text-xs">
              <div className="text-slate-600 font-medium truncate">{rescheduleTarget.title}</div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">New Due Date</label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">New Due Time</label>
                <input
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 text-slate-800 outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-1.5 font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition"
                >
                  Update Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Advanced Filters Modal (Fully Wired) */}
      {showAdvancedFilters && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Advanced Filters</h2>
              <button onClick={() => setShowAdvancedFilters(false)} className="p-2 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Due Date Range</label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={advDateFrom}
                      onChange={(e) => setAdvDateFrom(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                    <input
                      type="date"
                      value={advDateTo}
                      onChange={(e) => setAdvDateTo(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Created By</label>
                  <select
                    value={advCreatedByMe ? 'me' : ''}
                    onChange={(e) => setAdvCreatedByMe(e.target.value === 'me')}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="">All Users</option>
                    <option value="me">Me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Assigned To</label>
                  <select
                    value={ownerFilter}
                    onChange={(e) => setOwnerFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="">All Employees</option>
                    <option value="me">Me</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Task Type</label>
                  <select
                    value={taskTypeFilter}
                    onChange={(e) => setTaskTypeFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="">All Types</option>
                    <option value="Follow-up Call">Follow-up Call</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Demo">Demo</option>
                    <option value="Email">Email</option>
                    <option value="To-Do">To-Do</option>
                    <option value="Project Task">Project Task</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Priority</label>
                  <select
                    value={advPriority}
                    onChange={(e) => setAdvPriority(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="">All Priorities</option>
                    <option value="Urgent">Urgent</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="">All Status</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-4 flex-wrap">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={advOverdueOnly}
                    onChange={(e) => setAdvOverdueOnly(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span className="text-sm text-slate-700">Overdue only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={advHasReminder}
                    onChange={(e) => setAdvHasReminder(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span className="text-sm text-slate-700">Has reminder</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={advHasRecurrence}
                    onChange={(e) => setAdvHasRecurrence(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span className="text-sm text-slate-700">Recurring tasks</span>
                </label>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  handleClearFilters();
                  setShowAdvancedFilters(false);
                }}
                className="text-sm font-semibold text-blue-600 hover:underline"
              >
                Reset All
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowAdvancedFilters(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setShowAdvancedFilters(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium text-sm hover:bg-blue-700"
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </TasksDashboardLayout>
  );
}
