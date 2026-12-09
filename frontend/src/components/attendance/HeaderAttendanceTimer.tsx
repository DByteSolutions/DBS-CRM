'use client';

/**
 * HeaderAttendanceTimer
 *
 * Renders the compact green timer in the global CRM header.
 * Clicking it opens the AttendancePopover.
 * Uses useLiveAttendance — never creates attendance records.
 */

import React, { useRef, useState } from 'react';
import { CheckCircle2, Timer, Loader2, AlertCircle, Wifi, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLiveAttendance, formatElapsed } from '@/hooks/useLiveAttendance';
import { AttendancePopover } from './AttendancePopover';
import { CheckOutModal } from './CheckOutModal';

export function HeaderAttendanceTimer() {
  const {
    data,
    fetchState,
    elapsedSeconds,
    refresh,
    checkIn,
    checkInBusy,
    checkInError,
    checkInSuccess,
    checkout,
    checkoutBusy,
    checkoutError,
    verifyOfficeNetwork,
    verifyBusy,
    verifyError,
    verifySuccess,
  } = useLiveAttendance(true);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showCheckInSuccess, setShowCheckInSuccess] = useState(false);

  const timerBtnRef = useRef<HTMLButtonElement>(null);

  const widgetState = data?.widgetState;
  const isCheckedIn =
    widgetState === 'CHECKED_IN' || widgetState === 'CHECKED_OUT' || widgetState === 'FINALIZED' || widgetState === 'PENDING_REVIEW';
  const isCheckedOut = widgetState === 'CHECKED_OUT' || widgetState === 'FINALIZED';
  const isNonWorking =
    widgetState === 'ON_LEAVE' ||
    widgetState === 'WEEKLY_OFF' ||
    widgetState === 'HOLIDAY';

  const handleTimerClick = () => {
    if (fetchState === 'loading') return;
    setPopoverOpen((prev) => !prev);
  };

  const handleCheckOutRequest = () => {
    setLocalError(null);
    setModalOpen(true);
  };

  const handleManualCheckIn = async () => {
    try {
      await checkIn();
      setShowCheckInSuccess(true);
      // Hide success message after 3 seconds
      setTimeout(() => setShowCheckInSuccess(false), 3000);
    } catch {
      // Error is handled by the hook
    }
  };

  const handleConfirmCheckOut = async () => {
    try {
      await checkout();
      setModalOpen(false);
      setPopoverOpen(false);
    } catch {
      setLocalError(checkoutError ?? 'Checkout failed. Please try again.');
    }
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (fetchState === 'loading' || fetchState === 'idle') {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
        <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin" />
        <span className="text-xs text-slate-400 font-medium hidden sm:block">Syncing…</span>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────
  if (fetchState === 'error') {
    return (
      <button
        type="button"
        onClick={() => void refresh()}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        title="Retry attendance sync"
      >
        <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-xs text-slate-400 font-medium hidden sm:block">Unavailable</span>
      </button>
    );
  }

  // ── Non-working day (leave/weekly off/holiday) ─────────────────────────────
  if (isNonWorking) {
    const label =
      widgetState === 'ON_LEAVE'
        ? 'On Leave'
        : widgetState === 'WEEKLY_OFF'
        ? 'Weekly Off'
        : 'Holiday';
    return (
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</span>
      </div>
    );
  }

  // ── Not checked in ─────────────────────────────────────────────────────────
  if (!isCheckedIn || !data?.checkInAt) {
    if (data?.networkVerification?.requiresNetworkVerification) {
      return (
        <div className="relative">
          <button
            ref={timerBtnRef}
            type="button"
            onClick={handleTimerClick}
            aria-expanded={popoverOpen}
            aria-haspopup="dialog"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-[#F59E0B]/15 border border-amber-200 dark:border-[#F59E0B]/30 hover:bg-amber-100 dark:hover:bg-[#F59E0B]/25 transition-colors cursor-pointer"
          >
            <Wifi className="w-3.5 h-3.5 text-amber-600 dark:text-[#FBBF24] shrink-0" />
            <span className="text-xs font-semibold text-amber-800 dark:text-[#FBBF24] hidden sm:block">
              Verify Office Network
            </span>
          </button>

          <AttendancePopover
            isOpen={popoverOpen}
            data={data}
            elapsedSeconds={elapsedSeconds}
            anchorRef={timerBtnRef}
            onClose={() => setPopoverOpen(false)}
            onCheckOut={handleCheckOutRequest}
            onVerifyNetwork={verifyOfficeNetwork}
            verifyBusy={verifyBusy}
            verifyError={verifyError}
            verifySuccess={verifySuccess}
          />
        </div>
      );
    }

    // Manual Check In button for employees who haven't checked in today
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleManualCheckIn}
          disabled={checkInBusy}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-950/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="Check in for today"
        >
          {checkInBusy ? (
            <Loader2 className="w-3.5 h-3.5 text-green-600 dark:text-green-400 animate-spin shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 text-green-600 dark:text-green-400 shrink-0" />
          )}
          <span className="text-xs font-semibold text-green-700 dark:text-green-300 hidden sm:block">
            {checkInBusy ? 'Checking in...' : 'Check In'}
          </span>
        </button>
        {showCheckInSuccess && (
          <span className="text-xs font-medium text-green-600 dark:text-green-400 animate-pulse">
            Checked in!
          </span>
        )}
        {checkInError && (
          <span className="text-xs font-medium text-red-600 dark:text-red-400">
            Failed
          </span>
        )}
      </div>
    );
  }

  // ── Active timer (Checked In) ─────────────────────────────────────────────
  // ── Completed (Checked Out) ───────────────────────────────────────────────
  return (
    <>
      <div className="relative">
        <button
          ref={timerBtnRef}
          type="button"
          onClick={handleTimerClick}
          aria-expanded={popoverOpen}
          aria-haspopup="dialog"
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer',
            isCheckedOut
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/50'
              : 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-950/50'
          )}
        >
          {/* Icon */}
          {isCheckedOut ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <div className="w-4 h-4 shrink-0 flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            </div>
          )}

          {/* Label + timer */}
          <div className="flex flex-col items-start leading-none">
            <span className="text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isCheckedOut ? 'Checked Out' : 'Check In'}
            </span>
            <span className="font-mono text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {formatElapsed(elapsedSeconds)}
            </span>
          </div>
        </button>

        {/* Popover */}
        <AttendancePopover
          isOpen={popoverOpen}
          data={data}
          elapsedSeconds={elapsedSeconds}
          anchorRef={timerBtnRef}
          onClose={() => setPopoverOpen(false)}
          onCheckOut={handleCheckOutRequest}
          onVerifyNetwork={verifyOfficeNetwork}
          verifyBusy={verifyBusy}
          verifyError={verifyError}
          verifySuccess={verifySuccess}
        />
      </div>

      {/* Checkout confirmation modal */}
      <CheckOutModal
        isOpen={modalOpen}
        isBusy={checkoutBusy}
        error={localError}
        onCancel={() => { setModalOpen(false); setLocalError(null); }}
        onConfirm={() => void handleConfirmCheckOut()}
      />
    </>
  );
}
