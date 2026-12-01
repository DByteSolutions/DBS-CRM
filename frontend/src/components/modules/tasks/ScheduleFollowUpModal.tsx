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
  X,
  Sparkles,
} from 'lucide-react';
import { CreateTaskInput } from '@/lib/tasksApi';

interface ScheduleFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateTaskInput) => void;
  employees: any[];
  prefill?: {
    relatedEntityType?: string;
    relatedEntityId?: string;
    relatedEntityName?: string;
    assignedToId?: string;
  };
}

const FOLLOW_UP_TYPES = [
  { id: 'Call', label: 'Call', icon: Phone },
  { id: 'Meeting', label: 'Meeting', icon: Users },
  { id: 'Email', label: 'Email', icon: FileText },
  { id: 'Demo', label: 'Demo', icon: Briefcase },
  { id: 'Other', label: 'Other', icon: CheckSquare },
];

export function ScheduleFollowUpModal({ isOpen, onClose, onSubmit, employees, prefill }: ScheduleFollowUpModalProps) {
  const [subject, setSubject] = useState('');
  const [followUpType, setFollowUpType] = useState('Call');
  const [relatedTo, setRelatedTo] = useState<'Lead' | 'Opportunity' | 'Client' | 'Project'>('Lead');
  const [selectedRecord, setSelectedRecord] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpTime, setFollowUpTime] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [reminder, setReminder] = useState('30 min before');
  const [purpose, setPurpose] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSubject('');
      setFollowUpType('Call');
      setRelatedTo('Lead');
      setSelectedRecord(prefill?.relatedEntityName || '');
      setAssignedTo(prefill?.assignedToId || employees[0]?.id || '');
      setFollowUpDate(new Date().toISOString().split('T')[0]);
      setFollowUpTime('04:30 PM');
      setPriority('Medium');
      setReminder('30 min before');
      setPurpose('');
      setErrors({});
    }
  }, [isOpen, prefill, employees]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!subject.trim()) {
      errs.subject = 'Subject is required';
    }
    if (!assignedTo) {
      errs.assignedTo = 'Assigned employee is required';
    }
    if (!followUpDate) {
      errs.followUpDate = 'Follow-up date is required';
    }
    if (!followUpTime) {
      errs.followUpTime = 'Follow-up time is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);

    const input: CreateTaskInput = {
      title: subject.trim(),
      description: purpose.trim(),
      assignedTo: assignedTo,
      assignedToName: employees.find((e) => e.id === assignedTo)?.fullName,
      priority: priority,
      taskType: followUpType === 'Call' ? 'Follow-up Call' : followUpType === 'Meeting' ? 'Meeting' : followUpType === 'Email' ? 'Email' : followUpType === 'Demo' ? 'Demo' : 'To-Do',
      category: relatedTo === 'Lead' ? 'Lead Follow-up' : relatedTo === 'Client' ? 'Client Check-in' : 'Internal Operation',
      dueDate: followUpDate,
      dueTime: followUpTime,
      relatedEntity: selectedRecord
        ? {
            entityType: relatedTo as 'Lead' | 'Deal' | 'Client' | 'Project' | 'Prospect' | 'General',
            entityId: prefill?.relatedEntityId,
            label: selectedRecord,
          }
        : undefined,
      reminder: {
        enabled: reminder !== 'No Reminder',
        minutesBefore: reminder === '5 min before' ? 5 : reminder === '10 min before' ? 10 : reminder === '15 min before' ? 15 : reminder === '30 min before' ? 30 : reminder === '1 hour before' ? 60 : 1440,
      },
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
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Schedule Follow-up</h2>
            <p className="text-sm text-slate-500">Schedule a follow-up call, meeting, or email with a lead, client, or opportunity.</p>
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
                <label className="block text-sm font-semibold text-slate-700 mb-2">Follow-up Subject *</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Discuss website proposal"
                  className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.subject ? 'border-red-300' : 'border-slate-200'}`}
                />
                {errors.subject && <p className="text-xs text-red-600 mt-1">{errors.subject}</p>}
              </div>

              {/* Follow-up Type */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-3">Follow-up Type</label>
                <div className="grid grid-cols-5 gap-2">
                  {FOLLOW_UP_TYPES.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setFollowUpType(type.id)}
                      className={`p-3 rounded-lg border-2 flex flex-col items-center gap-1 transition-all ${
                        followUpType === type.id
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 hover:border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      <type.icon className="w-4 h-4" />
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
                <select
                  value={selectedRecord}
                  onChange={(e) => setSelectedRecord(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="">Select {relatedTo}...</option>
                  <option value={prefill?.relatedEntityName || 'Proxy'}>{prefill?.relatedEntityName || 'Proxy'}</option>
                </select>
              </div>

              {/* Assigned To */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Assigned To *</label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.assignedTo ? 'border-red-300' : 'border-slate-200'}`}
                >
                  <option value="">Select employee...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} {emp.designation ? `(${emp.designation})` : ''}
                    </option>
                  ))}
                </select>
                {errors.assignedTo && <p className="text-xs text-red-600 mt-1">{errors.assignedTo}</p>}
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Follow-up Date *</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.followUpDate ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  {errors.followUpDate && <p className="text-xs text-red-600 mt-1">{errors.followUpDate}</p>}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Follow-up Time *</label>
                  <input
                    type="time"
                    value={followUpTime}
                    onChange={(e) => setFollowUpTime(e.target.value)}
                    className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${errors.followUpTime ? 'border-red-300' : 'border-slate-200'}`}
                  />
                  {errors.followUpTime && <p className="text-xs text-red-600 mt-1">{errors.followUpTime}</p>}
                </div>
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

              {/* Purpose / Notes */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Purpose / Notes</label>
                <textarea
                  rows={4}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Call the customer to discuss the proposal, answer questions, and confirm the next steps..."
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
                />
              </div>
            </div>

            {/* Right Column - Summary */}
            <div className="space-y-6">
              {/* Follow-up Summary */}
              <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Follow-up Summary
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Subject</span>
                    <span className="text-sm font-medium text-slate-900">{subject || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Type</span>
                    <span className="text-sm font-medium text-slate-900">{followUpType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Related To</span>
                    <span className="text-sm font-medium text-slate-900">
                      {selectedRecord ? `${relatedTo}: ${selectedRecord}` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Assigned To</span>
                    <span className="text-sm font-medium text-slate-900">
                      {employees.find((e) => e.id === assignedTo)?.fullName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Date & Time</span>
                    <span className="text-sm font-medium text-slate-900">
                      {followUpDate ? new Date(followUpDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      {followUpTime && <span className="ml-1">{followUpTime}</span>}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Priority</span>
                    <span className={`text-sm font-medium px-2 py-0.5 rounded ${getPriorityColor(priority)}`}>
                      {priority}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-slate-500">Reminder</span>
                    <span className="text-sm font-medium text-slate-900">{reminder}</span>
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
                    <span>Choose the correct follow-up type (Call, Meeting, Email, Demo).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Select the related CRM record (Lead, Opportunity, Client, or Project).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Set a reminder to ensure the follow-up is not missed.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>Add clear notes about the purpose and agenda.</span>
                  </li>
                </ul>
              </div>

              {/* Info Bar */}
              <div className="bg-blue-100 rounded-lg p-3 border border-blue-200">
                <p className="text-xs text-blue-800 flex items-center gap-2">
                  <Bell className="w-3 h-3" />
                  Follow-up will be linked to the selected CRM record and appear in Tasks & Follow-ups.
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
                Scheduling...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4" />
                Schedule Follow-up
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
