'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Video, CalendarClock, Clock } from 'lucide-react';
import {
  CalendarActivity,
  CalendarRelatedRecordsMap,
  scheduleCalendarActivity,
  rescheduleCalendarEvent,
} from '@/lib/calendarApi';

interface ScheduleActivityModalProps {
  isOpen: boolean;
  mode: 'activity' | 'meeting';
  defaultDate?: string;
  employees: Array<{ id: string; fullName: string; designation?: string }>;
  relatedRecords: CalendarRelatedRecordsMap | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function ScheduleActivityModal({
  isOpen,
  mode,
  defaultDate,
  employees,
  relatedRecords,
  onClose,
  onSuccess,
}: ScheduleActivityModalProps) {
  const [title, setTitle] = useState('');
  const [taskType, setTaskType] = useState<'Follow-up Call' | 'Meeting' | 'Demo' | 'Email' | 'To-Do' | 'Project Task'>(
    mode === 'meeting' ? 'Meeting' : 'Follow-up Call'
  );
  const [relatedType, setRelatedType] = useState<'Lead' | 'Deal' | 'Client' | 'Project' | 'General'>('Client');
  const [relatedId, setRelatedId] = useState('');
  const [relatedLabel, setRelatedLabel] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('11:00');
  const [endTime, setEndTime] = useState('11:30');
  const [priority, setPriority] = useState<'Urgent' | 'High' | 'Medium' | 'Low'>('Medium');
  const [meetingMode, setMeetingMode] = useState<'Online' | 'In Person' | 'Phone'>('Online');
  const [meetingLink, setMeetingLink] = useState('');
  const [location, setLocation] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState<number>(30);
  const [recurrenceFreq, setRecurrenceFreq] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const todayStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      setTitle('');
      setTaskType(mode === 'meeting' ? 'Meeting' : 'Follow-up Call');
      setRelatedType('Client');
      setRelatedId('');
      setRelatedLabel('');
      setAssignedTo(employees[0]?.id || '');
      setDueDate(defaultDate || todayStr);
      setDueTime('11:00');
      setEndTime('11:30');
      setPriority('Medium');
      setMeetingMode('Online');
      setMeetingLink('');
      setLocation('');
      setReminderMinutes(30);
      setRecurrenceFreq('none');
      setDescription('');
      setError('');
    }
  }, [isOpen, mode, defaultDate, employees]);

  if (!isOpen) return null;

  const availableOptions =
    relatedType !== 'General' && relatedRecords ? relatedRecords[relatedType] || [] : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate || !assignedTo) {
      setError('Please fill in title, date, and assigned employee.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');
      const emp = employees.find((em) => em.id === assignedTo);
      const matchedRecord = availableOptions.find((o) => o.id === relatedId);

      await scheduleCalendarActivity({
        title: title.trim(),
        taskType: mode === 'meeting' ? 'Meeting' : taskType,
        dueDate,
        dueTime,
        endTime,
        assignedTo,
        assignedToName: emp?.fullName,
        priority,
        description: description.trim() || undefined,
        relatedEntity:
          relatedType !== 'General' && (matchedRecord || relatedLabel.trim())
            ? {
                entityType: relatedType,
                entityId: matchedRecord?.id || undefined,
                label: matchedRecord?.label || relatedLabel.trim(),
              }
            : undefined,
        reminder:
          reminderMinutes >= 0
            ? { enabled: true, minutesBefore: reminderMinutes }
            : { enabled: false },
        recurrence:
          recurrenceFreq !== 'none'
            ? { enabled: true, frequency: recurrenceFreq, interval: 1 }
            : { enabled: false, frequency: 'none' },
        meetingMode: mode === 'meeting' || taskType === 'Meeting' ? meetingMode : undefined,
        meetingLink: meetingLink.trim() || undefined,
        location: location.trim() || undefined,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to schedule activity.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
              {mode === 'meeting' ? <Video className="w-5 h-5" /> : <Calendar className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {mode === 'meeting' ? 'Create Meeting' : 'Schedule Activity'}
              </h3>
              <p className="text-xs text-slate-500">
                Saves to canonical CRM tasks & syncs automatically across modules.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {mode === 'meeting' ? 'Meeting Title *' : 'Activity Title *'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === 'meeting' ? 'e.g. Client Meeting – Vertex Global' : 'e.g. Follow-up – EcoMart'}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {mode !== 'meeting' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Activity Type</label>
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Follow-up Call">Follow-up Call</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Demo">Demo</option>
                  <option value="Email">Email Follow-up</option>
                  <option value="To-Do">Internal Task / Call</option>
                  <option value="Project Task">Project Task</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {mode === 'meeting' ? 'Organizer *' : 'Assigned Employee *'}
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Select employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Related CRM Module</label>
              <select
                value={relatedType}
                onChange={(e) => {
                  setRelatedType(e.target.value as any);
                  setRelatedId('');
                  setRelatedLabel('');
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="Client">Client Management</option>
                <option value="Lead">Lead Management</option>
                <option value="Deal">Sales Pipeline (Opportunity)</option>
                <option value="Project">Project Management</option>
                <option value="General">General / Internal</option>
              </select>
            </div>

            {relatedType !== 'General' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Related Record</label>
                {availableOptions.length > 0 ? (
                  <select
                    value={relatedId}
                    onChange={(e) => setRelatedId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Select {relatedType}...</option>
                    {availableOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} {opt.code ? `(${opt.code})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={relatedLabel}
                    onChange={(e) => setRelatedLabel(e.target.value)}
                    placeholder={`Enter ${relatedType} name...`}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Time (IST)</label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">End Time (IST)</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              />
            </div>
          </div>

          {(mode === 'meeting' || taskType === 'Meeting') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Meeting Mode</label>
                <select
                  value={meetingMode}
                  onChange={(e) => setMeetingMode(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Online">Online</option>
                  <option value="In Person">In Person</option>
                  <option value="Phone">Phone</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {meetingMode === 'Online' ? 'Existing Meeting Link (Optional)' : 'Location / Room'}
                </label>
                <input
                  type="text"
                  value={meetingMode === 'Online' ? meetingLink : location}
                  onChange={(e) =>
                    meetingMode === 'Online' ? setMeetingLink(e.target.value) : setLocation(e.target.value)
                  }
                  placeholder={meetingMode === 'Online' ? 'https://...' : 'Conference Room A'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reminder</label>
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value={-1}>No Reminder</option>
                <option value={5}>5 Minutes Before</option>
                <option value={15}>15 Minutes Before</option>
                <option value={30}>30 Minutes Before</option>
                <option value={60}>1 Hour Before</option>
                <option value={1440}>1 Day Before</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Recurrence</label>
              <select
                value={recurrenceFreq}
                onChange={(e) => setRecurrenceFreq(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes / Agenda</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add discussion points, agenda, or follow-up notes..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              {submitting && <Clock className="w-3.5 h-3.5 animate-spin" />}
              <span>{submitting ? 'Saving...' : mode === 'meeting' ? 'Save Meeting' : 'Schedule Activity'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RescheduleModalProps {
  activity: CalendarActivity | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function RescheduleActivityModal({ activity, onClose, onSuccess }: RescheduleModalProps) {
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (activity) {
      setDueDate(activity.date);
      setDueTime(activity.startTime || '11:00');
    }
  }, [activity]);

  if (!activity) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await rescheduleCalendarEvent(activity.id, { dueDate, dueTime });
      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err?.message || 'Failed to reschedule activity');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Reschedule Activity</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div className="font-semibold text-slate-800 truncate">{activity.title}</div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">New Date (IST)</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">New Time (IST)</label>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Update Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
