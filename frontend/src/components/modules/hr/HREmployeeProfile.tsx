'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Shield,
  FileText,
  IndianRupee,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Building2,
  MapPin,
  Plus,
  Lock,
  Download,
  MessageSquare,
  History,
  UploadCloud,
  CalendarCheck,
} from 'lucide-react';
import {
  EmployeeHRRecord,
  HRDocumentRecord,
  HRDocumentCategory,
} from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { formatINR } from '@/lib/currency';
import { getEmploymentStatusBadge, getDocumentStatusBadge } from '@/lib/hrSelectors';
import { HREmploymentStatusModal } from './HREmploymentStatusModal';
import { HRCompensationModal } from './HRCompensationModal';
import { HRRecordFormModal } from './HRRecordFormModal';
import { HRDocumentReviewModal } from './HRDocumentReviewModal';
import { HRDocumentUploadModal } from './HRDocumentUploadModal';
import { EmployeeAttendanceHistoryView } from '@/components/modules/attendance/EmployeeAttendanceHistoryView';

interface HREmployeeProfileProps {
  record: EmployeeHRRecord;
}

export const HREmployeeProfile: React.FC<HREmployeeProfileProps> = ({ record }) => {
  const { documents, addConfidentialNote } = useHR();
  const { employees } = useTeam();
  const { role } = useRolePreview();

  const empDetails = employees.find((e) => e.id === record.employeeId);
  const fullName = empDetails?.fullName || record.employeeId;
  const employeeCode = empDetails?.employeeCode || '';
  const designation = empDetails?.designation || '';
  const department = empDetails?.department || '';
  const workEmail = empDetails?.workEmail || '';
  const workPhone = empDetails?.workPhone || '';
  const reportingManager = empDetails?.reportingManagerName || 'Executive Board';

  // Tab State
  const [activeTab, setActiveTab] = useState<
    'lifecycle' | 'compensation' | 'documents' | 'attendance' | 'notes' | 'audit'
  >('lifecycle');

  // Modals State
  const [isStatusModalOpen, setIsStatusModalOpen] = useState<boolean>(false);
  const [isCompModalOpen, setIsCompModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [reviewModalDoc, setReviewModalDoc] = useState<HRDocumentRecord | null>(null);

  // New Note Form State
  const [newNoteText, setNewNoteText] = useState<string>('');
  const [isSubmittingNote, setIsSubmittingNote] = useState<boolean>(false);
  const [tokenNotice, setTokenNotice] = useState<string | null>(null);

  // Clear modal and notification state on role switch
  React.useEffect(() => {
    setIsStatusModalOpen(false);
    setIsCompModalOpen(false);
    setIsEditModalOpen(false);
    setIsUploadModalOpen(false);
    setReviewModalDoc(null);
    setTokenNotice(null);
  }, [role]);

  // Employee's documents
  const employeeDocs = useMemo(() => {
    return documents.filter((d) => d.employeeId === record.employeeId);
  }, [documents, record.employeeId]);

  const statusBadge = getEmploymentStatusBadge(record.employmentStatus);

  // Mandatory checklist check
  const mandatoryCategories: HRDocumentCategory[] = [
    'Offer Letter',
    'Employment Agreement',
    'Non-Disclosure Agreement',
    'Identity Verification Record',
    'Address Verification Record',
  ];

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;

    setIsSubmittingNote(true);
    try {
      addConfidentialNote(record.employeeId, newNoteText.trim());
      setNewNoteText('');
    } finally {
      setIsSubmittingNote(false);
    }
  };

  const handleSimulateDownload = (doc: HRDocumentRecord) => {
    setTokenNotice(`Demonstration Preview: Download simulated for "${doc.title}". In Phase 2, document records are maintained in-memory (Local Preview Only).`);
    setTimeout(() => {
      setTokenNotice(null);
    }, 4500);
  };

  return (
    <div className="space-y-6">
      {/* Download token notice */}
      {tokenNotice && (
        <div className="flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-200 p-3.5 text-xs text-indigo-900 shadow-sm animate-in fade-in duration-150">
          <Shield className="h-4 w-4 text-indigo-600 shrink-0" />
          <span className="font-medium">{tokenNotice}</span>
        </div>
      )}

      {/* Profile Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Left Avatar & Identity */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white font-bold text-xl shadow-md">
              {fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {fullName}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.bg} ${statusBadge.text}`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span>{record.employmentStatus}</span>
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {record.employmentType}
                </span>
                <span className="rounded-full bg-indigo-50 border border-indigo-200/60 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {record.workArrangement}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">{employeeCode}</span>
                <span>•</span>
                <span className="font-medium text-slate-800">{designation}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>{department}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{record.workLocation}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsStatusModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>Update Status</span>
            </button>
            <button
              onClick={() => setIsCompModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
            >
              <IndianRupee className="h-3.5 w-3.5 text-indigo-600" />
              <span>Revise CTC</span>
            </button>
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>Upload Document</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50/70 p-3 border border-slate-100">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Joining Date
            </span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {new Date(record.dateOfJoining).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span className="text-[10px] text-slate-500">
              Notice: {record.noticePeriodDays} days
            </span>
          </div>

          <div className="rounded-xl bg-slate-50/70 p-3 border border-slate-100">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Annual CTC (INR)
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <Lock className="h-3 w-3 text-slate-400" />
              <span className="text-sm font-bold text-indigo-700">
                {formatINR(record.currentCompensation.annualCtcINR)}
              </span>
            </div>
            <span className="text-[10px] text-slate-500">
              {formatINR(record.currentCompensation.monthlyGrossINR)} / mo
            </span>
          </div>

          <div className="rounded-xl bg-slate-50/70 p-3 border border-slate-100">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Document Compliance
            </span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {employeeDocs.filter((d) => d.verificationStatus === 'Verified').length} of {employeeDocs.length} Verified
            </span>
            <span className="text-[10px] text-slate-500">
              {employeeDocs.filter((d) => d.verificationStatus === 'Pending Review').length} awaiting review
            </span>
          </div>

          <div className="rounded-xl bg-slate-50/70 p-3 border border-slate-100">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Reporting Manager
            </span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block truncate">
              {reportingManager}
            </span>
            <span className="text-[10px] text-slate-500">
              {department} Department
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-4">
        <button
          onClick={() => setActiveTab('lifecycle')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'lifecycle'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Employment & Lifecycle</span>
        </button>

        <button
          onClick={() => setActiveTab('compensation')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'compensation'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <IndianRupee className="h-3.5 w-3.5" />
          <span>Compensation & CTC (INR)</span>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
            {record.compensationHistory.length} rev
          </span>
        </button>

        <button
          onClick={() => setActiveTab('documents')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'documents'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Confidential Documents</span>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
            {employeeDocs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'attendance'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <CalendarCheck className="h-3.5 w-3.5" />
          <span>Attendance History</span>
        </button>

        <button
          onClick={() => setActiveTab('notes')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'notes'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>HR Confidential Notes</span>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
            {record.confidentialNotes.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'audit'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          <span>Append-Only Audit Log</span>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] text-slate-600">
            {record.activities.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Employment & Lifecycle */}
      {activeTab === 'lifecycle' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Lifecycle Parameters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center justify-between">
              <span>Employment Parameters</span>
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Edit Parameters
              </button>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Employment Status:</span>
                <span className="font-semibold text-slate-800">{record.employmentStatus}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Employment Type:</span>
                <span className="font-semibold text-slate-800">{record.employmentType}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Work Arrangement:</span>
                <span className="font-semibold text-slate-800">{record.workArrangement}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Date of Joining:</span>
                <span className="font-semibold text-slate-800">{record.dateOfJoining}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Probation End Date:</span>
                <span className="font-semibold text-slate-800">
                  {record.probationEndDate || 'Confirmed / Completed'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Notice Period:</span>
                <span className="font-semibold text-slate-800">{record.noticePeriodDays} days</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Base Office:</span>
                <span className="font-semibold text-slate-800">{record.workLocation}</span>
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Communication & Official Records
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Official Work Email:</span>
                <span className="font-semibold text-slate-800 font-mono">{workEmail}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Work Mobile Phone:</span>
                <span className="font-semibold text-slate-800">{workPhone}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Leave Presence:</span>
                <span className="font-semibold text-slate-800">{record.leaveStatus}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Last Profile Update:</span>
                <span className="font-semibold text-slate-800">{record.updatedAt}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Confidentiality Tier:</span>
                <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                  <Shield className="h-3 w-3" />
                  <span>HR Restrictive Level 3</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Compensation & CTC */}
      {activeTab === 'compensation' && (
        <div className="space-y-6">
          {/* Current Compensation Snapshot Card */}
          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/50 to-white p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider block">
                  Current Corporate Compensation Package
                </span>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                  <span>{formatINR(record.currentCompensation.annualCtcINR)}</span>
                  <span className="text-xs font-semibold text-slate-500">/ annum</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Gross Monthly: <strong className="text-slate-800">{formatINR(record.currentCompensation.monthlyGrossINR)}</strong>
                </p>
              </div>

              <button
                onClick={() => setIsCompModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Revision</span>
              </button>
            </div>

            {/* Monthly Salary Breakup */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200/70 pt-4">
              <div className="rounded-xl bg-white p-3 border border-slate-200 text-xs shadow-2xs">
                <span className="text-[11px] text-slate-400 font-medium block">Basic Salary (50%)</span>
                <span className="text-base font-bold text-slate-900 mt-0.5 block">
                  {formatINR(Math.round(record.currentCompensation.monthlyGrossINR * 0.5))}
                </span>
                <span className="text-[10px] text-slate-400">Monthly taxable base</span>
              </div>

              <div className="rounded-xl bg-white p-3 border border-slate-200 text-xs shadow-2xs">
                <span className="text-[11px] text-slate-400 font-medium block">House Rent Allowance (HRA) (25%)</span>
                <span className="text-base font-bold text-slate-900 mt-0.5 block">
                  {formatINR(Math.round(record.currentCompensation.monthlyGrossINR * 0.25))}
                </span>
                <span className="text-[10px] text-slate-400">Tax exempt with receipts</span>
              </div>

              <div className="rounded-xl bg-white p-3 border border-slate-200 text-xs shadow-2xs">
                <span className="text-[11px] text-slate-400 font-medium block">Special Allowance (25%)</span>
                <span className="text-base font-bold text-slate-900 mt-0.5 block">
                  {formatINR(Math.round(record.currentCompensation.monthlyGrossINR * 0.25))}
                </span>
                <span className="text-[10px] text-slate-400">Flexible compensation basket</span>
              </div>
            </div>
          </div>

          {/* Revision History Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center justify-between">
              <span>Compensation Revision History</span>
              <span className="text-xs text-slate-500">
                {record.compensationHistory.length} revisions recorded
              </span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="py-2.5 px-3">Effective Date</th>
                    <th className="py-2.5 px-3">Annual CTC (INR)</th>
                    <th className="py-2.5 px-3">Monthly Gross</th>
                    <th className="py-2.5 px-3">Reason / Justification</th>
                    <th className="py-2.5 px-3">Approved By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {record.compensationHistory.map((rev) => (
                    <tr key={rev.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {rev.effectiveDate}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-indigo-700">
                        {formatINR(rev.annualCtcINR)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {formatINR(rev.monthlyGrossINR)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs">{rev.notes || 'Routine revision'}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">{rev.revisedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Confidential Documents */}
      {activeTab === 'documents' && (
        <div className="space-y-6">
          {/* Statutory Compliance Checklist Banner */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center justify-between">
              <span>Mandatory Personnel Compliance Checklist</span>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Upload Missing Document</span>
              </button>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {mandatoryCategories.map((cat) => {
                const match = employeeDocs.find((d) => d.category === cat);
                const isVerified = match?.verificationStatus === 'Verified';
                const isPending = match?.verificationStatus === 'Pending Review';

                return (
                  <div
                    key={cat}
                    className={`rounded-xl border p-2.5 text-xs ${
                      isVerified
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                        : isPending
                        ? 'border-amber-200 bg-amber-50/50 text-amber-900'
                        : 'border-slate-200 bg-slate-50/50 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider">
                        {isVerified ? 'Verified' : isPending ? 'Pending' : 'Missing'}
                      </span>
                      {isVerified ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : isPending ? (
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </div>
                    <div className="font-semibold truncate">{cat}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Documents Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 p-4 bg-slate-50/50">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Vault Documents ({employeeDocs.length})
              </h3>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload Document</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="py-3 px-4">Document Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Uploaded Date</th>
                    <th className="py-3 px-4">Expiry Date</th>
                    <th className="py-3 px-4">Verification Status</th>
                    <th className="py-3 px-4">Review Notes</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employeeDocs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No confidential documents uploaded for this employee yet.
                      </td>
                    </tr>
                  ) : (
                    employeeDocs.map((doc) => {
                      const docBadge = getDocumentStatusBadge(doc.verificationStatus);

                      return (
                        <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-900">{doc.title}</span>
                                <div className="text-[11px] text-slate-400 font-mono">
                                  {doc.fileType || 'PDF'} • {doc.fileSize || '1.2 MB'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {doc.category}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-slate-600">
                            {doc.uploadedAt}
                          </td>

                          <td className="py-3 px-4">
                            {doc.expiryDate ? (
                              <span className="font-semibold text-slate-700">{doc.expiryDate}</span>
                            ) : (
                              <span className="text-slate-400 italic">None</span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${docBadge.bg} ${docBadge.text}`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                              <span>{doc.verificationStatus}</span>
                            </span>
                          </td>

                          <td className="py-3 px-4 text-slate-600 max-w-xs">
                            {doc.reviewNotes || <span className="text-slate-400 italic">No notes</span>}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => setReviewModalDoc(doc)}
                                className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                              >
                                <Shield className="h-3 w-3" />
                                <span>Review</span>
                              </button>
                              <button
                                onClick={() => handleSimulateDownload(doc)}
                                title="Download with secure token"
                                className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 transition"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3.5: Employee Attendance History */}
      {activeTab === 'attendance' && (
        <EmployeeAttendanceHistoryView
          initialEmployeeId={record.employeeId}
          hideEmployeeSelector={true}
        />
      )}

      {/* Tab 4: Confidential HR Notes */}
      {activeTab === 'notes' && (
        <div className="space-y-6">
          {/* Add Note Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-rose-600" />
              <span>Add Restricted HR Confidential Note</span>
            </h3>

            <form onSubmit={handleAddNote} className="space-y-3">
              <textarea
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="Log internal HR observations, performance interview takeaways, PIP milestones, or grievance records..."
                rows={3}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={isSubmittingNote || !newNoteText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-50 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Log Note</span>
                </button>
              </div>
            </form>
          </div>

          {/* Notes List */}
          <div className="space-y-3">
            {record.confidentialNotes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-400">
                <MessageSquare className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                <p className="font-semibold text-slate-600">No confidential HR notes recorded yet.</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Notes are encrypted and accessible only to HR and Super Admin.
                </p>
              </div>
            ) : (
              record.confidentialNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{note.authorName}</span>
                      <span className="text-[10px] bg-rose-50 text-rose-700 font-semibold px-2 py-0.2 rounded-full border border-rose-200">
                        {note.authorRole}
                      </span>
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      {note.createdAt}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {note.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Append-Only Audit Log */}
      {activeTab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center justify-between">
            <span>Append-Only HR Audit Log</span>
            <span className="text-xs text-slate-500">
              Immutable event history for statutory compliance
            </span>
          </h3>

          <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {record.activities.map((evt) => (
              <div key={evt.id} className="relative text-xs">
                {/* Timeline dot */}
                <span className="absolute -left-6 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 ring-4 ring-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>

                <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 capitalize">
                      {evt.action}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {evt.timestamp}
                    </span>
                  </div>
                  {evt.details && <p className="text-slate-600 mt-1">{evt.details}</p>}
                  <div className="text-[10px] text-slate-400 mt-1 font-mono">
                    Actor: {evt.actorName}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <HREmploymentStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        record={record}
      />

      <HRCompensationModal
        isOpen={isCompModalOpen}
        onClose={() => setIsCompModalOpen(false)}
        record={record}
      />

      <HRRecordFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        recordToEdit={record}
      />

      <HRDocumentUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        preselectedEmployeeId={record.employeeId}
      />

      <HRDocumentReviewModal
        isOpen={Boolean(reviewModalDoc)}
        onClose={() => setReviewModalDoc(null)}
        document={reviewModalDoc}
      />
    </div>
  );
};
