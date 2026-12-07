'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Info,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createInquiryApi,
  INQUIRY_CATEGORIES,
  uploadInquiryAttachmentApi,
} from '@/lib/inquiriesApi';
import { fetchTeams } from '@/lib/teamsApi';
import { useAuth } from '@/context/AuthContext';

interface NewInquiryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const DEPARTMENTS = [
  'Development',
  'Sales & Business Development',
  'Design',
  'Project Operations',
  'Human Resources',
  'Finance',
  'IT & Infrastructure',
  'Administration',
] as const;

export function NewInquiryDrawer({ isOpen, onClose, onCreated }: NewInquiryDrawerProps) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [teams, setTeams] = useState<Array<{ id: string; name: string }>>([]);
  const [category, setCategory] = useState<string>('Laptop / Hardware Request');
  const [title, setTitle] = useState('');
  const [assignedTeamId, setAssignedTeamId] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [dueAt, setDueAt] = useState('');
  const [department, setDepartment] = useState<string>(
    user?.employee?.department || 'Development'
  );
  const [description, setDescription] = useState('');
  const [approvalRequired, setApprovalRequired] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<
    Array<{ fileName: string; mimeType: string; sizeBytes: number; fileBase64: string }>
  >([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetchTeams({ limit: 50 })
      .then((res) => {
        setTeams((res.items ?? []).map((t) => ({ id: t.id, name: t.name })));
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const role = user?.primaryRole || 'EMPLOYEE';
  const derivedVisibility =
    role === 'SUPER_ADMIN'
      ? 'Admin Inquiry → Authorized Administration & Assigned Team'
      : role === 'HR'
        ? 'HR Inquiry → Visible to Admin & Assigned Participants'
        : role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER'
          ? 'Manager Inquiry → Visible to HR, Admin & Assigned Team'
          : 'Employee Inquiry → Visible to Manager, HR & Admin';

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 5 - pendingFiles.length)
      .forEach((file) => {
        if (file.size > 25 * 1024 * 1024) {
          setError(`File '${file.name}' exceeds 25 MB limit.`);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          setPendingFiles((prev) => [
            ...prev,
            {
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              fileBase64: String(reader.result || ''),
            },
          ]);
        };
        reader.readAsDataURL(file);
      });
  };

  const handleSubmit = async (saveAsDraft: boolean) => {
    if (submitting) return;
    if (!title.trim() || title.trim().length < 3) {
      setError('Please enter a subject (at least 3 characters).');
      return;
    }
    if (!description.trim() || description.trim().length < 5) {
      setError('Please enter a detailed description.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const selectedTeam = teams.find((t) => t.id === assignedTeamId);
      const res = await createInquiryApi({
        title: title.trim(),
        category,
        description: description.trim(),
        priority,
        department,
        assignedTeamId: assignedTeamId || null,
        assignedTeamName: selectedTeam?.name || '',
        dueAt: dueAt || undefined,
        approvalRequired,
        saveAsDraft,
      });

      for (const f of pendingFiles) {
        await uploadInquiryAttachmentApi(res.inquiry.id, {
          fileName: f.fileName,
          mimeType: f.mimeType,
          fileBase64: f.fileBase64,
        });
      }

      setTitle('');
      setDescription('');
      setPendingFiles([]);
      setDueAt('');
      setApprovalRequired(false);
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-md" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#202844]">New Inquiry</h2>
              <p className="text-xs text-[#64718A]">
                Create a new inquiry or internal request for the appropriate team.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-[#DC526A] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          {/* Category + Visibility Logic Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Inquiry Type *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA] bg-white"
              >
                {INQUIRY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F7FF] border border-[#DCE3FA] space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#202844]">
                <Info className="w-3.5 h-3.5 text-[#3546F3]" />
                <span>Visibility & Recipient Logic</span>
              </div>
              <p className="text-[11px] text-[#445275] leading-snug">{derivedVisibility}</p>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">Subject *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Request for New Development Laptop"
              className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">
                Send To / Internal Team
              </label>
              <select
                value={assignedTeamId}
                onChange={(e) => setAssignedTeamId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">Auto-route by visibility</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Priority *</label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')
                }
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#202844] mb-1">Due Date</label>
              <input
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">
              Related Department *
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-[#202844]">Description *</label>
              <span className="text-[11px] text-[#64718A]">{description.length} / 5000</span>
            </div>
            <textarea
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide clear context, requirements, or policy questions..."
              className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3FA]"
            />
          </div>

          {/* Attachments */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 font-semibold text-[#202844]">
              <Paperclip className="w-3.5 h-3.5" /> Attachments
            </label>
            <div
              onClick={() => fileRef.current?.click()}
              className="p-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFF] text-center cursor-pointer hover:border-[#3546F3]"
            >
              <Upload className="w-5 h-5 text-[#3546F3] mx-auto mb-1" />
              <p className="font-semibold text-[#202844]">Click to upload supporting files</p>
              <p className="text-[11px] text-[#64718A]">
                Max 5 files · Up to 25 MB each (PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, ZIP)
              </p>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
            </div>

            {pendingFiles.length > 0 && (
              <div className="space-y-1.5">
                {pendingFiles.map((f, idx) => (
                  <div
                    key={`${f.fileName}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F7F8FF] border border-[#E6E9F5]"
                  >
                    <span className="truncate font-medium text-[#202844]">
                      {f.fileName} ({Math.round(f.sizeBytes / 1024)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-[#DC526A] hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Internal Approval Needed */}
          <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E6E9F5] bg-[#F8FAFF] cursor-pointer">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#3546F3]" />
              <div>
                <p className="font-bold text-[#202844]">Internal Approval Needed</p>
                <p className="text-[11px] text-[#64718A]">
                  Require formal management approval before processing this inquiry.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={approvalRequired}
              onChange={(e) => setApprovalRequired(e.target.checked)}
            />
          </label>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-[#E6E9F5] bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {submitting ? 'Submitting...' : 'Submit Inquiry'}
          </button>
        </div>
      </div>
    </div>
  );
}
