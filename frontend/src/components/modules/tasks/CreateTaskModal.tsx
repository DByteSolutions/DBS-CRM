'use client';

import React, { useState, useEffect } from 'react';
import {
  Phone,
  Users,
  Briefcase,
  FileText,
  CheckSquare,
  Bell,
  Calendar,
  Clock,
  User,
  Building2,
  Sparkles,
  X,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { CreateTaskInput, Task, UpdateTaskInput } from '@/lib/tasksApi';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateTaskInput & UpdateTaskInput) => void;
  employees: any[];
  editingTask?: Task | null;
  prefill?: {
    relatedEntityType?: string;
    relatedEntityId?: string;
    relatedEntityName?: string;
    assignedToId?: string;
  };
}

const TASK_TYPES = [
  { id: 'Follow-up Call', label: 'Follow-up Call', icon: Phone, color: 'blue' },
  { id: 'Meeting', label: 'Meeting', icon: Users, color: 'purple' },
  { id: 'Demo', label: 'Demo', icon: Briefcase, color: 'amber' },
  { id: 'Email', label: 'Email', icon: FileText, color: 'green' },
  { id: 'To-Do', label: 'To-Do', icon: CheckSquare, color: 'slate' },
  { id: 'Project Task', label: 'Project Task', icon: Briefcase, color: 'indigo' },
];

const TASK_TYPE_COLORS: Record<string, string> = {
  blue: 'border-blue-500 bg-blue-50 text-blue-700',
  purple: 'border-purple-500 bg-purple-50 text-purple-700',
  amber: 'border-amber-500 bg-amber-50 text-amber-700',
  green: 'border-green-500 bg-green-50 text-green-700',
  slate: 'border-slate-500 bg-slate-50 text-slate-700',
  indigo: 'border-indigo-500 bg-indigo-50 text-indigo-700',
};

