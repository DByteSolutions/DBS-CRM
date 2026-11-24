/**
 * Dream Byte Solutions — Attendance Management Header Component
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 */

'use client';

import React from 'react';
import {
  CalendarCheck,
  Calendar,
  Layers,
  FileSpreadsheet,
  Download,
  Users,
  ChevronLeft,
  ChevronRight,
  History,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import { formatDisplayDate, getDayName } from '@/lib/attendanceDateUtils';

export type AttendanceTab =
  | 'daily'
  | 'monthly'
  | 'history'
  | 'reports'
  | 'corrections';

interface AttendanceHeaderProps {
  activeTab: AttendanceTab;
  onTabChange: (tab: AttendanceTab) => void;
  onOpenBulkModal: () => void;
  onExportClick: () => void;
}

export function AttendanceHeader({
  activeTab,
  onTabChange,
  onOpenBulkModal,
  onExportClick,
}: AttendanceHeaderProps) {
  const { selectedDate, setSelectedDate, canMarkAttendance, canExportAttendance } = useAttendance();

  // Helper to adjust date by +1 or -1 day
  const handleStepDay = (step: number) => {
    const [y, m, d] = selectedDate.split('-').map((v) => parseInt(v, 10));
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + step);
    const newY = dateObj.getFullYear();
    const newM = String(dateObj.getMonth() + 1).padStart(2, '0');
    const newD = String(dateObj.getDate()).padStart(2, '0');
    setSelectedDate(`${newY}-${newM}-${newD}`);
  };

  const tabs = [
    { id: 'daily' as const, label: 'Daily Attendance', icon: CalendarCheck },
    { id: 'monthly' as const, label: 'Monthly Register', icon: Calendar },
    { id: 'history' as const, label: 'Employee History', icon: Users },
    { id: 'reports' as const, label: 'Attendance Reports', icon: FileSpreadsheet },
    { id: 'corrections' as const, label: 'Change History', icon: History },
  ];

  return (
    <div className="space-y-4">
      {/* Title & Date Selector & Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 shadow-2xs">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Employee Attendance
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                  HR Module
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Mark daily attendance, review employee records and manage attendance reports.
              </p>
            </div>
          </div>
        </div>

        {/* Date Selector & Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Daily Date Navigation Widget */}
          {activeTab === 'daily' && (
            <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => handleStepDay(-1)}
                className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-md transition"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="px-2 text-center min-w-[140px]">
                <div className="text-xs font-bold text-slate-900">
                  {formatDisplayDate(selectedDate)}
                </div>
                <div className="text-[10px] text-slate-500 font-medium">
                  {getDayName(selectedDate, false)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStepDay(1)}
                className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-md transition"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="ml-1 text-xs border border-slate-200 rounded-md px-2 py-1 bg-slate-50 text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          )}

          {canMarkAttendance && activeTab === 'daily' && (
            <button
              type="button"
              onClick={onOpenBulkModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition shadow-2xs"
            >
              <Sliders className="w-3.5 h-3.5 text-indigo-600" />
              <span>Bulk Mark</span>
            </button>
          )}

          {canExportAttendance && (
            <button
              type="button"
              onClick={onExportClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition shadow-2xs"
              title="Download sanitized CSV register"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-1 sm:space-x-4 overflow-x-auto" aria-label="Attendance Sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 py-2.5 px-3 border-b-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40 rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
