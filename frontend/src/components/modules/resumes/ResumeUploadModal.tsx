'use client';

/**
 * Dream Byte Solutions — Resume Upload Modal (Local Preview Demonstration)
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import { UploadCloud, FileText, AlertCircle, X, Check, Info } from 'lucide-react';

interface ResumeUploadModalProps {
  isOpen: boolean;
  candidateName: string;
  onClose: () => void;
  onUpload: (resume: {
    fileName: string;
    fileSizeFormatted: string;
    fileSizeBytes: number;
    fileType: string;
    previewTextSnippet?: string;
    localPreviewUrl?: string;
    isPrimary?: boolean;
  }) => void;
}

export function ResumeUploadModal({
  isOpen,
  candidateName,
  onClose,
  onUpload,
}: ResumeUploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPrimary, setIsPrimary] = useState<boolean>(true);
  const [customSnippet, setCustomSnippet] = useState<string>('');
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    // 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds maximum allowable size of 10 MB.');
      return;
    }

    const validTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];

    if (!validTypes.includes(file.type) && !file.name.match(/\.(pdf|docx|doc|txt)$/i)) {
      setError('Unsupported file format. Please upload PDF, DOCX, or TXT documents.');
      return;
    }

    setSelectedFile(file);
    if (!customSnippet) {
      setCustomSnippet(
        `${candidateName} — Resume submitted on ${new Date().toLocaleDateString('en-IN')}. Document: ${file.name}. Validated locally for recruitment evaluation.`
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a resume file to upload.');
      return;
    }

    const sizeInKb = (selectedFile.size / 1024).toFixed(0);
    const sizeFormatted =
      selectedFile.size >= 1024 * 1024
        ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`
        : `${sizeInKb} KB`;

    // Local object URL for preview demonstration
    let localPreviewUrl: string | undefined;
    try {
      localPreviewUrl = URL.createObjectURL(selectedFile);
    } catch {
      // Fallback
    }

    onUpload({
      fileName: selectedFile.name,
      fileSizeFormatted: sizeFormatted,
      fileSizeBytes: selectedFile.size,
      fileType: selectedFile.type || 'application/pdf',
      previewTextSnippet:
        customSnippet.trim() ||
        `${candidateName} — Resume submitted for recruitment consideration.`,
      localPreviewUrl,
      isPrimary,
    });

    handleClose();
  };

  const handleClose = () => {
    setSelectedFile(null);
    setCustomSnippet('');
    setError('');
    setIsPrimary(true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Attach Candidate Resume
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Target Candidate: <span className="font-semibold text-slate-700 dark:text-slate-300">{candidateName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Local Preview Notice Banner */}
        <div className="bg-blue-50 dark:bg-blue-950/40 px-6 py-3 border-b border-blue-200 dark:border-blue-900/50 flex items-start gap-2.5 text-xs text-blue-800 dark:text-blue-300">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
          <div>
            <span className="font-bold">Local Preview Demonstration Mode:</span> Files are processed and previewed locally in your browser session. They are not uploaded to external cloud storage.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Upload Drop Zone */}
          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-blue-500 dark:hover:border-blue-500 transition-colors bg-slate-50/50 dark:bg-slate-800/30">
            <input
              type="file"
              id="resume-file-input"
              className="hidden"
              accept=".pdf,.doc,.docx,.txt"
              onChange={handleFileChange}
            />
            <label
              htmlFor="resume-file-input"
              className="cursor-pointer flex flex-col items-center justify-center"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {selectedFile ? selectedFile.name : 'Click to select or drag resume file'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Accepted: PDF, DOCX, DOC, TXT (Maximum file size: 10 MB)
              </span>
            </label>
          </div>

          {selectedFile && (
            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5 truncate">
                <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {selectedFile.name}
                </span>
                <span className="text-slate-500 text-[11px]">
                  ({(selectedFile.size / 1024).toFixed(0)} KB)
                </span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                Ready
              </span>
            </div>
          )}

          {/* Extracted preview text / summary */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Candidate Resume Summary / Highlights (Optional)
            </label>
            <textarea
              value={customSnippet}
              onChange={(e) => setCustomSnippet(e.target.value)}
              placeholder="Key qualifications, past achievements, or education summary for fast preview..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Primary checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="primary-resume-check"
              checked={isPrimary}
              onChange={(e) => setIsPrimary(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-700"
            />
            <label
              htmlFor="primary-resume-check"
              className="text-xs font-medium text-slate-700 dark:text-slate-300 select-none cursor-pointer"
            >
              Set as primary resume for this candidate
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedFile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Attach Resume
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
