'use client';

import React, { useState, useEffect } from 'react';
import { TasksDashboardLayout } from '@/components/modules/tasks/TasksDashboardLayout';
import { TasksTable } from '@/components/modules/tasks/TasksTable';
import { TaskCalendarView } from '@/components/modules/tasks/TaskCalendarView';
import { CreateTaskModal } from '@/components/modules/tasks/CreateTaskModal';
import { ScheduleFollowUpModal } from '@/components/modules/tasks/ScheduleFollowUpModal';
import { fetchTaskKpis, fetchTasks, Task, CreateTaskInput } from '@/lib/tasksApi';
import { fetchEmployeesList } from '@/lib/leadsApi';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';

export default function TasksPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('all');
  const [kpis, setKpis] = useState({
    totalTasks: 0,
    dueToday: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
    followUpsDue: 0,
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isScheduleFollowUpModalOpen, setIsScheduleFollowUpModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [taskTypeFilter, setTaskTypeFilter] = useState('');
  const [kpiFilter, setKpiFilter] = useState('');
  const [savedViewFilter, setSavedViewFilter] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  useEffect(() => {
    loadKpis();
    loadTasks();
    loadEmployees();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [activeTab, searchQuery, statusFilter, taskTypeFilter, kpiFilter, savedViewFilter]);

  const loadKpis = async () => {
    try {
      const response = await fetchTaskKpis();
      setKpis(response.kpis);
    } catch (error) {
      console.error('Failed to load KPIs:', error);
    }
  };

  const loadTasks = async () => {
    try {
      setLoading(true);
      const params: any = { page: 1, limit: 50 };
      
      // Handle tab-specific filtering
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
          // For team tasks, we might need to get team member IDs
          // For now, show all tasks for managers/admins
          break;
        case 'calendar':
          // Calendar view will be handled separately
          break;
        case 'all':
        default:
          // Show all tasks
          break;
      }
      
      if (searchQuery) {
        params.searchQuery = searchQuery;
      }
      if (statusFilter) {
        params.status = statusFilter;
      }
      if (taskTypeFilter) {
        params.taskType = taskTypeFilter;
      }
      if (kpiFilter) {
        switch (kpiFilter) {
          case 'due-today':
            params.dueDateFrom = new Date().toISOString().split('T')[0];
            params.dueDateTo = new Date().toISOString().split('T')[0];
            break;
          case 'upcoming':
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            params.dueDateFrom = tomorrow.toISOString().split('T')[0];
            break;
          case 'overdue':
            params.dueDateTo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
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
            params.dueDateFrom = new Date().toISOString().split('T')[0];
            params.dueDateTo = new Date().toISOString().split('T')[0];
            break;
          case 'Overdue':
            params.dueDateTo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            break;
          case 'Completed':
            params.status = 'Completed';
            break;
        }
      }

      const response = await fetchTasks(params);
      setTasks(response.tasks);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadEmployees = async () => {
    try {
      const empList = await fetchEmployeesList();
      setEmployees(empList);
    } catch (error) {
      console.error('Failed to load employees:', error);
    }
  };

  const handleCreateTask = async (input: CreateTaskInput) => {
    try {
      const { createTask } = await import('@/lib/tasksApi');
      await createTask(input);
      setIsCreateModalOpen(false);
      loadTasks();
      loadKpis();
    } catch (error) {
      console.error('Failed to create task:', error);
    }
  };

  const handleScheduleFollowUp = async (input: CreateTaskInput) => {
    try {
      const { createTask } = await import('@/lib/tasksApi');
      await createTask(input);
      setIsScheduleFollowUpModalOpen(false);
      loadTasks();
      loadKpis();
    } catch (error) {
      console.error('Failed to schedule follow-up:', error);
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      const { completeTask } = await import('@/lib/tasksApi');
      await completeTask(taskId);
      loadTasks();
      loadKpis();
    } catch (error) {
      console.error('Failed to complete task:', error);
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
    setKpiFilter(kpiType);
    setSavedViewFilter('');
  };

  const handleTaskTypeClick = (taskType: string) => {
    setTaskTypeFilter(taskType === 'All Tasks' ? '' : taskType);
    setKpiFilter('');
    setSavedViewFilter('');
  };

  const handleSavedViewClick = (viewName: string) => {
    setSavedViewFilter(viewName);
    setKpiFilter('');
    setTaskTypeFilter('');
  };

  const handleExport = async (format: string) => {
    try {
      const params: any = { page: 1, limit: 1000 }; // Export all tasks
      
      if (activeTab === 'my' && user?.employee?.id) {
        params.employeeId = user.employee.id;
      }
      if (activeTab === 'follow-ups') {
        params.taskType = 'Follow-up Call';
      }
      if (searchQuery) params.searchQuery = searchQuery;
      if (statusFilter) params.status = statusFilter;
      if (taskTypeFilter) params.taskType = taskTypeFilter;

      const response = await fetchTasks(params);
      const tasksToExport = response.tasks;

      if (format === 'csv') {
        // CSV Export
        const headers = ['Task Code', 'Title', 'Type', 'Status', 'Priority', 'Assigned To', 'Due Date', 'Related To'];
        const rows = tasksToExport.map(task => [
          task.taskCode,
          task.title,
          task.taskType,
          task.status,
          task.priority,
          task.assignedToName || 'Unknown',
          new Date(task.dueDate).toLocaleDateString('en-IN'),
          task.relatedEntity ? `${task.relatedEntity.entityType}: ${task.relatedEntity.label || 'Unknown'}` : '—'
        ]);
        
        const csvContent = [headers, ...rows]
          .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
          .join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `tasks-export-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (format === 'excel') {
        // Excel Export (CSV format that Excel can open)
        const headers = ['Task Code', 'Title', 'Type', 'Status', 'Priority', 'Assigned To', 'Due Date', 'Related To'];
        const rows = tasksToExport.map(task => [
          task.taskCode,
          task.title,
          task.taskType,
          task.status,
          task.priority,
          task.assignedToName || 'Unknown',
          new Date(task.dueDate).toLocaleDateString('en-IN'),
          task.relatedEntity ? `${task.relatedEntity.entityType}: ${task.relatedEntity.label || 'Unknown'}` : '—'
        ]);
        
        const csvContent = [headers, ...rows]
          .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
          .join('\n');
        
        const blob = new Blob([csvContent], { type: 'application/vnd.ms-excel' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `tasks-export-${new Date().toISOString().split('T')[0]}.xls`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else if (format === 'pdf') {
        // PDF Export (using print window)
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
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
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
                  ${tasksToExport.map(task => `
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
                  `).join('')}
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
      alert('Export failed. Please try again.');
    }
  };

  const handleMoreActions = (action: string) => {
    console.log(`More action: ${action}`);
    switch (action) {
      case 'refresh':
        loadTasks();
        loadKpis();
        break;
      case 'settings':
        router.push('/settings/tasks');
        break;
      case 'help':
        window.open('https://docs.dreambyte.com/tasks', '_blank');
        break;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-slate-500">Loading tasks...</div>
      </div>
    );
  }

  return (
    <TasksDashboardLayout
      kpis={kpis}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onCreateTask={() => setIsCreateModalOpen(true)}
      onScheduleFollowUp={() => setIsScheduleFollowUpModalOpen(true)}
      onKpiClick={handleKpiClick}
      onTaskTypeClick={handleTaskTypeClick}
      onSavedViewClick={handleSavedViewClick}
      onExport={handleExport}
      onMoreActions={handleMoreActions}
    >
      <div className="space-y-4">
        {/* Search and Filters - Only show for non-calendar views */}
        {activeTab !== 'calendar' && (
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="">All Status</option>
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
            <select
              value={taskTypeFilter}
              onChange={(e) => setTaskTypeFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
        )}

        {/* Content based on active tab */}
        {activeTab === 'calendar' ? (
          <TaskCalendarView tasks={tasks} onTaskClick={handleTaskClick} />
        ) : (
          <TasksTable
            tasks={tasks}
            onTaskClick={handleTaskClick}
            onCompleteTask={handleCompleteTask}
            onEditTask={handleEditTask}
            onAdvancedFilters={() => setShowAdvancedFilters(true)}
          />
        )}
      </div>

      {/* Create Task Modal */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setSelectedTask(null);
        }}
        onSubmit={handleCreateTask}
        employees={employees}
        prefill={selectedTask ? {
          relatedEntityType: selectedTask.relatedEntity?.entityType as string | undefined,
          relatedEntityId: selectedTask.relatedEntity?.entityId || undefined,
          relatedEntityName: selectedTask.relatedEntity?.label || undefined,
          assignedToId: selectedTask.assignedTo,
        } : undefined}
      />

      {/* Schedule Follow-up Modal */}
      <ScheduleFollowUpModal
        isOpen={isScheduleFollowUpModalOpen}
        onClose={() => setIsScheduleFollowUpModalOpen(false)}
        onSubmit={handleScheduleFollowUp}
        employees={employees}
        prefill={selectedTask ? {
          relatedEntityType: selectedTask.relatedEntity?.entityType as string | undefined,
          relatedEntityId: selectedTask.relatedEntity?.entityId || undefined,
          relatedEntityName: selectedTask.relatedEntity?.label || undefined,
          assignedToId: selectedTask.assignedTo,
        } : undefined}
      />

      {/* Advanced Filters Modal */}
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
                  <label className="block text-sm font-medium text-slate-700 mb-2">Date Range</label>
                  <div className="flex gap-2">
                    <input type="date" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                    <input type="date" className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Created By</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Users</option>
                    <option value="me">Me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Assigned To</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Employees</option>
                    <option value="me">Me</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Task Type</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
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
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Priorities</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                  <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm">
                    <option value="">All Status</option>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Overdue only</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Has reminder</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-slate-300" />
                  <span className="text-sm text-slate-700">Recurring tasks</span>
                </label>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
              <button
                onClick={() => setShowAdvancedFilters(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowAdvancedFilters(false)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium text-sm hover:bg-blue-700"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </TasksDashboardLayout>
  );
}
