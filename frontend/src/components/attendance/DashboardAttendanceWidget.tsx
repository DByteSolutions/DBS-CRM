'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Briefcase, LogIn, LogOut, ExternalLink, CheckCircle2, Calendar, ChevronRight, Wifi, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLiveAttendance, formatTime12, formatElapsed } from '@/hooks/useLiveAttendance';

export function DashboardAttendanceWidget() {
  const {
    data,
    fetchState,
    elapsedSeconds,
    refresh,
    checkIn,
    checkInBusy,
    checkInError,
    checkout,
    checkoutBusy,
    checkoutError,
    verifyOfficeNetwork,
    verifyBusy,
    verifyError,
  } = useLiveAttendance(true);

  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [checkInSuccessVisible, setCheckInSuccessVisible] = useState(false);

  const handleCheckIn = async () => {
    try {
      await checkIn();
      setCheckInSuccessVisible(true);
      setTimeout(() => setCheckInSuccessVisible(false), 3000);
    } catch {
      // Error surfaced via checkInError
    }
  };

  const widgetState = data?.widgetState;
  const isCheckedIn =
    widgetState === 'CHECKED_IN' || widgetState === 'CHECKED_OUT' || widgetState === 'FINALIZED' || widgetState === 'PENDING_REVIEW';
  const isCheckedOut = widgetState === 'CHECKED_OUT' || widgetState === 'FINALIZED';
  const isNonWorking =
    widgetState === 'ON_LEAVE' ||
    widgetState === 'WEEKLY_OFF' ||
    widgetState === 'HOLIDAY';

  const handleCheckOut = async () => {
    if (isCheckingOut) return;
    setIsCheckingOut(true);
    setLocalError(null);
    try {
      await checkout();
      await refresh();
    } catch (err) {
      setLocalError(checkoutError ?? 'Checkout failed. Please try again.');
    } finally {
      setIsCheckingOut(false);
    }
  };

  // Format date for display
  const todayDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (fetchState === 'loading' || fetchState === 'idle') {
    return (
      <div className="crm-glass-card rounded-2xl p-5 flex items-center justify-center min-h-[200px]">
        <div className="flex items-center gap-2 text-xs text-[#7C879B]">
          <div className="w-4 h-4 border-2 border-[#4655F5] border-t-transparent rounded-full animate-spin" />
          Loading attendance...
        </div>
      </div>
    );
  }

  if (fetchState === 'error') {
    return (
      <div className="crm-glass-card rounded-2xl p-5 flex flex-col items-center justify-center min-h-[200px]">
        <Clock className="w-8 h-8 text-[#7C879B] mb-2" />
        <p className="text-xs text-[#7C879B] mb-3">Unable to load attendance</p>
        <button
          onClick={() => void refresh()}
          className="text-xs font-semibold text-[#4655F5] hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="crm-glass-card rounded-2xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[#202844]">Today's Attendance</h2>
            <p className="text-[11px] text-[#64718A]">{todayDate}</p>
          </div>
        </div>
        <Link
          href="/my-attendance"
          className="text-xs font-semibold text-[#4655F5] hover:text-[#3546E8]"
        >
          View All →
        </Link>
      </div>

      {/* Content */}
      {isNonWorking ? (
        <div className="flex flex-col items-center justify-center py-6">
          <div className="w-12 h-12 rounded-full bg-[#F4F5FF] flex items-center justify-center mb-3">
            <CheckCircle2 className="w-6 h-6 text-[#8556F6]" />
          </div>
          <p className="text-sm font-semibold text-[#202844] mb-1">
            {widgetState === 'ON_LEAVE' ? 'On Leave' : widgetState === 'WEEKLY_OFF' ? 'Weekly Off' : 'Holiday'}
          </p>
          <p className="text-xs text-[#7C879B]">No attendance required today</p>
        </div>
      ) : !isCheckedIn || !data?.checkInAt ? (
        data?.networkVerification?.requiresNetworkVerification ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA] dark:border-[#334155]">
              <span className="text-xs text-[#64718A]">Work Mode</span>
              <span className="text-xs font-semibold text-[#202844]">WFO</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA] dark:border-[#334155]">
              <span className="text-xs text-[#64718A]">Check-in</span>
              <span className="text-xs font-semibold text-amber-600 dark:text-[#FBBF24]">Not Recorded</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA] dark:border-[#334155]">
              <span className="text-xs text-[#64718A]">Network Status</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-[#FBBF24] bg-amber-50 dark:bg-[#F59E0B]/15 px-2 py-0.5 rounded-full border border-amber-200 dark:border-[#F59E0B]/30">
                <Wifi className="w-3 h-3" />
                Verification Required
              </span>
            </div>
            {verifyError && (
              <p className="text-[11px] text-rose-600 dark:text-[#F87171]">{verifyError}</p>
            )}
            <button
              type="button"
              disabled={verifyBusy}
              onClick={() => void verifyOfficeNetwork()}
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
            <div className="text-center">
              <Link
                href="/requests"
                className="text-[11px] font-semibold text-[#4655F5] dark:text-[#818CF8] hover:underline"
              >
                Request Attendance Regularization
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-6">
            <div className="w-12 h-12 rounded-full bg-[#FFF4E0] flex items-center justify-center mb-3">
              <Clock className="w-6 h-6 text-[#E8A23D]" />
            </div>
            <p className="text-sm font-semibold text-[#202844] mb-1">Not Checked In</p>
            <p className="text-xs text-[#7C879B] mb-4">Tap Check In to mark your attendance</p>
            <button
              type="button"
              onClick={() => void handleCheckIn()}
              disabled={checkInBusy}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600 text-white px-6 py-2.5 text-xs font-semibold transition-all active:scale-[0.98]',
                checkInBusy && 'opacity-70 cursor-not-allowed'
              )}
            >
              {checkInBusy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Checking in...
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  Check In
                </>
              )}
            </button>
            {checkInSuccessVisible && (
              <p className="text-xs font-semibold text-[#0CA58A] mt-3">Checked in! Have a great day.</p>
            )}
            {checkInError && (
              <p className="text-xs text-[#DC526A] mt-2 text-center">{checkInError}</p>
            )}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* Check-in row */}
          <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA]">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#7C879B]" />
              <span className="text-xs text-[#64718A]">Check-in</span>
            </div>
            <span className="text-xs font-semibold text-[#202844]">
              {formatTime12(data?.checkInTime ?? null)}
            </span>
          </div>

          {/* Work mode */}
          <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA]">
            <div className="flex items-center gap-2">
              <Briefcase className="w-3.5 h-3.5 text-[#7C879B]" />
              <span className="text-xs text-[#64718A]">Work Mode</span>
            </div>
            <span className="text-xs font-semibold text-[#202844]">
              {data?.workMode === 'Work From Home' ? 'WFH' : data?.workMode === 'Field Work' ? 'Field Work' : 'WFO'}
            </span>
          </div>

          {/* If checked out, show checkout and elapsed */}
          {isCheckedOut ? (
            <>
              <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA]">
                <div className="flex items-center gap-2">
                  <LogOut className="w-3.5 h-3.5 text-[#7C879B]" />
                  <span className="text-xs text-[#64718A]">Check-out</span>
                </div>
                <span className="text-xs font-semibold text-[#202844]">
                  {formatTime12(data?.checkOutTime ?? null)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-xs text-[#64718A]">Working Hours</span>
                <span className="text-xs font-semibold text-[#202844]">
                  {formatElapsed(elapsedSeconds)}
                </span>
              </div>
              <div className="flex items-center justify-center py-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0CA58A] bg-[#E5F8F3] px-3 py-1.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" />
                  Checked Out
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Attendance status */}
              <div className="flex items-center justify-between py-2 border-b border-[#F1F3FA]">
                <span className="text-xs text-[#64718A]">Status</span>
                <span className="text-xs font-semibold text-[#202844]">
                  {data?.attendanceStatus || 'Present · Provisional'}
                </span>
              </div>

              {/* Check Out button */}
              <button
                type="button"
                onClick={handleCheckOut}
                disabled={isCheckingOut}
                className={cn(
                  'w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white py-2.5 text-xs font-semibold transition-all active:scale-[0.98]',
                  isCheckingOut && 'opacity-70 cursor-not-allowed'
                )}
              >
                {isCheckingOut ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    Check Out
                  </>
                )}
              </button>

              {/* Error */}
              {localError && (
                <p className="text-xs text-[#DC526A] text-center mt-2">{localError}</p>
              )}
            </>
          )}
        </div>
      )}

      {/* View Attendance Details link */}
      <div className="mt-4 pt-3 border-t border-[#F1F3FA]">
        <Link
          href="/my-attendance"
          className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#4655F5] hover:text-[#3546E8]"
        >
          <ExternalLink className="w-3 h-3" />
          View Attendance Details
        </Link>
      </div>
    </div>
  );
}
