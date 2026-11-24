'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Video,
  MapPin,
  User,
  Users,
  ExternalLink,
  Edit2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Building2,
  Lock,
  History,
  AlertTriangle,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CalendarEvent, UnifiedCalendarItem } from '@/types/calendar';
import { useCalendar } from '@/context/CalendarContext';
import { formatDisplayDate } from '@/lib/taskSelectors';

interface EventDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: UnifiedCalendarItem | null;
  onOpenEdit: (event: CalendarEvent) => void;
}

export function EventDetailsModal({
  isOpen,
  onClose,
  item,
  onOpenEdit,
}: EventDetailsModalProps) {
  const { getEventById, completeCalendarItem, cancelEvent, rescheduleEvent } = useCalendar();

  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newStartTime, setNewStartTime] = useState('');
  const [newEndTime, setNewEndTime] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [isConfirmCancelOpen, setIsConfirmCancelOpen] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');

  if (!item) return null;

  const rawCalendarEvent = item.sourceModule === 'Calendar' ? getEventById(item.sourceId) : null;

  const handleStartReschedule = () => {
    setNewDate(item.date);
    setNewStartTime(item.startTime || '02:00 PM');
    setNewEndTime(item.endTime || '03:00 PM');
    setIsRescheduling(true);
  };

  const handleSaveReschedule = () => {
    if (!newDate || !rawCalendarEvent) return;
    rescheduleEvent(rawCalendarEvent.id, newDate, newStartTime, newEndTime, rescheduleReason);
    setIsRescheduling(false);
    onClose();
  };

  const handleConfirmCancel = () => {
    if (!rawCalendarEvent) return;
    cancelEvent(rawCalendarEvent.id, cancellationReason || 'Cancelled by staff');
    setIsConfirmCancelOpen(false);
    onClose();
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={item.title}
        description={`Originating from ${item.sourceModule} module • ${item.type}`}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            <div>
              {item.canComplete && item.status !== 'Completed' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    completeCalendarItem(item.id);
                    onClose();
                  }}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Completed</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {rawCalendarEvent && rawCalendarEvent.status !== 'Cancelled' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleStartReschedule}
                    className="gap-1.5 text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reschedule</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onOpenEdit(rawCalendarEvent);
                    }}
                    className="gap-1.5 text-xs font-semibold"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsConfirmCancelOpen(true)}
                    className="gap-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 hover:border-red-200"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel Event</span>
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Status & Timing Pill Bar */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs text-navy-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>{formatDisplayDate(item.date)}</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-slate-600 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {item.isAllDay ? 'All Day' : item.startTime || 'Scheduled'}
                  {item.endTime ? ` - ${item.endTime}` : ''}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {item.isPrivate && (
                <Badge variant="purple" size="sm">Confidential</Badge>
              )}
              {item.status === 'Completed' ? (
                <Badge variant="success" size="sm">Completed</Badge>
              ) : item.status === 'Cancelled' ? (
                <Badge variant="default" size="sm">Cancelled</Badge>
              ) : (
                <Badge variant="info" size="sm">Scheduled</Badge>
              )}
            </div>
          </div>

          {/* Inline Reschedule Form */}
          {isRescheduling && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3 animate-in fade-in-50">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase tracking-wider">
                <RotateCcw className="w-4 h-4" />
                <span>Reschedule Appointment</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-amber-900 block mb-1">
                    New Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full px-2.5 py-1 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-amber-900 block mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    placeholder="e.g. 03:00 PM"
                    className="w-full px-2.5 py-1 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-amber-900 block mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    placeholder="e.g. 04:00 PM"
                    className="w-full px-2.5 py-1 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                  />
                </div>
              </div>

              <div>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Optional reason for rescheduling..."
                  className="w-full px-2.5 py-1 text-xs bg-white border border-amber-300 rounded-lg text-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => setIsRescheduling(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleSaveReschedule}>
                  Save New Schedule
                </Button>
              </div>
            </div>
          )}

          {/* Description */}
          {item.description && (
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Description & Agenda
              </span>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50/50 p-3 rounded-lg border border-slate-100">
                {item.description}
              </p>
            </div>
          )}

          {/* Location / Meeting link */}
          {item.locationOrPlatform && (
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Location / Conference Platform
              </span>
              <div className="flex items-center gap-2 text-xs text-slate-800">
                {item.meetingUrl ? (
                  <a
                    href={item.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800 hover:underline font-semibold"
                  >
                    <Video className="w-4 h-4 text-indigo-500" />
                    <span>{item.locationOrPlatform}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-slate-700">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    <span>{item.locationOrPlatform}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Linked CRM Record */}
          {item.relatedRecord && (
            <div className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Linked CRM Entity
              </span>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-indigo-600">
                    {item.relatedRecord.module}
                  </span>
                  <p className="font-bold text-xs text-navy-900">
                    {item.relatedRecord.name}
                  </p>
                </div>
                {item.relatedRecord.href && (
                  <Link
                    href={item.relatedRecord.href}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                  >
                    <span>Open in {item.relatedRecord.module}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Attendees / Assignee */}
          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Assigned Staff / Participants ({item.participants.length})
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {item.participants.map((person) => (
                <span
                  key={person}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-slate-100 text-slate-700 border border-slate-200"
                >
                  <User className="w-3 h-3 text-slate-400" />
                  <span>{person}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Audit Trail (if calendar event) */}
          {rawCalendarEvent && rawCalendarEvent.activities.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <History className="w-3.5 h-3.5" />
                <span>Audit Trail</span>
              </span>
              <div className="space-y-1 text-xs text-slate-600 max-h-28 overflow-y-auto pr-1 scrollbar-thin">
                {rawCalendarEvent.activities.map((act) => (
                  <div key={act.id} className="text-[11px] leading-tight flex items-start gap-1">
                    <span className="font-semibold text-slate-700">{act.action}</span>
                    <span className="text-slate-400">by {act.actorName}</span>
                    <span className="text-slate-400">• {act.timestamp}</span>
                    {act.note && <span className="text-slate-500 italic ml-1">({act.note})</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Confirm Cancellation Dialog */}
      <ConfirmDialog
        isOpen={isConfirmCancelOpen}
        onClose={() => setIsConfirmCancelOpen(false)}
        onConfirm={handleConfirmCancel}
        title="Cancel Scheduled Event"
        message="Are you sure you want to cancel this event? It will remain in historical records with a Cancelled status."
        confirmLabel="Yes, Cancel Event"
        isDestructive={true}
      />
    </>
  );
}
