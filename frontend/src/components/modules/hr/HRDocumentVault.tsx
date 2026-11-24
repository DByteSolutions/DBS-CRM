'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  UploadCloud,
  Download,
  Shield,
} from 'lucide-react';
import { HRDocumentRecord, HRDocumentCategory, HR_DOCUMENT_CATEGORIES } from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getDocumentStatusBadge } from '@/lib/hrSelectors';
import { HRDocumentReviewModal } from './HRDocumentReviewModal';
import { HRDocumentUploadModal } from './HRDocumentUploadModal';

export const HRDocumentVault: React.FC = () => {
  const { documents } = useHR();
  const { employees } = useTeam();
  const { role } = useRolePreview();

  const empMap = useMemo(() => {
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStatusTab, setSelectedStatusTab] = useState<string>('All');

  // Modal State
  const [reviewModalDoc, setReviewModalDoc] = useState<HRDocumentRecord | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [previewNotification, setPreviewNotification] = useState<string | null>(null);

  // Clear modal and notification state on role switch
  React.useEffect(() => {
    setReviewModalDoc(null);
    setIsUploadModalOpen(false);
    setPreviewNotification(null);
  }, [role]);

  // Status Counts
  const counts = useMemo(() => {
    let pending = 0;
    let verified = 0;
    let rejected = 0;
    let expiring = 0;
    const now = new Date();
    const sixtyDaysLater = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    documents.forEach((doc) => {
      if (doc.verificationStatus === 'Pending Review') pending += 1;
      if (doc.verificationStatus === 'Verified') verified += 1;
      if (doc.verificationStatus === 'Rejected') rejected += 1;
      if (doc.expiryDate) {
        const exp = new Date(doc.expiryDate);
        if (exp >= now && exp <= sixtyDaysLater && doc.verificationStatus !== 'Rejected') {
          expiring += 1;
        }
      }
    });

    return { total: documents.length, pending, verified, rejected, expiring };
  }, [documents]);

  // Filtered Documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const emp = empMap.get(doc.employeeId);
      const empCode = emp?.employeeCode || '';
      const dept = emp?.department || '';

      // Search
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchesTitle = doc.title.toLowerCase().includes(q);
        const matchesEmp = doc.employeeName.toLowerCase().includes(q);
        const matchesCode = empCode.toLowerCase().includes(q);
        const matchesDept = dept.toLowerCase().includes(q);
        if (!matchesTitle && !matchesEmp && !matchesCode && !matchesDept) return false;
      }

      // Category
      if (selectedCategory !== 'All' && doc.category !== selectedCategory) {
        return false;
      }

      // Status Tab
      if (selectedStatusTab === 'Pending' && doc.verificationStatus !== 'Pending Review') return false;
      if (selectedStatusTab === 'Verified' && doc.verificationStatus !== 'Verified') return false;
      if (selectedStatusTab === 'Rejected' && doc.verificationStatus !== 'Rejected') return false;
      if (selectedStatusTab === 'Expiring') {
        if (!doc.expiryDate) return false;
        const exp = new Date(doc.expiryDate);
        const now = new Date();
        const sixtyDays = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
        if (exp < now || exp > sixtyDays || doc.verificationStatus === 'Rejected') return false;
      }

      return true;
    });
  }, [documents, searchQuery, selectedCategory, selectedStatusTab, empMap]);

  const handleSimulateDownload = (doc: HRDocumentRecord) => {
    setPreviewNotification(`Demonstration Preview: Download simulated for "${doc.title}". In Phase 2, files are in-memory mock records (Local Preview Only — Not Uploaded to Cloud).`);
    setTimeout(() => {
      setPreviewNotification(null);
    }, 4500);
  };

  return (
    <div className="space-y-4">
      {/* Security alert notification banner */}
      {previewNotification && (
        <div className="flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-200 p-3.5 text-xs text-indigo-900 shadow-sm animate-in fade-in duration-150">
          <Shield className="h-4 w-4 text-indigo-600 shrink-0" />
          <span className="font-medium">{previewNotification}</span>
        </div>
      )}

      {/* Status Filter Chips / Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSelectedStatusTab('All')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatusTab === 'All'
              ? 'bg-slate-900 text-white shadow-2xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span>All Documents</span>
          <span className="ml-1 rounded-full bg-slate-200/40 px-1.5 py-0.2 text-[10px]">
            {counts.total}
          </span>
        </button>

        <button
          onClick={() => setSelectedStatusTab('Pending')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatusTab === 'Pending'
              ? 'bg-amber-600 text-white shadow-2xs'
              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
          }`}
        >
          <Clock className="h-3 w-3" />
          <span>Pending Review</span>
          <span className="ml-1 rounded-full bg-amber-200/70 px-1.5 py-0.2 text-[10px]">
            {counts.pending}
          </span>
        </button>

        <button
          onClick={() => setSelectedStatusTab('Verified')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatusTab === 'Verified'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <CheckCircle2 className="h-3 w-3" />
          <span>Verified Valid</span>
          <span className="ml-1 rounded-full bg-emerald-200/70 px-1.5 py-0.2 text-[10px]">
            {counts.verified}
          </span>
        </button>

        <button
          onClick={() => setSelectedStatusTab('Expiring')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatusTab === 'Expiring'
              ? 'bg-orange-600 text-white shadow-2xs'
              : 'bg-orange-50 text-orange-800 border border-orange-200 hover:bg-orange-100'
          }`}
        >
          <AlertTriangle className="h-3 w-3" />
          <span>Expiring ≤ 60 Days</span>
          <span className="ml-1 rounded-full bg-orange-200/70 px-1.5 py-0.2 text-[10px]">
            {counts.expiring}
          </span>
        </button>

        <button
          onClick={() => setSelectedStatusTab('Rejected')}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            selectedStatusTab === 'Rejected'
              ? 'bg-rose-600 text-white shadow-2xs'
              : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
          }`}
        >
          <XCircle className="h-3 w-3" />
          <span>Rejected / Action Required</span>
          <span className="ml-1 rounded-full bg-rose-200/70 px-1.5 py-0.2 text-[10px]">
            {counts.rejected}
          </span>
        </button>
      </div>

      {/* Search and Category Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search documents by title, employee name, or code..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-4 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-hidden"
          >
            <option value="All">All Categories</option>
            {HR_DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 transition"
          >
            <UploadCloud className="h-3.5 w-3.5" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Document Details</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Upload Date</th>
                <th className="py-3 px-4">Validity / Expiry</th>
                <th className="py-3 px-4">Verification Status</th>
                <th className="py-3 px-4">Review Information</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredDocuments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">No confidential documents matched your criteria.</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Try clearing filters or search query to view all documents.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDocuments.map((doc) => {
                  const emp = empMap.get(doc.employeeId);
                  const statusBadge = getDocumentStatusBadge(doc.verificationStatus);
                  const isExpiringSoon = doc.expiryDate && (() => {
                    const exp = new Date(doc.expiryDate);
                    const now = new Date();
                    const sixtyDays = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
                    return exp >= now && exp <= sixtyDays;
                  })();

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Document Details */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 mt-0.5">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{doc.title}</div>
                            <div className="font-mono text-[11px] text-slate-400">
                              {doc.fileType || 'PDF'}{' '}
                              <span className="text-slate-300">•</span>{' '}
                              <span>{doc.fileSize || '1.2 MB'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Employee */}
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/admin/employees/${doc.employeeId}`}
                          className="font-semibold text-slate-900 hover:text-indigo-600 transition"
                        >
                          {doc.employeeName}
                        </Link>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {emp?.employeeCode || doc.employeeId} • {emp?.department || 'Staff'}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {doc.category}
                        </span>
                      </td>

                      {/* Upload Date */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {doc.uploadedAt}
                      </td>

                      {/* Validity / Expiry */}
                      <td className="py-3.5 px-4">
                        {doc.expiryDate ? (
                          <div>
                            <span
                              className={`font-semibold ${
                                isExpiringSoon ? 'text-amber-700' : 'text-slate-700'
                              }`}
                            >
                              {doc.expiryDate}
                            </span>
                            {isExpiringSoon && (
                              <div className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.2 rounded-sm mt-0.5">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                <span>Expiring Soon</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No Expiry (Permanent)</span>
                        )}
                      </td>

                      {/* Verification Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.bg} ${statusBadge.text}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          <span>{doc.verificationStatus}</span>
                        </span>
                      </td>

                      {/* Review Information */}
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                        {doc.reviewedBy ? (
                          <div>
                            <div className="font-medium text-slate-700 text-[11px]">
                              {doc.reviewedBy}
                            </div>
                            {doc.reviewNotes && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5" title={doc.reviewNotes}>
                                {doc.reviewNotes}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-600 font-medium text-[11px]">
                            Awaiting HR Verification
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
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
                            className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition"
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

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-500">
          <span>
            Vault holds <strong className="text-slate-800">{filteredDocuments.length}</strong> of{' '}
            <strong className="text-slate-800">{documents.length}</strong> personnel document records
          </span>
          <span className="text-[11px] text-slate-400">
            Frontend Demonstration Mode • In-Memory Mock Records • Local Preview Only
          </span>
        </div>
      </div>

      {/* Review & Upload Modals */}
      <HRDocumentReviewModal
        isOpen={Boolean(reviewModalDoc)}
        onClose={() => setReviewModalDoc(null)}
        document={reviewModalDoc}
      />

      <HRDocumentUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </div>
  );
};
