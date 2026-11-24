/**
 * Dream Byte Solutions — Employee Attendance Management Page
 * Phase 2 — Step 2.16A-ATT Employee Attendance Management Frontend UI
 * Route: /admin/attendance
 */

'use client';

import React, { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAttendance } from '@/context/AttendanceContext';
import { AttendanceAccessRestricted } from '@/components/modules/attendance/AttendanceAccessRestricted';
import { AttendanceHeader, AttendanceTab } from '@/components/modules/attendance/AttendanceHeader';
import { AttendanceKpiCards } from '@/components/modules/attendance/AttendanceKpiCards';
import { DailyAttendanceRegister } from '@/components/modules/attendance/DailyAttendanceRegister';
import { MonthlyAttendanceRegister } from '@/components/modules/attendance/MonthlyAttendanceRegister';
import { EmployeeAttendanceHistoryView } from '@/components/modules/attendance/EmployeeAttendanceHistoryView';
import { AttendanceReportsView } from '@/components/modules/attendance/AttendanceReportsView';
import { AttendanceChangeHistory } from '@/components/modules/attendance/AttendanceChangeHistory';
import { BulkAttendanceModal } from '@/components/modules/attendance/BulkAttendanceModal';
import { AttendanceCorrectionModal } from '@/components/modules/attendance/AttendanceCorrectionModal';
import { AttendanceRecord, AttendanceStatus } from '@/types/attendance';

export default function AdminAttendancePage() {
  const { isAuthorizedForAttendance, exportAttendanceCSV, selectedDate, selectedMonth } =
    useAttendance();

  const [activeTab, setActiveTab] = useState<AttendanceTab>('daily');
  const [statusFilterFromKpi, setStatusFilterFromKpi] = useState<AttendanceStatus | 'All'>('All');

  // Modals state
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [correctionTargetRecord, setCorrectionTargetRecord] = useState<AttendanceRecord | null>(null);

  // Inspected employee for history view
  const [historyEmployeeId, setHistoryEmployeeId] = useState<string>('emp-aditya');

  // Security Gate: strictly Super Admin & HR
  if (!isAuthorizedForAttendance) {
    return (
      <PageContainer>
        <AttendanceAccessRestricted />
      </PageContainer>
    );
  }

  const handleOpenCorrection = (record: AttendanceRecord) => {
    setCorrectionTargetRecord(record);
  };

  const handleViewEmployeeHistory = (employeeId: string) => {
    setHistoryEmployeeId(employeeId);
    setActiveTab('history');
  };

  const handleKpiCardClick = (status: AttendanceStatus | 'All') => {
    setStatusFilterFromKpi(status);
    setActiveTab('daily');
  };

  const handleExportCSV = () => {
    const csvContent = exportAttendanceCSV(
      activeTab === 'monthly' ? 'monthly' : activeTab === 'reports' ? 'department' : 'daily'
    );
    const filename = `attendance_${activeTab}_${activeTab === 'monthly' ? selectedMonth : selectedDate}.csv`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header & Section Navigation */}
        <AttendanceHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenBulkModal={() => setIsBulkModalOpen(true)}
          onExportClick={handleExportCSV}
        />

        {/* 6 Dynamic KPI Cards */}
        <AttendanceKpiCards onStatusCardClick={handleKpiCardClick} />

        {/* Tab Panes */}
        {activeTab === 'daily' && (
          <DailyAttendanceRegister
            onOpenCorrection={handleOpenCorrection}
            onViewEmployeeHistory={handleViewEmployeeHistory}
            statusFilterFromKpi={statusFilterFromKpi}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyAttendanceRegister
            onSelectDayRecord={handleOpenCorrection}
            onViewEmployeeHistory={handleViewEmployeeHistory}
          />
        )}

        {activeTab === 'history' && (
          <EmployeeAttendanceHistoryView
            initialEmployeeId={historyEmployeeId}
            onOpenCorrectionModal={handleOpenCorrection}
          />
        )}

        {activeTab === 'reports' && <AttendanceReportsView />}

        {activeTab === 'corrections' && <AttendanceChangeHistory />}

        {/* Bulk Modal */}
        {isBulkModalOpen && (
          <BulkAttendanceModal
            isOpen={isBulkModalOpen}
            onClose={() => setIsBulkModalOpen(false)}
          />
        )}

        {/* Correction Modal */}
        {correctionTargetRecord && (
          <AttendanceCorrectionModal
            isOpen={Boolean(correctionTargetRecord)}
            onClose={() => setCorrectionTargetRecord(null)}
            record={correctionTargetRecord}
          />
        )}
      </div>
    </PageContainer>
  );
}
