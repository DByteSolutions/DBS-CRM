'use client';

import React, { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Briefcase, LogOut, ExternalLink, CheckCircle2 } from 'lucide-react';
import { LiveAttendanceData, formatTime12, formatElapsed } from '@/hooks/useLiveAttendance';
import { useDismissable } from '@/hooks/useDismissable';

interface AttendancePopoverProps {
  isOpen: boolean;
  data: LiveAttendanceData | null;
  elapsedSeconds: number;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onCheckOut: () => void;
}

export function AttendancePopover({
  isOpen,
  data,
  elapsedSeconds,
  anchorRef,
  onClose,
  onCheckOut,
}: AttendancePopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useDismissable(isOpen, onClose, popoverRef, { returnFocusRef: anchorRef });

  if (!isOpen) return null;

  const isCheckedOut = data?.isCheckedOut || data?.widgetState === 'CHECKED_OUT' || data?.widgetState === 'FINALIZED';
  const canCheckOut =
    data?.isCheckedIn && !isCheckedOut && data?.widgetState === 'CHECKED_IN';

  const handleViewDetails = () => {
    // Navigate first, then close — avoids the race where onClose() unmounts
    // the element before the click completes.
    router.push('/my-attendance');
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-[100] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
      role="dialog"
      aria-label="Today's Attendance"
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-2 border-b border-slate-100 dark:border-slate-800">
        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Today's Attendance</p>
      </div>

      {/* Body */}
      <div className="px-4 py-3 space-y-2.5">
        {/* Check-in row */}
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
            <Clock className="w-3.5 h-3.5" />
            Check-in
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {formatTime12(data?.checkInTime ?? null)}
          </span>
        </div>

        {/* If checked out, show checkout and elapsed */}
        {isCheckedOut ? (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
                <LogOut className="w-3.5 h-3.5" />
                Check-out
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatTime12(data?.checkOutTime ?? null)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Total Elapsed</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {formatElapsed(elapsedSeconds)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Status</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3" />
                Checked Out
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-medium">
              <Briefcase className="w-3.5 h-3.5" />
              Work Mode
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {data?.workMode === 'Work From Home'
                ? 'WFH'
                : data?.workMode === 'Field Work'
                ? 'Field Work'
                : data?.workMode
                ? 'WFO'
                : '—'}
            </span>
          </div>
        )}
      </div>

      {/* Check Out button — only when eligible */}
      {canCheckOut && (
        <div className="px-4 pb-3">
          <button
            type="button"
            onClick={() => { onClose(); onCheckOut(); }}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white py-2.5 text-sm font-semibold transition-all active:scale-[0.98]"
          >
            <LogOut className="w-4 h-4" />
            Check Out
          </button>
        </div>
      )}

      {/* View Attendance Details — uses router.push to guarantee navigation
          before the popover unmounts via the pointerdown dismiss handler. */}
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={handleViewDetails}
          className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          <ExternalLink className="w-3 h-3" />
          View Attendance Details
        </button>
      </div>
    </div>
  );
}
