'use client';

import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Video,
  User,
  Building2,
  Lock,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  CalendarEvent,
  CalendarEventType,
  EventPriority,
  RelatedCRMModule,
  CalendarReminder,
  CALENDAR_EVENT_TYPES,
  EVENT_PRIORITIES,
  CreateEventInput,
  UpdateEventInput,
} from '@/types/calendar';
import { useCalendar } from '@/context/CalendarContext';
import { useTeam } from '@/context/TeamContext';
import { ScheduleConflictWarning } from './ScheduleConflictWarning';

interface EventFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventToEdit?: CalendarEvent | null;
  defaultDate?: string;
  defaultTime?: string;
}

export function EventFormModal({
  isOpen,
  onClose,
  eventToEdit,
  defaultDate,
  defaultTime,
}: EventFormModalProps) {
  const { createEvent, updateEvent, checkConflict } = useCalendar();
  const { employees, teams } = useTeam();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CalendarEventType>('Meeting');
  const [priority, setPriority] = useState<EventPriority>('Medium');
  const [isAllDay, setIsAllDay] = useState(false);
  const [date, setDate] = useState(defaultDate || '2026-11-24');
  const [startTime, setStartTime] = useState(defaultTime || '02:00 PM');
  const [endTime, setEndTime] = useState('03:00 PM');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [teamId, setTeamId] = useState<string>('');
  const [locationOrPlatform, setLocationOrPlatform] = useState('Google Meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [relatedModule, setRelatedModule] = useState<RelatedCRMModule>('General');
  const [relatedName, setRelatedName] = useState('');
  const [reminderPreference, setReminderPreference] = useState<CalendarReminder>('15_min_before');
  const [isPrivate, setIsPrivate] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (eventToEdit) {
      setTitle(eventToEdit.title);
      setDescription(eventToEdit.description || '');
      setType(eventToEdit.type);
      setPriority(eventToEdit.priority);
      setIsAllDay(eventToEdit.isAllDay);
      setDate(eventToEdit.date);
      setStartTime(eventToEdit.startTime || '02:00 PM');
      setEndTime(eventToEdit.endTime || '03:00 PM');
      setSelectedParticipantIds(eventToEdit.participants.map((p) => p.employeeId));
      setTeamId(eventToEdit.teamId || '');
      setLocationOrPlatform(eventToEdit.locationOrPlatform || 'Google Meet');
      setMeetingUrl(eventToEdit.meetingUrl || '');
      setRelatedModule(eventToEdit.relatedRecord?.module || 'General');
      setRelatedName(eventToEdit.relatedRecord?.name || '');
      setReminderPreference(eventToEdit.reminderPreference || '15_min_before');
      setIsPrivate(!!eventToEdit.isPrivate);
      setErrors({});
    } else {
      setTitle('');
      setDescription('');
      setType('Meeting');
      setPriority('Medium');
      setIsAllDay(false);
      setDate(defaultDate || '2026-11-24');
      setStartTime(defaultTime || '02:00 PM');
      setEndTime('03:00 PM');
      setSelectedParticipantIds(employees.length > 0 ? [employees[0].id] : []);
      setTeamId('');
      setLocationOrPlatform('Google Meet');
      setMeetingUrl('');
      setRelatedModule('General');
      setRelatedName('');
      setReminderPreference('15_min_before');
      setIsPrivate(false);
      setErrors({});
    }
  }, [eventToEdit, defaultDate, defaultTime, employees, isOpen]);

  // Live Conflict Detection
  const conflictInfo = React.useMemo(() => {
    if (isAllDay || !startTime || !endTime || selectedParticipantIds.length === 0) {
      return { hasConflict: false };
    }
    return checkConflict(date, startTime, endTime, selectedParticipantIds, eventToEdit?.id);
  }, [date, startTime, endTime, selectedParticipantIds, isAllDay, eventToEdit, checkConflict]);

  const toggleParticipant = (empId: string) => {
    setSelectedParticipantIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Event title is required.';
    } else if (title.trim().length < 4) {
      errs.title = 'Title should be at least 4 characters long.';
    }

    if (!date) {
      errs.date = 'Date is required.';
    }

    if (!isAllDay) {
      if (!startTime) errs.startTime = 'Start time is required.';
      if (!endTime) errs.endTime = 'End time is required.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      if (eventToEdit) {
        const updates: UpdateEventInput = {
          title: title.trim(),
          description: description.trim(),
          type,
          priority,
          isAllDay,
          date,
          startTime: isAllDay ? undefined : startTime,
          endTime: isAllDay ? undefined : endTime,
          participantEmployeeIds: selectedParticipantIds,
          teamId: teamId || undefined,
          locationOrPlatform: locationOrPlatform.trim() || undefined,
          meetingUrl: meetingUrl.trim() || undefined,
          relatedRecord: relatedName.trim()
            ? {
                module: relatedModule,
                name: relatedName.trim(),
                href: eventToEdit.relatedRecord?.href,
              }
            : undefined,
          reminderPreference,
          isPrivate,
        };
        updateEvent(eventToEdit.id, updates);
      } else {
        const input: CreateEventInput = {
          title: title.trim(),
          description: description.trim(),
          type,
          priority,
          isAllDay,
          date,
          startTime: isAllDay ? undefined : startTime,
          endTime: isAllDay ? undefined : endTime,
          participantEmployeeIds: selectedParticipantIds,
          teamId: teamId || undefined,
          locationOrPlatform: locationOrPlatform.trim() || undefined,
          meetingUrl: meetingUrl.trim() || undefined,
          relatedRecord: relatedName.trim()
            ? {
                module: relatedModule,
                name: relatedName.trim(),
              }
            : undefined,
          reminderPreference,
          isPrivate,
        };
        createEvent(input);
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
      title={eventToEdit ? 'Edit Scheduled Event' : 'Schedule New Event'}
      description={
        eventToEdit
          ? 'Modify event specifications, participants, or timetable.'
          : 'Plan an appointment, meeting, or client follow-up in IST.'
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
            <Calendar className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : eventToEdit ? 'Save Changes' : 'Schedule Event'}</span>
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <FormField label="Event Title" required error={errors.title}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Discovery Call with Acme Corp Stakeholders"
            autoFocus
          />
        </FormField>

        {/* Type & Priority */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Event Type" required>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as CalendarEventType)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {CALENDAR_EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Priority Level">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as EventPriority)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {EVENT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} Priority
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {/* Date & Timings */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-navy-900">
              Date & Time (Asia/Kolkata)
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={isAllDay}
                onChange={(e) => setIsAllDay(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30"
              />
              <span>All-Day Event</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Date" required error={errors.date}>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </FormField>

            {!isAllDay && (
              <>
                <FormField label="Start Time" error={errors.startTime}>
                  <Input
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="e.g. 02:30 PM"
                  />
                </FormField>

                <FormField label="End Time" error={errors.endTime}>
                  <Input
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    placeholder="e.g. 03:15 PM"
                  />
                </FormField>
              </>
            )}
          </div>
        </div>

        {/* Schedule Conflict Warning */}
        <ScheduleConflictWarning conflict={conflictInfo} />

        {/* Participants Selection */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-navy-900">
            Select Participants ({selectedParticipantIds.length} selected)
          </label>
          <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50/50 scrollbar-thin">
            {employees.map((emp) => {
              const isSelected = selectedParticipantIds.includes(emp.id);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => toggleParticipant(emp.id)}
                  className={`flex items-center gap-2 p-1.5 rounded-lg text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold'
                      : 'hover:bg-white text-slate-700'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[9px] flex items-center justify-center shrink-0">
                    {emp.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <span className="truncate">{emp.fullName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Location & Meeting URL */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Location or Platform">
            <Input
              value={locationOrPlatform}
              onChange={(e) => setLocationOrPlatform(e.target.value)}
              placeholder="e.g. Google Meet, Room Alpha, Zoom"
            />
          </FormField>

          <FormField label="Meeting URL (Optional)">
            <Input
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/..."
            />
          </FormField>
        </div>

        {/* Related CRM Module */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
          <FormField label="Link CRM Record">
            <select
              value={relatedModule}
              onChange={(e) => setRelatedModule(e.target.value as RelatedCRMModule)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="General">General / Internal</option>
              <option value="Lead">Lead</option>
              <option value="Deal">Deal</option>
              <option value="Client">Client</option>
              <option value="Project">Project</option>
            </select>
          </FormField>

          <div className="sm:col-span-2">
            <FormField label="Record Name / Entity">
              <Input
                value={relatedName}
                onChange={(e) => setRelatedName(e.target.value)}
                placeholder="e.g. Acme Corp Suite or FinPulse Systems"
              />
            </FormField>
          </div>
        </div>

        {/* Privacy & Reminder Preferences */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Reminder Preference">
            <select
              value={reminderPreference}
              onChange={(e) => setReminderPreference(e.target.value as CalendarReminder)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="None">None</option>
              <option value="At_event_time">At event time</option>
              <option value="15_min_before">15 minutes before</option>
              <option value="30_min_before">30 minutes before</option>
              <option value="1_hour_before">1 hour before</option>
              <option value="1_day_before">1 day before</option>
            </select>
          </FormField>

          <div className="flex items-center pt-6">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30"
              />
              <span className="flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Confidential (HR / Finance / Private)</span>
              </span>
            </label>
          </div>
        </div>

        {/* Description */}
        <FormField label="Description & Agenda Notes">
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add meeting agenda, discussion topics, or preparation notes..."
          />
        </FormField>
      </form>
    </Modal>
  );
}
