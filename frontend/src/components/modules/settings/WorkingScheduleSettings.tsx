/**
 * Dream Byte Solutions — Working Hours & Shift Settings
 * Phase 2 — Step 2.16A-SYS Complete System Settings Frontend UI
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { WorkingScheduleSettings as ScheduleType } from '@/types/settings';
import {
  deriveWeeklyOffDays,
  calculateNetShiftDurationMinutes,
  formatMinutesToDisplay,
} from '@/lib/settingsSelectors';
import {
  CalendarClock,
  Save,
  Undo2,
  AlertCircle,
  Check,
  Clock,
  Calendar,
  CheckCircle2,
} from 'lucide-react';

const WEEKDAYS = [
  { index: 1, label: 'Monday', short: 'Mon' },
  { index: 2, label: 'Tuesday', short: 'Tue' },
  { index: 3, label: 'Wednesday', short: 'Wed' },
  { index: 4, label: 'Thursday', short: 'Thu' },
  { index: 5, label: 'Friday', short: 'Fri' },
  { index: 6, label: 'Saturday', short: 'Sat' },
  { index: 0, label: 'Sunday', short: 'Sun' },
];

export const WorkingScheduleSettings: React.FC = () => {
  const { workingSchedule, updateWorkingSchedule, canEditCategory } = useSettings();
  const isEditable = canEditCategory('working_schedule');

  const [draft, setDraft] = useState<ScheduleType>(workingSchedule);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSavedRecently, setIsSavedRecently] = useState(false);

  useEffect(() => {
    setDraft(workingSchedule);
  }, [workingSchedule]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(workingSchedule);

  const toggleWorkingDay = (dayIndex: number) => {
    if (!isEditable) return;
    setDraft((prev) => {
      const exists = prev.workingDays.includes(dayIndex);
      let updated: number[];
      if (exists) {
        updated = prev.workingDays.filter((d) => d !== dayIndex);
      } else {
        updated = [...prev.workingDays, dayIndex].sort();
      }
      return {
        ...prev,
        workingDays: updated,
        weeklyOffDays: deriveWeeklyOffDays(updated),
      };
    });
    if (errors.workingDays) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.workingDays;
        return copy;
      });
    }
  };

  const handleFieldChange = (field: keyof ScheduleType, value: unknown) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleReset = () => {
    setDraft(workingSchedule);
    setErrors({});
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditable) return;

    const res = updateWorkingSchedule(draft, 'Updated operational shift timings and workdays');
    if (!res.success) {
      if (res.errors) setErrors(res.errors);
      return;
    }

    setErrors({});
    setIsSavedRecently(true);
    setTimeout(() => setIsSavedRecently(false), 3000);
  };

  const netDurationMinutes = calculateNetShiftDurationMinutes(
    draft.workdayStart,
    draft.workdayEnd,
    Number(draft.breakDurationMinutes) || 0
  );

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Category Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-indigo-600" />
              Working Hours & Attendance Schedule
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure organizational working days, office check-in/out hours, break allowances, and late arrival grace periods.
            </p>
          </div>

          {isEditable && (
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
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6">
        {/* Section 1: Weekly Workday Configuration */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Operational Working Days ({draft.workingDays.length} Days Active)
            </h3>
            <span className="text-xs text-slate-500">
              Weekly Offs: <strong className="text-slate-800">{draft.weeklyOffDays.length} Days</strong>
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Select the active working days for Dream Byte Solutions. Non-selected days evaluate automatically as Weekly Off (WO).
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {WEEKDAYS.map((day) => {
              const isWorking = draft.workingDays.includes(day.index);
              return (
                <button
                  key={day.index}
                  type="button"
                  disabled={!isEditable}
                  onClick={() => toggleWorkingDay(day.index)}
                  className={`flex flex-col items-center justify-center rounded-xl p-3 border transition-all text-center ${
                    isWorking
                      ? 'border-indigo-300 bg-indigo-50/80 text-indigo-900 shadow-2xs font-semibold'
                      : 'border-slate-200 bg-slate-50/60 text-slate-500 hover:border-slate-300'
                  } disabled:cursor-default`}
                >
                  <span className="text-xs font-bold">{day.short}</span>
                  <span className="text-[10px] mt-0.5">{day.label}</span>
                  <span
                    className={`mt-2 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                      isWorking ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isWorking ? 'Working' : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>

          {errors.workingDays && (
            <p className="mt-2 text-xs text-rose-600 flex items-center gap-1 font-medium">
              <AlertCircle className="h-3.5 w-3.5" /> {errors.workingDays}
            </p>
          )}
        </div>

        {/* Section 2: Shift Timings & Grace Period */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-400" />
              Standard Shift Timing & Duration
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Net Shift: {formatMinutesToDisplay(netDurationMinutes)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office Start Time (HH:MM) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draft.workdayStart}
                onChange={(e) => handleFieldChange('workdayStart', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.workdayStart
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
                placeholder="09:30"
              />
              {errors.workdayStart && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.workdayStart}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office End Time (HH:MM) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draft.workdayEnd}
                onChange={(e) => handleFieldChange('workdayEnd', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.workdayEnd
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
                placeholder="18:30"
              />
              {errors.workdayEnd && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.workdayEnd}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Break Duration (Minutes)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                disabled={!isEditable}
                value={draft.breakDurationMinutes}
                onChange={(e) => handleFieldChange('breakDurationMinutes', Number(e.target.value))}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.breakDurationMinutes
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              {errors.breakDurationMinutes && (
                <p className="mt-1 text-[11px] text-rose-600">{errors.breakDurationMinutes}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Late Grace Period (Minutes)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                disabled={!isEditable}
                value={draft.lateGraceMinutes}
                onChange={(e) => handleFieldChange('lateGraceMinutes', Number(e.target.value))}
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium shadow-2xs focus:outline-hidden ${
                  errors.lateGraceMinutes
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500'
                } disabled:bg-slate-50 disabled:text-slate-500`}
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Check-ins before {draft.workdayStart} + {draft.lateGraceMinutes}m are on-time
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Shift Identification */}
        <div className="pt-4 border-t border-slate-100">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-slate-400" />
            Shift Profile
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Shift Name
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draft.standardShiftName}
                onChange={(e) => handleFieldChange('standardShiftName', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Schedule Description
              </label>
              <input
                type="text"
                disabled={!isEditable}
                value={draft.scheduleDescription}
                onChange={(e) => handleFieldChange('scheduleDescription', e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium shadow-2xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Invariant Safeguard Notice */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-950 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-indigo-900">
              Attendance Module Contract & Historical Protection
            </p>
            <p className="text-[11px] leading-relaxed text-indigo-800">
              Modifying shift hours or working day allocations automatically updates the shared configuration
              contract consumed by <strong>AttendanceContext</strong> for subsequent attendance evaluations.
              Historical attendance records from previous dates remain strictly preserved and are never rewritten.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
};
