'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  AlertTriangle,
  Calendar,
  Clock,
  User,
  Building2,
  Bell,
  Sparkles,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Task,
  TaskPriority,
  TaskCategory,
  RelatedEntityType,
  ReminderPreference,
  TASK_PRIORITIES,
  TASK_CATEGORIES,
  CreateTaskInput,
  UpdateTaskInput,
} from '@/types/tasks';
import { CreateTaskInput as ApiCreateTaskInput } from '@/lib/tasksApi';
import { useTasks } from '@/context/TaskContext';
import { useTeam } from '@/context/TeamContext';

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: Task | null;
  defaultAssignedEmployeeId?: string;
  employees?: any[];
  onSubmit?: (input: ApiCreateTaskInput) => void;
}

export function TaskFormModal({
  isOpen,
  onClose,
  taskToEdit,
  defaultAssignedEmployeeId,
  employees = [],
  onSubmit,
}: TaskFormModalProps) {
  const { createTask, updateTask } = useTasks();
  const { employees: teamEmployees } = useTeam();
  const employeeList = employees.length > 0 ? employees : teamEmployees;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState(
    defaultAssignedEmployeeId || employees[0]?.id || 'emp-ananya'
  );
  const [category, setCategory] = useState<TaskCategory>('Internal Operation');
  const [dueDate, setDueDate] = useState('2026-11-25');
  const [dueTime, setDueTime] = useState('03:00 PM');
  const [startDate, setStartDate] = useState('2026-11-24');
  const [relatedType, setRelatedType] = useState<RelatedEntityType>('General');
  const [relatedName, setRelatedName] = useState('');
  const [reminderPreference, setReminderPreference] = useState<ReminderPreference>('None');
  const [notes, setNotes] = useState('');
  const [reassignmentReason, setReassignmentReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setPriority(taskToEdit.priority);
      setAssignedEmployeeId(taskToEdit.assignedEmployeeId);
      setCategory(taskToEdit.category);
      setDueDate(taskToEdit.dueDate || '');
      setDueTime(taskToEdit.dueTime || '');
      setStartDate(taskToEdit.startDate || '');
      setRelatedType(taskToEdit.relatedEntity?.type || 'General');
      setRelatedName(taskToEdit.relatedEntity?.name || '');
      setReminderPreference(taskToEdit.reminderPreference || 'None');
      setReassignmentReason('');
      setErrors({});
    } else {
      setTitle('');
      setDescription('');
      setPriority('Medium');
      setAssignedEmployeeId(defaultAssignedEmployeeId || employees[0]?.id || 'emp-ananya');
      setCategory('Internal Operation');
      setDueDate('2026-11-25');
      setDueTime('03:00 PM');
      setStartDate('2026-11-24');
      setRelatedType('General');
      setRelatedName('');
      setReminderPreference('None');
      setNotes('');
      setReassignmentReason('');
      setErrors({});
    }
  }, [taskToEdit, defaultAssignedEmployeeId, employees, isOpen]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Task title is required.';
    } else if (title.trim().length < 5) {
      errs.title = 'Title should be at least 5 characters long.';
    }

    if (!assignedEmployeeId) {
      errs.assignedEmployeeId = 'An assigned staff member is required.';
    }

    if (startDate && dueDate && startDate > dueDate) {
      errs.dueDate = 'Due date cannot be before the start date.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const input: ApiCreateTaskInput = {
        title: title.trim(),
        description: description.trim(),
        assignedTo: assignedEmployeeId,
        assignedToName: employeeList.find((e) => e.id === assignedEmployeeId)?.fullName,
        priority: priority === 'Low' ? 'Low' : priority === 'Medium' ? 'Medium' : 'High',
        taskType: category === 'Lead Follow-up' ? 'Follow-up Call' : 'To-Do',
        category,
        dueDate: dueDate || new Date().toISOString().split('T')[0],
        dueTime: dueTime || '09:00 AM',
        startDate: startDate || undefined,
        relatedEntity: relatedName.trim()
          ? {
              entityType: relatedType as 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General',
              entityId: undefined,
              label: relatedName.trim(),
            }
          : undefined,
        reminder: reminderPreference !== 'None'
          ? {
              enabled: true,
              minutesBefore: reminderPreference === '15_min_before' ? 15 : reminderPreference === '1_hour_before' ? 60 : 1440,
            }
          : { enabled: false },
      };

      if (onSubmit) {
        onSubmit(input);
      } else {
        // Map API type to context type
        const contextInput: CreateTaskInput = {
          title: input.title,
          description: input.description,
          priority: input.priority || 'Medium',
          assignedEmployeeId: input.assignedTo,
          dueDate: input.dueDate,
          dueTime: input.dueTime,
          startDate: input.startDate,
          category: input.category,
          relatedEntity: input.relatedEntity
            ? {
                type: input.relatedEntity.entityType || 'General',
                name: input.relatedEntity.label || '',
              }
            : undefined,
          reminderPreference: input.reminder?.enabled
            ? input.reminder.minutesBefore === 15
              ? '15_min_before'
              : input.reminder.minutesBefore === 60
              ? '1_hour_before'
              : '1_day_before'
            : 'None',
        };
        createTask(contextInput);
      }

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={taskToEdit ? 'Edit Task Details' : 'Create New Task'}
      description={
        taskToEdit
          ? `Editing task '${taskToEdit.taskCode}'. Changes will record an audit trail event.`
          : 'Define a new work deliverable and assign it to an authorized staff member.'
      }
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="gap-1.5"
          >
            <CheckSquare className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : taskToEdit ? 'Save Changes' : 'Create Task'}</span>
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Task Title */}
        <FormField label="Task Title" required error={errors.title}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Call Acme Corp regarding quote revision"
            autoFocus
          />
        </FormField>

        {/* Assigned Staff & Priority */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Assign To Employee" required error={errors.assignedEmployeeId}>
            <select
              value={assignedEmployeeId}
              onChange={(e) => setAssignedEmployeeId(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.designation})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Priority Level">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} Priority
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Reassignment Reason (if editing and assignee changed) */}
        {taskToEdit && assignedEmployeeId !== taskToEdit.assignedEmployeeId && (
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 space-y-1">
            <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Reassignment Notice</span>
            </span>
            <p className="text-[11px] text-amber-700">
              Task is being transferred from <strong>{taskToEdit.assignedEmployeeName}</strong>. You may provide an optional reason:
            </p>
            <Input
              value={reassignmentReason}
              onChange={(e) => setReassignmentReason(e.target.value)}
              placeholder="e.g. Workload rebalancing or specialized domain expertise"
            />
          </div>
        )}

        {/* Dates (Start Date, Due Date, Due Time) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Start Date">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </FormField>

          <FormField label="Due Date" error={errors.dueDate}>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </FormField>

          <FormField label="Due Time">
            <Input
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              placeholder="e.g. 03:00 PM"
            />
          </FormField>
        </div>

        {/* Category & Reminder Preference */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Reminder Preference">
            <select
              value={reminderPreference}
              onChange={(e) => setReminderPreference(e.target.value as ReminderPreference)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="None">None</option>
              <option value="15_min_before">15 minutes before deadline</option>
              <option value="1_hour_before">1 hour before deadline</option>
              <option value="1_day_before">1 day before deadline</option>
            </select>
          </FormField>
        </div>

        {/* Linked CRM Entity */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
          <FormField label="Link CRM Module">
            <select
              value={relatedType}
              onChange={(e) => setRelatedType(e.target.value as RelatedEntityType)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="General">General / Internal</option>
              <option value="Lead">Lead</option>
              <option value="Deal">Deal</option>
              <option value="Client">Client</option>
              <option value="Project">Project</option>
              <option value="Prospect">Data Collection</option>
            </select>
          </FormField>

          <div className="sm:col-span-2">
            <FormField label="Related Record / Entity Name">
              <Input
                value={relatedName}
                onChange={(e) => setRelatedName(e.target.value)}
                placeholder="e.g. Acme Corp Suite or FinPulse Systems"
              />
            </FormField>
          </div>
        </div>

        {/* Description */}
        <FormField label="Task Description & Deliverable Instructions">
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Provide context, required deliverable specs, or agenda notes..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
