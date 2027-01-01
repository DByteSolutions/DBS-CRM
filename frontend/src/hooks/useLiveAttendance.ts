'use client';

/**
 * useLiveAttendance — shared real-data hook for the header timer and dashboard widget.
 *
 * Sources data from GET /attendance/me/today.
 * Check-in is manual only — the Check In button posts to /attendance/me/checkin.
 * The timer is a pure client-side calculation from the persisted checkInAt timestamp.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/apiClient';

export interface NetworkVerificationState {
  verified: boolean;
  decision:
    | 'APPROVED'
    | 'NETWORK_NOT_APPROVED'
    | 'NETWORK_REVIEW_REQUIRED'
    | 'NETWORK_VERIFICATION_UNAVAILABLE'
    | 'NOT_REQUIRED'
    | 'ALREADY_CHECKED_IN';
  networkId?: string;
  networkName?: string;
  verifiedAt?: string;
  requiresNetworkVerification: boolean;
  canRetry: boolean;
  reason?: string;
}

export interface LiveAttendanceData {
  attendanceDate: string;
  checkInTime: string | null;       // HH:MM  (display)
  checkOutTime: string | null;      // HH:MM  (display)
  checkInAt: string | null;         // ISO timestamp (authoritative)
  checkOutAt: string | null;        // ISO timestamp
  workMode: string;                 // 'Work From Office' | 'Work From Home' | 'Field Work'
  attendanceStatus: string;         // 'Present · Provisional' etc.
  finalizationState: string;        // 'PROVISIONAL' | 'PENDING_REVIEW' | 'FINALIZED'
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  isFinalized: boolean;
  workDurationMinutes: number | null;
  exceptionCodes: string[];
  widgetState:
    | 'NOT_CHECKED_IN'
    | 'CHECKED_IN'
    | 'CHECKED_OUT'
    | 'PENDING_REVIEW'
    | 'FINALIZED'
    | 'ON_LEAVE'
    | 'WEEKLY_OFF'
    | 'HOLIDAY';
  schedule: {
    workdayStart: string;
    workdayEnd: string;
    lateGraceMinutes: number;
  };
  checkInVerificationMethod?: 'STANDARD_LOGIN' | 'OFFICE_NETWORK' | null;
  verifiedOfficeNetworkName?: string | null;
  networkVerification?: NetworkVerificationState;
}

export type AttendanceFetchState = 'idle' | 'loading' | 'ready' | 'error';

interface UseLiveAttendanceReturn {
  data: LiveAttendanceData | null;
  fetchState: AttendanceFetchState;
  elapsedSeconds: number;         // live ticker — purely display, never persisted
  refresh: () => Promise<void>;
  checkIn: () => Promise<void>;
  checkInBusy: boolean;
  checkInError: string | null;
  checkInSuccess: string | null;
  checkout: () => Promise<void>;
  checkoutBusy: boolean;
  checkoutError: string | null;
  verifyOfficeNetwork: () => Promise<{ checkedIn: boolean; alreadyCheckedIn: boolean; decision: string }>;
  verifyBusy: boolean;
  verifyError: string | null;
  verifySuccess: string | null;
}

function computeElapsed(checkInAt: string | null, checkOutAt: string | null): number {
  if (!checkInAt) return 0;
  const start = new Date(checkInAt).getTime();
  const end = checkOutAt ? new Date(checkOutAt).getTime() : Date.now();
  return Math.max(0, Math.floor((end - start) / 1000));
}

export function useLiveAttendance(enabled = true): UseLiveAttendanceReturn {
  const [data, setData] = useState<LiveAttendanceData | null>(null);
  const [fetchState, setFetchState] = useState<AttendanceFetchState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [checkInSuccess, setCheckInSuccess] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dataRef = useRef<LiveAttendanceData | null>(null);
  dataRef.current = data;

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const refresh = useCallback(async () => {
    if (!enabled) return;
    setFetchState('loading');
    try {
      const result = await apiRequest<LiveAttendanceData>('/attendance/me/today');
      setData(result);
      setFetchState('ready');
      // Seed the elapsed counter immediately from server data
      setElapsedSeconds(computeElapsed(result.checkInAt, result.checkOutAt));
    } catch {
      setFetchState('error');
    }
  }, [enabled]);

  // Initial fetch + visibility-change re-sync
  useEffect(() => {
    if (!enabled) return;
    void refresh();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [enabled, refresh]);

  // ── Live tick — only while checked in and not yet checked out ─────────────
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    const shouldTick =
      data?.isCheckedIn &&
      !data?.isCheckedOut &&
      data?.checkInAt &&
      (data?.widgetState === 'CHECKED_IN' || data?.widgetState === 'FINALIZED');

    if (!shouldTick) {
      // If checked out, set final elapsed from persisted timestamps
      if (data) {
        setElapsedSeconds(computeElapsed(data.checkInAt, data.checkOutAt));
      }
      return;
    }

    timerRef.current = setInterval(() => {
      const d = dataRef.current;
      if (d?.checkInAt) {
        setElapsedSeconds(computeElapsed(d.checkInAt, null));
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [data?.isCheckedIn, data?.isCheckedOut, data?.checkInAt, data?.widgetState]);

  // ── Manual Check In ───────────────────────────────────────────────────────
  const checkIn = useCallback(async () => {
    if (checkInBusy) return;
    setCheckInBusy(true);
    setCheckInError(null);
    setCheckInSuccess(null);
    try {
      await apiRequest('/attendance/me/checkin', { method: 'POST' });
      // Re-fetch to get the server-recorded check-in time
      await refresh();
      setCheckInSuccess('Successfully checked in. Have a great working day!');
    } catch (err) {
      setCheckInError(err instanceof Error ? err.message : 'Check-in failed. Please try again.');
      throw err;
    } finally {
      setCheckInBusy(false);
    }
  }, [checkInBusy, refresh]);

  // ── Checkout ───────────────────────────────────────────────────────────────
  const checkout = useCallback(async () => {
    if (checkoutBusy) return;
    setCheckoutBusy(true);
    setCheckoutError(null);
    try {
      await apiRequest('/attendance/me/checkout', { method: 'POST' });
      // Re-fetch to get the final server-recorded checkout time
      await refresh();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
      throw err; // let the caller handle modal state
    } finally {
      setCheckoutBusy(false);
    }
  }, [checkoutBusy, refresh]);

  // ── Verify Office Network ──────────────────────────────────────────────────
  const verifyOfficeNetwork = useCallback(async () => {
    if (verifyBusy) {
      return {
        checkedIn: false,
        alreadyCheckedIn: false,
        decision: dataRef.current?.networkVerification?.decision ?? 'NETWORK_NOT_APPROVED',
      };
    }
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifySuccess(null);
    try {
      const result = await apiRequest<{
        checkedIn: boolean;
        alreadyCheckedIn: boolean;
        networkVerification: NetworkVerificationState;
        todayAttendance: LiveAttendanceData;
      }>('/attendance/verify-office-network', {
        method: 'POST',
        body: {},
      });

      if (result.todayAttendance) {
        setData(result.todayAttendance);
        setFetchState('ready');
        setElapsedSeconds(
          computeElapsed(result.todayAttendance.checkInAt, result.todayAttendance.checkOutAt)
        );
      } else {
        await refresh();
      }

      if (result.checkedIn) {
        setVerifySuccess('Office network verified. Your attendance has been checked in successfully.');
      } else if (result.alreadyCheckedIn) {
        setVerifySuccess('Attendance is already checked in for today.');
      } else if (result.networkVerification.decision === 'NETWORK_VERIFICATION_UNAVAILABLE') {
        setVerifyError('Office network verification is temporarily unavailable. Your CRM access is unaffected.');
      } else if (result.networkVerification.decision === 'NETWORK_REVIEW_REQUIRED') {
        setVerifyError('Your current office connection is awaiting security review.');
      } else {
        setVerifyError('Your current network is not registered as an authorized office connection.');
      }

      return {
        checkedIn: result.checkedIn,
        alreadyCheckedIn: result.alreadyCheckedIn,
        decision: result.networkVerification.decision,
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Office network verification is temporarily unavailable. Your CRM access is unaffected.';
      setVerifyError(msg);
      return {
        checkedIn: false,
        alreadyCheckedIn: false,
        decision: 'NETWORK_VERIFICATION_UNAVAILABLE',
      };
    } finally {
      setVerifyBusy(false);
    }
  }, [verifyBusy, refresh]);

  return {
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
  };
}

/** Format seconds as HH:MM:SS */
export function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Format HH:MM to 12-hour display */
export function formatTime12(hhmm: string | null): string {
  if (!hhmm) return '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}
