/**
 * Dream Byte Solutions — Centralized Employee Attendance Context
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceCorrectionEvent,
  AttendanceHoliday,
  AttendanceSchedule,
  AttendanceKpiSummary,
  AttendanceMonthlySummary,
  AttendanceDepartmentSummary,
  AttendanceFilterState,
} from '@/types/attendance';
import {
  INITIAL_ATTENDANCE_RECORDS,
  INITIAL_ATTENDANCE_CORRECTIONS,
  INITIAL_HOLIDAYS_2026,
  INITIAL_ATTENDANCE_SCHEDULE,
} from '@/mocks/attendance';
import { useTeam } from './TeamContext';
import { useHR } from './HRContext';
import { useRolePreview } from './RolePreviewContext';
import { useOptionalSettings } from './SettingsContext';
import {
  getIndiaToday,
  getIndiaCurrentMonth,
  calculateWorkDurationMinutes,
  isWeeklyOffDate,
  getHolidayForDate,
} from '@/lib/attendanceDateUtils';
import {
  isEmployeeEligibleForDate,
  deriveDailyAttendanceKpis,
  deriveMonthlyAttendanceSummaries,
  deriveDepartmentAttendanceSummaries,
  generateAttendanceCSV,
} from '@/lib/attendanceSelectors';

interface AttendanceContextType {
  records: AttendanceRecord[];
  corrections: AttendanceCorrectionEvent[];
  holidays: AttendanceHoliday[];
  schedule: AttendanceSchedule;
  selectedDate: string;
  selectedMonth: string;
  filterState: AttendanceFilterState;
  dailyKpis: AttendanceKpiSummary;
  monthlySummaries: AttendanceMonthlySummary[];
  departmentSummaries: AttendanceDepartmentSummary[];

  // Navigation & Filter setters
  setSelectedDate: (date: string) => void;
  setSelectedMonth: (month: string) => void;
  setFilterState: React.Dispatch<React.SetStateAction<AttendanceFilterState>>;
  resetFilters: () => void;

  // Marking Actions
  markAttendance: (
    employeeId: string,
    date: string,
    status: AttendanceStatus,
    details?: Partial<AttendanceRecord>
  ) => { success: boolean; error?: string };

  markBulkAttendance: (
    employeeIds: string[],
    date: string,
    status: AttendanceStatus,
    remarks?: string,
    correctionReason?: string
  ) => { success: boolean; updatedCount: number; error?: string };

  saveDailyRegister: (
    date: string,
    recordsToSave: Array<{
      employeeId: string;
      status: AttendanceStatus;
      checkInTime?: string;
      checkOutTime?: string;
      workArrangement?: AttendanceRecord['workArrangement'];
      remarks?: string;
    }>
  ) => { success: boolean; savedCount: number; error?: string };

  correctAttendance: (
    recordId: string,
    newStatus: AttendanceStatus,
    reason: string,
    updatedTimes?: { checkIn?: string; checkOut?: string }
  ) => { success: boolean; error?: string };

  // Data Selectors
  getRecordForDate: (employeeId: string, date: string) => AttendanceRecord | undefined;
  getDailyRecords: (date: string) => AttendanceRecord[];
  getEmployeeAttendanceHistory: (employeeId: string, month?: string) => AttendanceRecord[];
  exportAttendanceCSV: (type: 'daily' | 'monthly' | 'department') => string;

  // Role Permissions
  canMarkAttendance: boolean;
  canCorrectAttendance: boolean;
  canExportAttendance: boolean;
  isAuthorizedForAttendance: boolean;
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const { employees } = useTeam();
  const { hrRecords } = useHR();
  const { role } = useRolePreview();

  // State
  const optionalSettings = useOptionalSettings();
  const [records, setRecords] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE_RECORDS);
  const [corrections, setCorrections] = useState<AttendanceCorrectionEvent[]>(
    INITIAL_ATTENDANCE_CORRECTIONS
  );
  // Shared holidays and working schedule connected from System Settings
  const holidays = optionalSettings?.holidays || INITIAL_HOLIDAYS_2026;
  const schedule = optionalSettings?.attendanceScheduleContract || INITIAL_ATTENDANCE_SCHEDULE;

  const [selectedDate, setSelectedDate] = useState<string>('2026-11-24');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');

  const [filterState, setFilterState] = useState<AttendanceFilterState>({
    date: '2026-11-24',
    month: '2026-11',
    department: 'All',
    status: 'All',
    searchQuery: '',
  });

  // Role authorization: Super Admin and HR have full attendance control
  const isAuthorizedForAttendance = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'HR';
  }, [role]);

  const canMarkAttendance = isAuthorizedForAttendance;
  const canCorrectAttendance = isAuthorizedForAttendance;
  const canExportAttendance = isAuthorizedForAttendance;

  // Actor name for history
  const currentActorName = useMemo(() => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'Aditya Sharma (Founder & CEO)';
      case 'HR':
        return 'Neha Gupta (HR Lead)';
      case 'SALES_MANAGER':
        return 'Priya Verma (Sales Lead)';
      case 'PROJECT_MANAGER':
        return 'Rohan Mehta (Delivery Lead)';
      case 'FINANCE':
        return 'Kavita Rao (Finance Executive)';
      default:
        return 'Employee Preview User';
    }
  }, [role]);

  // Derived Daily KPIs
  const dailyKpis = useMemo(() => {
    return deriveDailyAttendanceKpis(
      records,
      employees,
      hrRecords,
      selectedDate,
      holidays,
      schedule
    );
  }, [records, employees, hrRecords, selectedDate, holidays, schedule]);

  // Derived Monthly Summaries
  const monthlySummaries = useMemo(() => {
    return deriveMonthlyAttendanceSummaries(
      records,
      employees,
      hrRecords,
      selectedMonth,
      holidays,
      schedule
    );
  }, [records, employees, hrRecords, selectedMonth, holidays, schedule]);

  // Derived Department Summaries
  const departmentSummaries = useMemo(() => {
    return deriveDepartmentAttendanceSummaries(monthlySummaries);
  }, [monthlySummaries]);

  // Reset filters
  const resetFilters = useCallback(() => {
    setFilterState({
      date: selectedDate,
      month: selectedMonth,
      department: 'All',
      status: 'All',
      searchQuery: '',
    });
  }, [selectedDate, selectedMonth]);

  // Single record getter
  const getRecordForDate = useCallback(
    (employeeId: string, date: string): AttendanceRecord | undefined => {
      return records.find((r) => r.employeeId === employeeId && r.date === date);
    },
    [records]
  );

  // Daily records getter
  const getDailyRecords = useCallback(
    (date: string): AttendanceRecord[] => {
      return records.filter((r) => r.date === date);
    },
    [records]
  );

  // Employee history getter
  const getEmployeeAttendanceHistory = useCallback(
    (employeeId: string, month?: string): AttendanceRecord[] => {
      return records
        .filter((r) => r.employeeId === employeeId && (!month || r.date.startsWith(month)))
        .sort((a, b) => b.date.localeCompare(a.date));
    },
    [records]
  );

  // Action: Mark single employee attendance
  const markAttendance = useCallback(
    (
      employeeId: string,
      date: string,
      status: AttendanceStatus,
      details?: Partial<AttendanceRecord>
    ): { success: boolean; error?: string } => {
      if (!canMarkAttendance) {
        return {
          success: false,
          error: 'Unauthorized: Marking attendance requires HR or Super Admin privileges.',
        };
      }

      const employee = employees.find((e) => e.id === employeeId);
      if (!employee) {
        return { success: false, error: 'Employee not found in organization roster.' };
      }

      const hrRecord = hrRecords.find((h) => h.employeeId === employeeId);
      const eligibility = isEmployeeEligibleForDate(employee, hrRecord, date);
      if (!eligibility.eligible) {
        return { success: false, error: eligibility.reason };
      }

      const recordId = `att-${employeeId}-${date}`;
      const existing = records.find((r) => r.id === recordId);

      // Duration & late calculations
      const checkIn = details?.checkInTime;
      const checkOut = details?.checkOutTime;
      const duration = calculateWorkDurationMinutes(checkIn, checkOut);

      let isLate = details?.isLateArrival || false;
      if (checkIn && schedule.standardCheckIn) {
        const [inH, inM] = checkIn.split(':').map((v) => parseInt(v, 10));
        const [stdH, stdM] = schedule.standardCheckIn.split(':').map((v) => parseInt(v, 10));
        if (inH * 60 + inM > stdH * 60 + stdM + schedule.lateThresholdMinutes) {
          isLate = true;
        }
      }

      const now = new Date().toISOString();

      const newRecord: AttendanceRecord = {
        id: recordId,
        employeeId,
        employeeName: employee.fullName,
        department: employee.department,
        designation: employee.designation,
        date,
        status,
        checkInTime: checkIn,
        checkOutTime: checkOut,
        workDurationMinutes: duration ?? undefined,
        isLateArrival: isLate,
        isEarlyDeparture: details?.isEarlyDeparture || false,
        workArrangement: details?.workArrangement || 'In Office',
        remarks: details?.remarks,
        markedBy: currentActorName,
        markedAt: now,
        isFinalized: details?.isFinalized ?? false,
        correctionCount: existing ? existing.correctionCount : 0,
      };

      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === recordId);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = newRecord;
          return updated;
        }
        return [...prev, newRecord];
      });

      return { success: true };
    },
    [canMarkAttendance, employees, hrRecords, records, schedule, currentActorName]
  );

  // Action: Bulk attendance marking
  const markBulkAttendance = useCallback(
    (
      employeeIds: string[],
      date: string,
      status: AttendanceStatus,
      remarks?: string,
      correctionReason?: string
    ): { success: boolean; updatedCount: number; error?: string } => {
      if (!canMarkAttendance) {
        return {
          success: false,
          updatedCount: 0,
          error: 'Unauthorized: Bulk marking requires HR or Super Admin privileges.',
        };
      }

      if (employeeIds.length === 0) {
        return { success: false, updatedCount: 0, error: 'No employees selected for bulk marking.' };
      }

      const now = new Date().toISOString();
      let updatedCount = 0;
      const newCorrections: AttendanceCorrectionEvent[] = [];

      setRecords((prev) => {
        const updated = [...prev];

        employeeIds.forEach((empId) => {
          const employee = employees.find((e) => e.id === empId);
          if (!employee) return;

          const hrRecord = hrRecords.find((h) => h.employeeId === empId);
          const eligibility = isEmployeeEligibleForDate(employee, hrRecord, date);
          if (!eligibility.eligible) return;

          const recordId = `att-${empId}-${date}`;
          const existingIdx = updated.findIndex((r) => r.id === recordId);

          if (existingIdx >= 0) {
            const existing = updated[existingIdx];
            if (existing.status !== status) {
              // Log correction event
              newCorrections.push({
                id: `cor-${Date.now()}-${empId}`,
                recordId,
                employeeId: empId,
                employeeName: employee.fullName,
                attendanceDate: date,
                previousStatus: existing.status,
                newStatus: status,
                correctionReason:
                  correctionReason || remarks || 'Bulk attendance update applied by HR.',
                correctedBy: currentActorName,
                timestamp: now,
              });

              updated[existingIdx] = {
                ...existing,
                status,
                remarks: remarks || existing.remarks,
                markedBy: currentActorName,
                markedAt: now,
                correctionCount: existing.correctionCount + 1,
              };
              updatedCount++;
            }
          } else {
            // New entry
            updated.push({
              id: recordId,
              employeeId: empId,
              employeeName: employee.fullName,
              department: employee.department,
              designation: employee.designation,
              date,
              status,
              remarks: remarks || `Bulk marked as ${status}`,
              markedBy: currentActorName,
              markedAt: now,
              isFinalized: false,
              correctionCount: 0,
            });
            updatedCount++;
          }
        });

        return updated;
      });

      if (newCorrections.length > 0) {
        setCorrections((prev) => [...newCorrections, ...prev]);
      }

      return { success: true, updatedCount };
    },
    [canMarkAttendance, employees, hrRecords, currentActorName]
  );

  // Action: Save Entire Daily Register with Validation Report
  const saveDailyRegister = useCallback(
    (
      date: string,
      recordsToSave: Array<{
        employeeId: string;
        status: AttendanceStatus;
        checkInTime?: string;
        checkOutTime?: string;
        workArrangement?: AttendanceRecord['workArrangement'];
        remarks?: string;
      }>
    ): { success: boolean; savedCount: number; error?: string } => {
      if (!canMarkAttendance) {
        return {
          success: false,
          savedCount: 0,
          error: 'Unauthorized: Saving daily register requires HR or Super Admin privileges.',
        };
      }

      const now = new Date().toISOString();
      let savedCount = 0;

      setRecords((prev) => {
        const nextRecords = [...prev];

        recordsToSave.forEach((item) => {
          const employee = employees.find((e) => e.id === item.employeeId);
          if (!employee) return;

          const hrRecord = hrRecords.find((h) => h.employeeId === item.employeeId);
          const eligibility = isEmployeeEligibleForDate(employee, hrRecord, date);
          if (!eligibility.eligible) return;

          const recordId = `att-${item.employeeId}-${date}`;
          const existingIdx = nextRecords.findIndex((r) => r.id === recordId);

          const duration = calculateWorkDurationMinutes(item.checkInTime, item.checkOutTime);

          const recordData: AttendanceRecord = {
            id: recordId,
            employeeId: item.employeeId,
            employeeName: employee.fullName,
            department: employee.department,
            designation: employee.designation,
            date,
            status: item.status,
            checkInTime: item.checkInTime,
            checkOutTime: item.checkOutTime,
            workDurationMinutes: duration ?? undefined,
            workArrangement: item.workArrangement || 'In Office',
            remarks: item.remarks,
            markedBy: currentActorName,
            markedAt: now,
            isFinalized: true, // Marked as saved/finalized
            correctionCount: existingIdx >= 0 ? nextRecords[existingIdx].correctionCount : 0,
          };

          if (existingIdx >= 0) {
            nextRecords[existingIdx] = recordData;
          } else {
            nextRecords.push(recordData);
          }
          savedCount++;
        });

        return nextRecords;
      });

      return { success: true, savedCount };
    },
    [canMarkAttendance, employees, hrRecords, currentActorName]
  );

  // Action: Attendance Correction with Mandatory Reason
  const correctAttendance = useCallback(
    (
      recordId: string,
      newStatus: AttendanceStatus,
      reason: string,
      updatedTimes?: { checkIn?: string; checkOut?: string }
    ): { success: boolean; error?: string } => {
      if (!canCorrectAttendance) {
        return {
          success: false,
          error: 'Unauthorized: Correcting attendance records requires HR or Super Admin privileges.',
        };
      }

      const trimmedReason = reason.trim();
      if (!trimmedReason || trimmedReason.length < 5) {
        return {
          success: false,
          error: 'A detailed correction reason (min 5 characters) is mandatory for audit accountability.',
        };
      }

      const record = records.find((r) => r.id === recordId);
      if (!record) {
        return { success: false, error: 'Target attendance record not found.' };
      }

      const now = new Date().toISOString();
      const newDuration = calculateWorkDurationMinutes(
        updatedTimes?.checkIn !== undefined ? updatedTimes.checkIn : record.checkInTime,
        updatedTimes?.checkOut !== undefined ? updatedTimes.checkOut : record.checkOutTime
      );

      // 1. Create append-only correction event
      const correctionEvent: AttendanceCorrectionEvent = {
        id: `cor-${Date.now()}-${record.employeeId}`,
        recordId,
        employeeId: record.employeeId,
        employeeName: record.employeeName,
        attendanceDate: record.date,
        previousStatus: record.status,
        newStatus,
        previousCheckIn: record.checkInTime,
        newCheckIn: updatedTimes?.checkIn !== undefined ? updatedTimes.checkIn : record.checkInTime,
        previousCheckOut: record.checkOutTime,
        newCheckOut: updatedTimes?.checkOut !== undefined ? updatedTimes.checkOut : record.checkOutTime,
        correctionReason: trimmedReason,
        correctedBy: currentActorName,
        timestamp: now,
      };

      // 2. Update record immutably
      setRecords((prev) =>
        prev.map((r) => {
          if (r.id === recordId) {
            return {
              ...r,
              status: newStatus,
              checkInTime: updatedTimes?.checkIn !== undefined ? updatedTimes.checkIn : r.checkInTime,
              checkOutTime: updatedTimes?.checkOut !== undefined ? updatedTimes.checkOut : r.checkOutTime,
              workDurationMinutes: newDuration ?? r.workDurationMinutes,
              markedBy: `${currentActorName} (Corrected)`,
              markedAt: now,
              isFinalized: true,
              correctionCount: r.correctionCount + 1,
            };
          }
          return r;
        })
      );

      setCorrections((prev) => [correctionEvent, ...prev]);

      return { success: true };
    },
    [canCorrectAttendance, records, currentActorName]
  );

  // Action: Export Attendance CSV
  const exportAttendanceCSV = useCallback(
    (type: 'daily' | 'monthly' | 'department'): string => {
      if (!canExportAttendance) {
        return '# Error: Unauthorized to export attendance records.';
      }

      if (type === 'daily') {
        const dailyRecords = records.filter((r) => r.date === selectedDate);
        return generateAttendanceCSV('daily', { dailyRecords, dateOrMonth: selectedDate });
      }

      if (type === 'monthly') {
        return generateAttendanceCSV('monthly', {
          monthlySummaries,
          dateOrMonth: selectedMonth,
        });
      }

      if (type === 'department') {
        return generateAttendanceCSV('department', {
          departmentSummaries,
          dateOrMonth: selectedMonth,
        });
      }

      return '# No data';
    },
    [canExportAttendance, records, selectedDate, selectedMonth, monthlySummaries, departmentSummaries]
  );

  return (
    <AttendanceContext.Provider
      value={{
        records,
        corrections,
        holidays,
        schedule,
        selectedDate,
        selectedMonth,
        filterState,
        dailyKpis,
        monthlySummaries,
        departmentSummaries,
        setSelectedDate,
        setSelectedMonth,
        setFilterState,
        resetFilters,
        markAttendance,
        markBulkAttendance,
        saveDailyRegister,
        correctAttendance,
        getRecordForDate,
        getDailyRecords,
        getEmployeeAttendanceHistory,
        exportAttendanceCSV,
        canMarkAttendance,
        canCorrectAttendance,
        canExportAttendance,
        isAuthorizedForAttendance,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error('useAttendance must be used within an AttendanceProvider');
  }
  return context;
}