export function CreateTaskModal({ isOpen, onClose, onSubmit, employees, editingTask, prefill }: CreateTaskModalProps) {
  const [subject, setSubject] = useState('');
  const [taskType, setTaskType] = useState('Follow-up Call');
  const [relatedTo, setRelatedTo] = useState<'Lead' | 'Opportunity' | 'Client' | 'Project'>('Lead');
  const [selectedRecord, setSelectedRecord] = useState('');
  const [owner, setOwner] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [reminder, setReminder] = useState('30 min before');
  const [status, setStatus] = useState('To Do');
  const [recurrence, setRecurrence] = useState('Does not repeat');
  const [participants, setParticipants] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingTask) {
        setSubject(editingTask.title || '');
        setTaskType(editingTask.taskType || 'To-Do');
        const entityType = editingTask.relatedEntity?.entityType;
        setRelatedTo(
          entityType === 'Deal'
            ? 'Opportunity'
            : entityType === 'Client' || entityType === 'Project' || entityType === 'Lead'
            ? entityType
            : 'Lead'
        );
        setSelectedRecord(editingTask.relatedEntity?.label || '');
        setOwner(editingTask.assignedTo || employees[0]?.id || '');
        setPriority(
          editingTask.priority === 'Low' || editingTask.priority === 'High'
            ? editingTask.priority
            : 'Medium'
        );
        setStartDate(editingTask.startDate ? editingTask.startDate.slice(0, 10) : new Date().toISOString().split('T')[0]);
        setDueDate(editingTask.dueDate ? editingTask.dueDate.slice(0, 10) : new Date().toISOString().split('T')[0]);
        setDueTime(editingTask.dueTime || '16:30');
        setReminder(
          editingTask.reminder?.enabled
            ? editingTask.reminder.minutesBefore === 5
              ? '5 min before'
              : editingTask.reminder.minutesBefore === 10
              ? '10 min before'
              : editingTask.reminder.minutesBefore === 15
              ? '15 min before'
              : editingTask.reminder.minutesBefore === 60
              ? '1 hour before'
              : editingTask.reminder.minutesBefore === 1440
              ? '1 day before'
              : '30 min before'
            : 'No Reminder'
        );
        setStatus(editingTask.status || 'To Do');
        setRecurrence(
          editingTask.recurrence?.enabled && editingTask.recurrence.frequency
            ? editingTask.recurrence.frequency.charAt(0).toUpperCase() + editingTask.recurrence.frequency.slice(1)
            : 'Does not repeat'
        );
        setParticipants([]);
        setDescription(editingTask.description || '');
      } else {
        setSubject('');
        setTaskType('Follow-up Call');
        setRelatedTo('Lead');
        setSelectedRecord(prefill?.relatedEntityName || '');
        setOwner(prefill?.assignedToId || employees[0]?.id || '');
        setPriority('Medium');
        setStartDate(new Date().toISOString().split('T')[0]);
        setDueDate(new Date().toISOString().split('T')[0]);
        setDueTime('16:30');
        setReminder('30 min before');
        setStatus('To Do');
        setRecurrence('Does not repeat');
        setParticipants([]);
        setDescription('');
      }
      setErrors({});
    }
  }, [isOpen, editingTask, prefill, employees]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!subject.trim()) {
      errs.subject = 'Subject is required';
    }
    if (!owner) {
      errs.owner = 'Task owner is required';
    }
    if (!dueDate) {
      errs.dueDate = 'Due date is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);

    const input: CreateTaskInput & UpdateTaskInput = {
      title: subject.trim(),
      description: description.trim(),
      assignedTo: owner,
      assignedToName: employees.find((e) => e.id === owner)?.fullName,
      status: status as Task['status'],
      priority: priority === 'Low' ? 'Low' : priority === 'Medium' ? 'Medium' : 'High',
      taskType: taskType as any,
      category: relatedTo === 'Lead' ? 'Lead Follow-up' : relatedTo === 'Client' ? 'Client Check-in' : relatedTo === 'Opportunity' ? 'Deal Negotiation' : 'Internal Operation',
      startDate,
      dueDate,
      dueTime,
      relatedEntity: selectedRecord.trim()
        ? {
            entityType: (relatedTo === 'Opportunity' ? 'Deal' : relatedTo) as any,
            label: selectedRecord.trim(),
            entityId: prefill?.relatedEntityId || editingTask?.relatedEntity?.entityId || undefined,
          }
        : undefined,
      reminder: {
        enabled: reminder !== 'No Reminder',
        minutesBefore: reminder === '5 min before' ? 5 : reminder === '10 min before' ? 10 : reminder === '15 min before' ? 15 : reminder === '30 min before' ? 30 : reminder === '1 hour before' ? 60 : 1440,
      },
      recurrence: recurrence !== 'Does not repeat'
        ? {
            enabled: true,
            frequency: recurrence.toLowerCase() as 'daily' | 'weekly' | 'monthly',
            interval: 1,
          }
        : { enabled: false, frequency: 'none' },
      participants: participants.map((id) => ({
        employeeId: id,
        employeeName: employees.find((e) => e.id === id)?.fullName || '',
      })),
    };

    onSubmit(input);
    setIsSubmitting(false);
  };

  const getPriorityColor = (p: string) => {
    switch (p) {
      case 'High': return 'bg-red-100 text-red-700 border-red-300';
      case 'Medium': return 'bg-amber-100 text-amber-700 border-amber-300';
      case 'Low': return 'bg-green-100 text-green-700 border-green-300';
      default: return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{editingTask ? 'Edit Task' : 'Create Task'}</h2>
            <p className="text-sm text-slate-500">
              {editingTask
                ? 'Update task details, status, priority, or schedule.'
                : 'Assign a task, set a follow-up, and keep your sales, client, and project work on track.'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          <div className="grid grid-cols-2 gap-8">
            {/* Left Column - Form */}
            <div className="space-y-6">
              {/* Subject */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Subject *</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Follow up on website proposal"
                  className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.subject ? 'border-red-300' : 'border-slate-200'}`}
                />
                {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject}</p>}
              </div>

              {/* Task Type Cards */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-3">Task Type</label>
                <div className="grid grid-cols-3 gap-3">
                  {TASK_TYPES.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setTaskType(type.id)}
                      className={`p-3 rounded-lg border-2 flex flex-col items-center gap-2 transition-all ${
                        taskType === type.id
                          ? TASK_TYPE_COLORS[type.color]
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      <type.icon className="w-5 h-5" />
                      <span className="text-xs font-medium">{type.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Related To */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Related To</label>
                <div className="flex gap-4 mb-3">
                  {(['Lead', 'Opportunity', 'Client', 'Project'] as const).map((type) => (
                    <label key={type} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="relatedTo"
                        value={type}
                        checked={relatedTo === type}
                        onChange={(e) => setRelatedTo(e.target.value as any)}
                        className="text-blue-600"
                      />
                      <span className="text-sm text-slate-700">{type}</span>
                    </label>
                  ))}
                </div>
                <input
                  type="text"
                  value={selectedRecord}
                  onChange={(e) => setSelectedRecord(e.target.value)}
                  placeholder={`Enter ${relatedTo} name or reference...`}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Task Owner */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Task Owner</label>
                <select
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.owner ? 'border-red-300' : 'border-slate-200'}`}
                >
                  <option value="">Select owner...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} {emp.designation ? `(${emp.designation})` : ''}
                    </option>
                  ))}
                </select>
                {errors.owner && <p className="text-xs text-red-600 mt-1">{errors.owner}</p>}
              </div>

              {/* Priority */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${getPriorityColor(priority)}`}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              {/* Start Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.dueDate ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  {errors.dueDate && <p className="text-xs text-red-600 mt-1">{errors.dueDate}</p>}
                </div>
              </div>

              {/* Due Time */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Due Time</label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Reminder */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Reminder</label>
                <select
                  value={reminder}
                  onChange={(e) => setReminder(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="No Reminder">No Reminder</option>
                  <option value="5 min before">5 Minutes Before</option>
                  <option value="10 min before">10 Minutes Before</option>
                  <option value="15 min before">15 Minutes Before</option>
                  <option value="30 min before">30 Minutes Before</option>
                  <option value="1 hour before">1 Hour Before</option>
                  <option value="1 day before">1 Day Before</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="To Do">Pending (To Do)</option>
                  <option value="In Progress">In Progress</option>
                  <option value="In Review">In Review</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              {/* Recurrence */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Recurrence (Optional)</label>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="Does not repeat">Does not repeat</option>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Description</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide context, requirements, or agenda notes..."
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
                />
              </div>
            </div>

            {/* Right Column - Summary */}
            <div className="space-y-6">
              {/* Task Summary & Reminder */}
              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Task Summary & Reminder
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Subject</span>
                    <span className="text-sm font-medium text-slate-900">{subject || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Task Type</span>
                    <span className="text-sm font-medium text-slate-900">{taskType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Related To</span>
                    <span className="text-sm font-medium text-slate-900">
                      {selectedRecord ? `${relatedTo}: ${selectedRecord}` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Owner</span>
                    <span className="text-sm font-medium text-slate-900">
                      {employees.find((e) => e.id === owner)?.fullName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Priority</span>
                    <span className={`text-sm font-medium px-2 py-0.5 rounded ${getPriorityColor(priority)}`}>
                      {priority}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Due Date</span>
                    <span className="text-sm font-medium text-slate-900">
                      {dueDate ? new Date(dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      {dueTime && <span className="ml-1">{dueTime}</span>}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Reminder</span>
                    <span className="text-sm font-medium text-slate-900">{reminder}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Status</span>
                    <span className="text-sm font-medium text-slate-900">{status}</span>
                  </div>
                </div>
              </div>

              {/* Quick Tips */}
              <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
                <h3 className="text-sm font-semibold text-blue-800 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Quick Tips
                </h3>
                <ul className="space-y-2 text-sm text-blue-700">
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Use clear and actionable subject lines.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Choose the correct related record (Lead, Opportunity, Client or Project).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Set a reminder to avoid missing the follow-up.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Add participants if others need to be involved.</span>
                  </li>
                </ul>
              </div>

              {/* Info Bar */}
              <div className="bg-blue-100 rounded-lg p-3 border border-blue-200">
                <p className="text-xs text-blue-800 flex items-center gap-2">
                  <Bell className="w-3 h-3" />
                  Task is linked to the selected CRM record; no duplicate record is created.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 bg-slate-50">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-medium text-sm hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-lg bg-blue-600 text-white font-medium text-sm hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Clock className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <CheckSquare className="w-4 h-4" />
                {editingTask ? 'Save Changes' : 'Create Task'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
