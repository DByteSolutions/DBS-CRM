/**
 * Dream Byte Solutions — Notification Preferences
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { NotificationPreferenceSettings as NotificationType } from '@/types/settings';
import { Bell, Save, Undo2, Check, AlertCircle, Mail, MessageSquare, Smartphone, Clock } from 'lucide-react';

export const NotificationPreferences: React.FC = () => {
  const { notifications, updateNotificationPreferences } = useSettings();

  const [draft, setDraft] = useState<NotificationType>(notifications);
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  useEffect(() => {
    setDraft(notifications);
  }, [notifications]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(notifications);

  const handleToggle = (field: keyof NotificationType) => {
    setDraft((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleTimingChange = (value: NotificationType['reminderTiming']) => {
    setDraft((prev) => ({ ...prev, reminderTiming: value }));
  };

  const handleReset = () => {
    setDraft(notifications);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateNotificationPreferences(draft, 'Updated in-app reminder preferences');
    if (res.success) {
      setIsSavedRecently(true);
      setTimeout(() => setIsSavedRecently(false), 3000);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600" />
              Notification & Operational Alert Preferences
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tune in-app reminder thresholds, digest cadences, and review deferred backend delivery readiness.
            </p>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="submit"
              disabled={!isDirty}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavedRecently ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Saved!
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: In-App Reminder Thresholds */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              In-App Workspace Reminders
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Reminder Timing:</span>
              <select
                value={draft.reminderTiming}
                onChange={(e) => handleTimingChange(e.target.value as NotificationType['reminderTiming'])}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden"
              >
                <option value="Morning (09:00 AM IST)">Morning (09:00 AM IST)</option>
                <option value="Afternoon (02:00 PM IST)">Afternoon (02:00 PM IST)</option>
                <option value="Immediate on change">Immediate on Trigger</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {/* Toggle 1: Global Preview */}
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 block">
                  Enable In-App Reminder Popups
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Displays operational reminder badges on top navigation header.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableInAppPreview}
                  onChange={() => handleToggle('enableInAppPreview')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {/* Toggle 2: Tasks */}
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 block">
                  Task Due-Date Reminders
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Notifies assigned squad members 24h prior to action item deadlines.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.taskDueReminders}
                  onChange={() => handleToggle('taskDueReminders')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {/* Toggle 3: Leads */}
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 block">
                  Lead Follow-up Cadence Alerts
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Flags qualified prospects exceeding scheduled follow-up interval.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.leadFollowupReminders}
                  onChange={() => handleToggle('leadFollowupReminders')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {/* Toggle 4: Invoices */}
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 block">
                  Invoice Due & Overdue Receivables Alerts
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Alerts finance officers when issued client invoices cross commercial due date.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.invoiceDueAlerts}
                  onChange={() => handleToggle('invoiceDueAlerts')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {/* Toggle 5: Attendance */}
            <div className="py-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-900 block">
                  Incomplete Daily Attendance Reminders
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Alerts HR personnel when scheduled working day contains unrecorded &quot;Not Marked&quot; staff.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.attendanceAlerts}
                  onChange={() => handleToggle('attendanceAlerts')}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: External Communication Delivery Channels */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              External Delivery Channels (Deferred Integration)
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
              Backend Phase Scope
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Direct dispatching across external protocols requires production SMTP credentials, Twilio SMS gateways, and Meta WhatsApp Business APIs.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-slate-400" />
                  Email Dispatcher
                </span>
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                SMTP mail gateway configuration deferred to backend integration.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Smartphone className="h-4 w-4 text-slate-400" />
                  SMS Gateway
                </span>
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                SMS carrier connector available after cloud microservices rollout.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4 text-slate-400" />
                  WhatsApp Business
                </span>
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                  Read-Only
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Meta Cloud API webhooks deferred to backend microservice phase.
              </p>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
