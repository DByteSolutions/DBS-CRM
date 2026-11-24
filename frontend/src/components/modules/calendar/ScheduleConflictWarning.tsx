'use client';

import React from 'react';
import { AlertTriangle, Clock, User, ShieldAlert } from 'lucide-react';
import { ScheduleConflictWarningInfo } from '@/types/calendar';

interface ScheduleConflictWarningProps {
  conflict: ScheduleConflictWarningInfo;
}

export function ScheduleConflictWarning({ conflict }: ScheduleConflictWarningProps) {
  if (!conflict.hasConflict) return null;

  return (
    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5 animate-in fade-in-50 duration-150">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
          Potential Schedule Conflict Detected
        </span>
      </div>

      <p className="text-xs text-amber-800 leading-normal pl-6">
        {conflict.isPrivateWarning ? (
          <>
            <strong>{conflict.conflictingEmployeeName}</strong> already has a confidential scheduled commitment during this time slot ({conflict.timeSlot}).
          </>
        ) : (
          <>
            <strong>{conflict.conflictingEmployeeName}</strong> is already scheduled for &quot;
            <span className="font-semibold text-navy-900">{conflict.conflictingEventTitle}</span>&quot; during {conflict.timeSlot}.
          </>
        )}
      </p>

      <p className="text-[11px] text-amber-600 pl-6 italic">
        You may still proceed if this is an intentional overlap or co-hosted session.
      </p>
    </div>
  );
}
