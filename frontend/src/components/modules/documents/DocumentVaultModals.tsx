'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  X,
  Upload,
  ShieldCheck,
  XCircle,
  Download,
  RefreshCw,
  FileText,
  Layers,
  AlertTriangle,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import {
  CanonicalEmployeeOption,
  DocumentTypeItem,
  EmployeeDocumentItem,
  changeDocumentCategoryApi,
  createDocumentTypeApi,
  getDocumentFileUrl,
  rejectEmployeeDocumentApi,
  replaceEmployeeDocumentApi,
  requestReplacementApi,
  updateDocumentExpiryApi,
  updateDocumentTypeApi,
  uploadEmployeeDocumentApi,
  verifyEmployeeDocumentApi,
} from '@/lib/employeeDocumentsApi';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function UploadDocumentModal({
  open,
  employees,
  documentTypes,
  replacesDocument,
  onClose,
  onUploaded,
}: {
  open: boolean;
  employees: CanonicalEmployeeOption[];
  documentTypes: DocumentTypeItem[];
  replacesDocument?: EmployeeDocumentItem | null;
  onClose: () => void;
  onUploaded: (msg: string) => void;
}) {
  const activeTypes = documentTypes.filter((t) => t.isActive);
  const [employeeId, setEmployeeId] = useState('');
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [confidentialityLevel, setConfidentialityLevel] = useState<
    'Confidential' | 'Strictly Restricted'
  >('Confidential');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (replacesDocument) {
        setEmployeeId(replacesDocument.employeeId);
        setCategory(replacesDocument.category);
        setTitle(replacesDocument.title);
        setIssueDate(replacesDocument.issueDate || '');
        setExpiryDate(replacesDocument.expiryDate || '');
        setConfidentialityLevel(replacesDocument.confidentialityLevel);
      } else {
        setEmployeeId((prev) => prev || employees[0]?.id || '');
        setCategory((prev) => prev || activeTypes[0]?.name || 'Employment Agreement');
        setTitle('');
        setIssueDate('');
        setExpiryDate('');
        setConfidentialityLevel('Confidential');
      }
      setDescription('');
      setFile(null);
      setError(null);
    }
  }, [open, replacesDocument, employees, activeTypes.length]);

  if (!open) return null;

  const selectedType = documentTypes.find((t) => t.name === category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a document file (PDF, DOC, DOCX, PNG, or JPG).');
      return;
    }
    if (!employeeId) {
      setError('Please select a canonical employee.');
      return;
    }
    if (selectedType?.expiryRequired && !expiryDate) {
      setError(`Expiry date is required for "${category}".`);
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const b64 = await fileToBase64(file);
      if (replacesDocument) {
        await replaceEmployeeDocumentApi(replacesDocument.id, {
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          contentBase64: b64,
          issueDate: issueDate || undefined,
          expiryDate: expiryDate || undefined,
          notes: description || undefined,
        });
        onUploaded(`Uploaded replacement version for "${replacesDocument.title}".`);
      } else {
        await uploadEmployeeDocumentApi({
          employeeId,
          category,
          title: title.trim() || undefined,
          description: description.trim() || undefined,
          confidentialityLevel,
          issueDate: issueDate || undefined,
          expiryDate: expiryDate || undefined,
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          contentBase64: b64,
        });
        onUploaded(`Uploaded "${title.trim() || file.name}" to Employee Documents Vault.`);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Document upload failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">
              {replacesDocument ? 'Upload Replacement Version' : 'Upload Employee Document'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {replacesDocument && (
            <div className="p-3 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF] text-[#202844]">
              Replacing <strong>{replacesDocument.title}</strong> (v{replacesDocument.versionNumber}).
              Previous version and verification history will be preserved.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Select Employee *</label>
              <select
                required
                disabled={Boolean(replacesDocument)}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white disabled:bg-[#F8F9FF]"
              >
                <option value="">Choose employee...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Document Category *</label>
              <select
                required
                disabled={Boolean(replacesDocument)}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white disabled:bg-[#F8F9FF]"
              >
                {activeTypes.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Document Name</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Defaults to file name"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Confidentiality</label>
              <select
                value={confidentialityLevel}
                onChange={(e) => setConfidentialityLevel(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="Confidential">Confidential</option>
                <option value="Strictly Restricted">Strictly Restricted</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Issue Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">
                Expiry Date {selectedType?.expiryRequired ? '*' : '(Optional)'}
              </label>
              <input
                type="date"
                required={Boolean(selectedType?.expiryRequired)}
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">
              Document File * (PDF, DOC, DOCX, PNG, JPG — max {selectedType?.maxFileSizeMb || 15} MB)
            </label>
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F8F9FF]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">Notes</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional verification or filing notes..."
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E6E9F5] bg-white font-semibold text-[#64718A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Uploading...' : replacesDocument ? 'Upload New Version' : 'Upload Document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DocumentReviewModal({
  document: doc,
  documentTypes,
  canReview,
  canEdit,
  onClose,
  onUpdated,
  onRequestReplaceUpload,
}: {
  document: EmployeeDocumentItem | null;
  documentTypes: DocumentTypeItem[];
  canReview: boolean;
  canEdit: boolean;
  onClose: () => void;
  onUpdated: (msg: string) => void;
  onRequestReplaceUpload: (doc: EmployeeDocumentItem) => void;
}) {
  const [notes, setNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [expiryInput, setExpiryInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (doc) {
      setNotes('');
      setRejectReason('');
      setShowRejectBox(false);
      setExpiryInput(doc.expiryDate || '');
      setCategoryInput(doc.category);
      setError(null);
    }
  }, [doc]);

  if (!doc) return null;

  const isPreviewable = ['application/pdf', 'image/png', 'image/jpeg'].includes(doc.mimeType);
  const previewUrl = getDocumentFileUrl(doc.id, 'preview');
  const downloadUrl = getDocumentFileUrl(doc.id, 'download');

  const handleVerify = async () => {
    try {
      setBusy(true);
      setError(null);
      await verifyEmployeeDocumentApi(doc.id, {
        notes: notes.trim() || undefined,
        expectedVersion: doc.versionNumber,
      });
      onUpdated(`Verified "${doc.title}" for ${doc.employeeName}.`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to verify document.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (rejectReason.trim().length < 3) {
      setError('Please provide a clear rejection reason (at least 3 characters).');
      return;
    }
    try {
      setBusy(true);
      setError(null);
      await rejectEmployeeDocumentApi(doc.id, {
        reason: rejectReason.trim(),
        expectedVersion: doc.versionNumber,
      });
      onUpdated(`Rejected "${doc.title}" with reason recorded.`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to reject document.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReplacement = async () => {
    const reason = rejectReason.trim() || notes.trim() || 'Updated document version required by HR.';
    try {
      setBusy(true);
      setError(null);
      await requestReplacementApi(doc.id, reason);
      onUpdated(`Replacement requested for "${doc.title}".`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to request replacement.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveExpiry = async () => {
    try {
      setBusy(true);
      setError(null);
      await updateDocumentExpiryApi(doc.id, expiryInput || null);
      onUpdated(`Updated expiry date for "${doc.title}".`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to update expiry date.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async () => {
    if (!categoryInput || categoryInput === doc.category) return;
    try {
      setBusy(true);
      setError(null);
      await changeDocumentCategoryApi(doc.id, categoryInput);
      onUpdated(`Changed category of "${doc.title}" to ${categoryInput}.`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to change category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#4655F5] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#202844] truncate">{doc.fileName || doc.title}</h2>
              <p className="text-[11px] text-[#64718A]">
                {doc.documentCode} • {doc.employeeName} ({doc.employeeCode}) • v{doc.versionNumber}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={downloadUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F6FC] hover:bg-[#EAF0FF] text-xs font-semibold text-[#4655F5]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto flex-1">
          {/* Left: Secure Preview */}
          <div className="lg:col-span-7 bg-[#F8F9FF] border-b lg:border-b-0 lg:border-r border-[#E6E9F5] p-4 flex flex-col min-h-[320px]">
            {isPreviewable ? (
              doc.mimeType === 'application/pdf' ? (
                <iframe
                  title={doc.title}
                  src={previewUrl}
                  className="w-full flex-1 min-h-[380px] rounded-xl border border-[#E6E9F5] bg-white"
                />
              ) : (
                <div className="flex-1 flex items-center justify-center bg-white rounded-xl border border-[#E6E9F5] p-3">
                  <img
                    src={previewUrl}
                    alt={doc.title}
                    className="max-h-[380px] object-contain rounded-lg"
                  />
                </div>
              )
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-2 bg-white rounded-xl border border-[#E6E9F5]">
                <FileText className="w-8 h-8 text-[#4655F5]" />
                <div className="text-xs font-bold text-[#202844]">
                  Inline preview unavailable for {doc.mimeType}
                </div>
                <p className="text-[11px] text-[#64718A] max-w-xs">
                  Use the authorized Download button to inspect this document securely.
                </p>
                <a
                  href={downloadUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Document</span>
                </a>
              </div>
            )}
          </div>

          {/* Right: Metadata, Verification & History */}
          <div className="lg:col-span-5 p-4 space-y-4 text-xs">
            {error && (
              <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold">
                {error}
              </div>
            )}

            <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64718A]">Status</span>
                <span className="font-bold text-[#202844]">{doc.verificationStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Confidentiality</span>
                <span className="font-semibold text-[#202844]">{doc.confidentialityLevel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Employee File</span>
                <Link
                  href={`/admin/employees/${doc.employeeId}`}
                  className="inline-flex items-center gap-1 font-semibold text-[#4655F5] hover:underline"
                >
                  <span>Open Profile</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {canEdit && (
              <div className="space-y-2.5 p-3 rounded-xl border border-[#E6E9F5]">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                      Category
                    </label>
                    <select
                      value={categoryInput}
                      onChange={(e) => setCategoryInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                    >
                      {documentTypes.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={busy || categoryInput === doc.category}
                    onClick={handleSaveCategory}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F4F6FC] hover:bg-[#EAF0FF] text-[#4655F5] font-semibold disabled:opacity-45 cursor-pointer"
                  >
                    Update
                  </button>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[#64718A] mb-1">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={expiryInput}
                      onChange={(e) => setExpiryInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveExpiry}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F4F6FC] hover:bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Calendar className="w-3 h-3" />
                    <span>Save</span>
                  </button>
                </div>
              </div>
            )}

            {canReview && (
              <div className="space-y-2.5 p-3 rounded-xl border border-[#E6E9F5]">
                <div className="font-bold text-[#202844]">HR Verification Controls</div>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional verification notes..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6E9F5]"
                />
                {showRejectBox && (
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Required rejection reason (min 3 characters)..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#FCD5DF] bg-[#FFEAF0]/40"
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  {doc.verificationStatus !== 'Verified' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleVerify}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0CA58A] hover:bg-[#098B74] text-white font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verify</span>
                    </button>
                  )}
                  {!showRejectBox ? (
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFEAF0] hover:bg-[#FCD5DF] text-[#DC526A] font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleReject}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#DC526A] text-white font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Confirm Reject</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRequestReplacement}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E6E9F5] bg-white hover:bg-[#F7F8FF] text-[#202844] font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Request Replacement</span>
                  </button>
                </div>
              </div>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestReplaceUpload(doc);
                }}
                className="w-full py-2 rounded-xl border border-[#D5E0FF] bg-[#EAF0FF]/60 hover:bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer"
              >
                Upload Replacement Version (v{doc.versionNumber + 1})
              </button>
            )}

            <div className="space-y-2">
              <div className="font-bold text-[#202844]">Verification History</div>
              {doc.verificationHistory.length === 0 ? (
                <p className="text-[#64718A]">No verification history recorded.</p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {doc.verificationHistory.map((h, i) => (
                    <div key={i} className="p-2 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5]">
                      <div className="flex justify-between font-semibold text-[#202844]">
                        <span>
                          {h.previousStatus} → {h.newStatus}
                        </span>
                        <span className="text-[10px] text-[#7C879B]">{h.actorName}</span>
                      </div>
                      {(h.reason || h.notes) && (
                        <div className="text-[11px] text-[#64718A] mt-0.5">
                          {h.reason || h.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DocumentTypesModal({
  open,
  types,
  canManage,
  onClose,
  onChanged,
}: {
  open: boolean;
  types: DocumentTypeItem[];
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [expiryRequired, setExpiryRequired] = useState(false);
  const [requiredForEnrollment, setRequiredForEnrollment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await createDocumentTypeApi({
        name: name.trim(),
        description: description.trim() || undefined,
        expiryRequired,
        requiredForEnrollment,
      });
      setName('');
      setDescription('');
      setExpiryRequired(false);
      setRequiredForEnrollment(false);
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'Unable to create document type.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (t: DocumentTypeItem, field: 'isActive' | 'expiryRequired' | 'requiredForEnrollment') => {
    try {
      setError(null);
      await updateDocumentTypeApi(t.id, { [field]: !t[field] });
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'Unable to update document type.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Document Types &amp; Policies</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold">
              {error}
            </div>
          )}

          <div className="divide-y divide-[#EEF1FA] border border-[#E6E9F5] rounded-xl">
            {types.map((t) => (
              <div key={t.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-[#202844] flex items-center gap-2">
                    <span>{t.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F4F6FC] text-[#64718A] text-[10px]">
                      {t.documentCount} docs
                    </span>
                  </div>
                  {t.description && (
                    <div className="text-[11px] text-[#64718A]">{t.description}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => toggleFlag(t, 'requiredForEnrollment')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer disabled:cursor-default ${
                      t.requiredForEnrollment
                        ? 'bg-[#EAF0FF] text-[#4655F5]'
                        : 'bg-[#F4F6FC] text-[#7C879B]'
                    }`}
                  >
                    {t.requiredForEnrollment ? 'Enrollment Req' : 'Optional'}
                  </button>
                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => toggleFlag(t, 'expiryRequired')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer disabled:cursor-default ${
                      t.expiryRequired
                        ? 'bg-[#FFF4E0] text-[#D98218]'
                        : 'bg-[#F4F6FC] text-[#7C879B]'
                    }`}
                  >
                    {t.expiryRequired ? 'Expiry Req' : 'No Expiry Req'}
                  </button>
                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => toggleFlag(t, 'isActive')}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer disabled:cursor-default ${
                      t.isActive
                        ? 'bg-[#E5F8F3] text-[#0CA58A]'
                        : 'bg-[#FFEAF0] text-[#DC526A]'
                    }`}
                  >
                    {t.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {canManage && (
            <form onSubmit={handleCreate} className="p-3.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-2.5">
              <div className="font-bold text-[#202844]">Add Custom Document Type</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Category name..."
                  className="px-3 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Description..."
                  className="px-3 py-1.5 rounded-lg border border-[#E6E9F5] bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-[#64718A]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requiredForEnrollment}
                      onChange={(e) => setRequiredForEnrollment(e.target.checked)}
                    />
                    <span>Required for HR Enrollment</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={expiryRequired}
                      onChange={(e) => setExpiryRequired(e.target.checked)}
                    />
                    <span>Expiry Required</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3.5 py-1.5 rounded-lg bg-[#2F6BFF] text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Adding...' : 'Add Document Type'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
