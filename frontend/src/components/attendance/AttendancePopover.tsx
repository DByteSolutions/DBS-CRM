'use client';

import React, { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Briefcase, LogOut, ExternalLink, CheckCircle2, Wifi, AlertTriangle, RefreshCw, Loader2, FileCheck2 } from 'lucide-react';
import { LiveAttendanceData, formatTime12, formatElapsed } from '@/hooks/useLiveAttendance';
import { useDismissable } from '@/hooks/useDismissable';

interface AttendancePopoverProps {
  isOpen: boolean;
  data: LiveAttendanceData | null;
  elapsedSeconds: number;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onCheckOut: () => void;
  onVerifyNetwork?: () => Promise<unknown>;
  verifyBusy?: boolean;
  verifyError?: string | null;
  verifySuccess?: string | null;
}

export function AttendancePopover({
  isOpen,
  data,
  elapsedSeconds,
  anchorRef,
  onClose,
  onCheckOut,
  onVerifyNetwork,
  verifyBusy = false,
  verifyError = null,
  verifySuccess = null,
}: AttendancePopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useDismissable(isOpen, onClose, popoverRef, { returnFocusRef: anchorRef });

  if (!isOpen) return null;

  const isCheckedOut = data?.isCheckedOut || data?.widgetState === 'CHECKED_OUT';
  const canCheckOut =
    data?.isCheckedIn && !isCheckedOut && (data?.widgetState === 'CHECKED_IN' || data?.widgetState === 'FINALIZED');
  const needsNetworkVerification =
    !data?.isCheckedIn &&
    !isCheckedOut &&
    Boolean(data?.networkVerification?.requiresNetworkVerification);
  const netDecision = data?.networkVerification?.decision;

  const handleViewDetails = () => {
    // Navigate first, then close — avoids the race where onClose() unmounts
    // the element before the click completes.
    router.push('/my-attendance');
    onClose();
  };

  const handleRequestRegularization = () => {
    router.push('/requests');
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-full mt-2 w-80 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#334155] shadow-2xl z-[100] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
      role="dialog"
      aria-label="Today's Attendance"
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-2 border-b border-slate-100 dark:border-[#334155] flex items-center justify-between">
        <p className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">Today&apos;s Attendance</p>
        {data?.checkInVerificationMethod === 'OFFICE_NETWORK' && data?.isCheckedIn && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-[#34D399] bg-emerald-50 dark:bg-[#10B981]/15 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-[#10B981]/30">
            <Wifi className="w-2.5 h-2.5" />
            Office Network Verified
          </span>
        )}
      </div>

      {/* Body */}
      {needsNetworkVerification ? (
        <div className="px-4 py-3.5 space-y-3">
          <div className="rounded-xl p-3 bg-amber-50/80 dark:bg-[#F59E0B]/10 border border-amber-200 dark:border-[#F59E0B]/30 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-[#FBBF24]">
              {netDecision === 'NETWORK_VERIFICATION_UNAVAILABLE' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <Wifi className="w-4 h-4 shrink-0" />
              )}
              <span>
                {netDecision === 'NETWORK_VERIFICATION_UNAVAILABLE'
                  ? 'Verification Temporarily Unavailable'
                  : verifyError || netDecision === 'NETWORK_REVIEW_REQUIRED'
                  ? 'Office Network Not Recognized'
                  : 'Office Network Verification Required'}
              </span>
            </div>
            <p className="text-[11px] text-amber-900/80 dark:text-[#CBD5E1] leading-relaxed">
              {netDecision === 'NETWORK_VERIFICATION_UNAVAILABLE'
                ? 'Office network verification is temporarily unavailable. Your CRM access is unaffected.'
                : netDecision === 'NETWORK_REVIEW_REQUIRED'
                ? 'Your current office connection is awaiting security review before it can authorize WFO check-in.'
                : verifyError
                ? verifyError
                : "Your assigned work mode is Work From Office. Connect to an authorized Dream Byte Solutions office network to record today's attendance."}
            </p>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Status</span>
            <span className="font-semibold text-amber-700 dark:text-[#FBBF24]">Not Checked In</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Work Mode</span>
            <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">WFO</span>
          </div>

          {onVerifyNetwork && (
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void onVerifyNetwork()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#4655F5] dark:bg-[#6366F1] hover:bg-[#3546E8] dark:hover:bg-[#4F46E5] disabled:opacity-60 text-white py-2.5 text-xs font-semibold transition-all cursor-pointer"
            >
              {verifyBusy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Verifying your office network...</span>
                </>
              ) : verifyError ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Verification</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Verify Office Network</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleRequestRegularization}
            className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1F2937] hover:bg-slate-100 dark:hover:bg-[#334155] text-slate-700 dark:text-[#CBD5E1] py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Request Attendance Regularization</span>
          </button>
        </div>
      ) : (
        <div className="px-4 py-3 space-y-2.5">
          {verifySuccess && (
            <div className="rounded-xl px-3 py-2 bg-emerald-50 dark:bg-[#10B981]/15 border border-emerald-200 dark:border-[#10B981]/30 text-[11px] font-medium text-emerald-700 dark:text-[#34D399]">
              {verifySuccess}
            </div>
          )}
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
      )}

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
