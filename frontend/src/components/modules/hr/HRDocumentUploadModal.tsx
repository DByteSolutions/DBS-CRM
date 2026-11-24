'use client';

import React, { useState } from 'react';
import { X, UploadCloud, AlertTriangle, FileText, CheckCircle2 } from 'lucide-react';
import { HRDocumentCategory, HR_DOCUMENT_CATEGORIES } from '@/types/hr';
import { useHR } from '@/context/HRContext';
import { useTeam } from '@/context/TeamContext';

interface HRDocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedEmployeeId?: string;
}

export const HRDocumentUploadModal: React.FC<HRDocumentUploadModalProps> = ({
  isOpen,
  onClose,
  preselectedEmployeeId,
}) => {
  const { addDocumentRecord } = useHR();
  const { employees } = useTeam();

  const [employeeId, setEmployeeId] = useState<string>(preselectedEmployeeId || employees[0]?.id || '');
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<HRDocumentCategory>('Identity Verification Record');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('1.2 MB');
  const [remarks, setRemarks] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  React.useEffect(() => {
    if (preselectedEmployeeId) {
      setEmployeeId(preselectedEmployeeId);
    }
  }, [preselectedEmployeeId]);

  if (!isOpen) return null;

  const handleSimulateFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFileName(file.name);
      setFileSize(`${(file.size / (1024 * 1024)).toFixed(1)} MB`);
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) {
      setError('Please select an employee.');
      return;
    }
    if (!title.trim()) {
      setError('Please provide a document title.');
      return;
    }

    const selectedEmp = employees.find((e) => e.id === employeeId);
    if (!selectedEmp) {
      setError('Employee record not found.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = addDocumentRecord({
        employeeId: selectedEmp.id,
        employeeName: selectedEmp.fullName,
        title: title.trim(),
        category,
        verificationStatus: 'Pending Review',
        confidentialityLevel: 'Confidential',
        hasAttachmentPreview: true,
        fileType: fileName.endsWith('.jpg') || fileName.endsWith('.png') ? 'image/jpeg' : 'application/pdf',
        fileSize: fileSize || '1.2 MB',
        expiryDate: expiryDate ? expiryDate : undefined,
        reviewNotes: remarks.trim() ? `Uploaded with note: ${remarks.trim()}` : undefined,
      });
      if (res.success) {
        onClose();
      } else {
        setError(res.error || 'Failed to upload document record.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to upload document record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
          <div>
            <div className="flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Register Personnel Document Record
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Local Preview Only — Records are maintained in local state for frontend demonstration
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Employee Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Employee <span className="text-rose-500">*</span>
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={Boolean(preselectedEmployeeId)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-white disabled:bg-slate-50"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode}) — {emp.department}
                </option>
              ))}
            </select>
          </div>

          {/* Document Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Document Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., PAN Card Copy, NDA 2026"
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as HRDocumentCategory)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-white"
              >
                {HR_DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* File Picker Simulation */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select Document File (.PDF, .PNG, .JPG)
            </label>
            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center hover:border-indigo-400 transition bg-slate-50/50">
              <input
                type="file"
                id="doc-file-input"
                onChange={handleSimulateFileSelect}
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg"
              />
              <label htmlFor="doc-file-input" className="cursor-pointer block">
                <FileText className="mx-auto h-8 w-8 text-slate-400 mb-1" />
                <span className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                  {fileName ? `Selected: ${fileName}` : 'Click to browse file'}
                </span>
                <span className="block text-[11px] text-slate-400 mt-0.5">
                  Local Preview Only — PDF, PNG or JPG (In-Memory Simulation)
                </span>
              </label>
            </div>
          </div>

          {/* Expiry Date (Optional) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Document Expiry Date (if applicable)
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Required for passports, driver's licenses, or professional certifications with expiration.
            </p>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Remarks / Upload Notes
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g., Verified physical photocopy on joining day."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Registering...' : 'Add Document Record (Local Demo)'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
