'use client';

import React, { useState } from 'react';
import { X, CheckCircle2, XCircle, AlertTriangle, FileText } from 'lucide-react';
import { HRDocumentRecord } from '@/types/hr';
import { useHR } from '@/context/HRContext';

interface HRDocumentReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: HRDocumentRecord | null;
}

export const HRDocumentReviewModal: React.FC<HRDocumentReviewModalProps> = ({
  isOpen,
  onClose,
  document,
}) => {
  const { reviewDocument } = useHR();

  const [decision, setDecision] = useState<'Verified' | 'Rejected' | 'Requested Correction'>('Verified');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  React.useEffect(() => {
    if (document) {
      setDecision(document.verificationStatus === 'Verified' ? 'Verified' : 'Verified');
      setReviewNotes(document.reviewNotes || '');
      setError('');
    }
  }, [document]);

  if (!isOpen || !document) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (decision !== 'Verified' && !reviewNotes.trim()) {
      setError('A descriptive explanation is required when rejecting a document or requesting correction.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = reviewDocument(
        document.id,
        decision,
        reviewNotes.trim() || undefined
      );
      if (res.success) {
        onClose();
      } else {
        setError(res.error || 'Failed to submit document review.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to submit document review.');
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
              <FileText className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Document Compliance Review
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {document.employeeName} • {document.title}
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

          {/* Document metadata card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Document Category:</span>
              <span className="font-semibold text-slate-800">{document.category}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">File Type & Size:</span>
              <span className="font-mono text-[11px] text-slate-700">
                {document.fileType || 'PDF'} ({document.fileSize || '1.4 MB'})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Uploaded On:</span>
              <span className="text-slate-700 font-medium">{document.uploadedAt}</span>
            </div>
            {document.expiryDate && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Document Expiry Date:</span>
                <span className="font-semibold text-amber-700">{document.expiryDate}</span>
              </div>
            )}
          </div>

          {/* Decision Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Review Determination <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition ${
                  decision === 'Verified'
                    ? 'border-emerald-600 bg-emerald-50/60 text-emerald-900 ring-1 ring-emerald-600'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value="Verified"
                  checked={decision === 'Verified'}
                  onChange={() => setDecision('Verified')}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <div className="text-xs font-bold flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Approve & Verify</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Mark authentic & valid</div>
                </div>
              </label>

              <label
                className={`flex items-center gap-2.5 rounded-lg border p-3 cursor-pointer transition ${
                  decision === 'Rejected'
                    ? 'border-rose-600 bg-rose-50/60 text-rose-900 ring-1 ring-rose-600'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value="Rejected"
                  checked={decision === 'Rejected'}
                  onChange={() => setDecision('Rejected')}
                  className="text-rose-600 focus:ring-rose-500"
                />
                <div>
                  <div className="text-xs font-bold flex items-center gap-1 text-rose-700">
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject / Resubmit</span>
                  </div>
                  <div className="text-[11px] text-slate-500">Request correction</div>
                </div>
              </label>
            </div>
          </div>

          {/* Review Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Review Notes & Feedback {decision === 'Rejected' && <span className="text-rose-500">*</span>}
            </label>
            <textarea
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder={
                decision === 'Verified'
                  ? 'e.g., Original document verified against statutory records. Clear signature match.'
                  : 'e.g., Document scan is blurry or missing page 2. Please request employee re-upload in high resolution.'
              }
              rows={3}
              required={decision === 'Rejected'}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Past Review History */}
          {document.reviewHistory && document.reviewHistory.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                Previous Review Events ({document.reviewHistory.length})
              </span>
              <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {document.reviewHistory.map((rev) => (
                  <div key={rev.id} className="text-[11px] bg-slate-50 rounded-md p-2 border border-slate-100">
                    <div className="flex items-center justify-between text-slate-600 font-medium">
                      <span>{rev.reviewedBy} • {rev.newStatus}</span>
                      <span className="text-slate-400">{rev.timestamp}</span>
                    </div>
                    {rev.notes && <p className="text-slate-500 mt-0.5">{rev.notes}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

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
              <span>{isSubmitting ? 'Saving...' : 'Commit Review Decision'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
