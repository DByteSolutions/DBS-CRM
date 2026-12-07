'use client';

import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Lock,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  addInquiryInternalNoteApi,
  addInquiryUpdateApi,
  approveInquiryApi,
  archiveInquiryApi,
  assignInquiryApi,
  cancelInquiryApi,
  closeInquiryApi,
  duplicateInquiryApi,
  escalateInquiryApi,
  forwardInquiryApprovalApi,
  getInquiryAttachmentDownloadUrl,
  InquiryDetailResponse,
  rejectInquiryApi,
  reopenInquiryApi,
  requestInquiryApprovalApi,
  requestInquiryClarificationApi,
  resolveInquiryApi,
  startInquiryApi,
  submitDraftInquiryApi,
} from '@/lib/inquiriesApi';
import { useAuth } from '@/context/AuthContext';

interface InquiryDetailsPanelProps {
  detail: InquiryDetailResponse | null;
  loading: boolean;
  teams: Array<{ id: string; name: string }>;
  employees: Array<{ id: string; fullName: string; designation: string }>;
  onRefresh: () => void;
  onClosePanel?: () => void;
}

type DetailTab = 'details' | 'updates' | 'notes' | 'approvals' | 'files' | 'activity';

export function InquiryDetailsPanel({
  detail,
  loading,
  teams,
  employees,
  onRefresh,
  onClosePanel,
}: InquiryDetailsPanelProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<DetailTab>('details');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [updateText, setUpdateText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [modalMode, setModalMode] = useState<
    null | 'assign' | 'resolve' | 'reject' | 'escalate' | 'clarify'
  >(null);
  const [assignTeamId, setAssignTeamId] = useState('');
  const [assignUserId, setAssignUserId] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [rootCauseInput, setRootCauseInput] = useState('');

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 space-y-3 animate-pulse">
        <div className="h-5 w-48 bg-[#EDF1FA] rounded" />
        <div className="h-24 bg-[#F5F7FD] rounded-xl" />
        <div className="h-36 bg-[#F5F7FD] rounded-xl" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="bg-white rounded-2xl border border-[#E6E9F5] p-8 text-center text-xs text-[#64718A]">
        Select an inquiry from the list to view full details, updates, approvals, and actions.
      </div>
    );
  }

  const { inquiry, canViewInternalNotes, updates, internalNotes, approvals, attachments, activity } =
    detail;

  const isRequester = inquiry.requesterEmployeeId === user?.employee?.id;
  const role = user?.primaryRole || 'EMPLOYEE';
  const isPrivileged = role === 'SUPER_ADMIN' || role === 'HR' || role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER';
  const isAssignee = inquiry.assignedUserId === user?.employee?.id;
  const canManage = isPrivileged || isAssignee;

  const runAction = async (fn: () => Promise<unknown>) => {
    try {
      setBusy(true);
      setError(null);
      await fn();
      setModalMode(null);
      setReasonInput('');
      setRootCauseInput('');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#202844]">{inquiry.title}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-[#EEF2FF] text-[#3546F3] font-semibold">
              {inquiry.inquiryNumber}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#FEF3C7] text-[#D97706] font-semibold">
              {inquiry.status.replace(/_/g, ' ')}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#FFEAF0] text-[#DC526A] font-semibold">
              {inquiry.priority}
            </span>
          </div>
        </div>
        {onClosePanel && (
          <button
            type="button"
            onClick={onClosePanel}
            className="p-1 rounded-lg text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A]">
          {error}
        </div>
      )}

      {/* Contextual Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#F1F3FA] pb-2 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('details')}
          className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
            tab === 'details' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
          }`}
        >
          Details
        </button>
        <button
          type="button"
          onClick={() => setTab('updates')}
          className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
            tab === 'updates' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
          }`}
        >
          Updates ({updates.length})
        </button>
        {canViewInternalNotes && (
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
              tab === 'notes' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
            }`}
          >
            Internal Notes ({internalNotes.length})
          </button>
        )}
        {inquiry.approvalRequired && (
          <button
            type="button"
            onClick={() => setTab('approvals')}
            className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
              tab === 'approvals' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
            }`}
          >
            Approval Flow ({approvals.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('files')}
          className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
            tab === 'files' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
          }`}
        >
          Files ({attachments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('activity')}
          className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
            tab === 'activity' ? 'bg-[#3546F3] text-white' : 'text-[#64718A] hover:bg-[#F7F8FF]'
          }`}
        >
          Activity ({activity.length})
        </button>
      </div>

      {/* Tab Body */}
      {tab === 'details' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[#64718A]">Raised By</p>
              <p className="font-semibold text-[#202844]">{inquiry.requesterName}</p>
            </div>
            <div>
              <p className="text-[#64718A]">Department</p>
              <p className="font-semibold text-[#202844]">{inquiry.department}</p>
            </div>
            <div>
              <p className="text-[#64718A]">Inquiry Type</p>
              <p className="font-semibold text-[#202844]">{inquiry.category}</p>
            </div>
            <div>
              <p className="text-[#64718A]">Assigned Team / User</p>
              <p className="font-semibold text-[#202844]">
                {inquiry.assignedUserName || inquiry.assignedTeamName || 'Unassigned'}
              </p>
            </div>
            <div>
              <p className="text-[#64718A]">Visibility</p>
              <p className="font-semibold text-[#202844]">{inquiry.visibilityClassification}</p>
            </div>
            <div>
              <p className="text-[#64718A]">Due Date</p>
              <p className="font-semibold text-[#202844]">
                {inquiry.dueAt ? new Date(inquiry.dueAt).toLocaleDateString() : 'Not set'}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F8FAFF] border border-[#E6E9F5] space-y-1">
            <p className="font-bold text-[#202844]">Description</p>
            <p className="text-[#445275] leading-relaxed whitespace-pre-wrap">
              {inquiry.description}
            </p>
          </div>

          {inquiry.resolutionSummary && (
            <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] space-y-1">
              <p className="font-bold text-[#065F46]">Resolution Summary</p>
              <p className="text-[#065F46]">{inquiry.resolutionSummary}</p>
              {inquiry.rootCauseAction && (
                <p className="text-[11px] text-[#065F46] opacity-90">
                  Action Taken: {inquiry.rootCauseAction}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'updates' && (
        <div className="space-y-3 text-xs">
          <div className="max-h-56 overflow-y-auto space-y-2">
            {updates.length === 0 ? (
              <p className="text-center text-[#64718A] py-4">No updates yet.</p>
            ) : (
              updates.map((u) => (
                <div
                  key={u.id}
                  className={`p-3 rounded-xl border ${
                    u.isClarificationRequest
                      ? 'bg-[#FEF3C7] border-[#FDE68A]'
                      : 'bg-[#F8FAFF] border-[#E6E9F5]'
                  }`}
                >
                  <div className="flex justify-between mb-1">
                    <span className="font-bold text-[#202844]">
                      {u.authorName} {u.isClarificationRequest ? '(Clarification Requested)' : ''}
                    </span>
                    <span className="text-[10px] text-[#64718A]">
                      {new Date(u.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#445275]">{u.message}</p>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={updateText}
              onChange={(e) => setUpdateText(e.target.value)}
              placeholder="Write a reply or status update..."
              className="flex-1 px-3 py-2 rounded-xl border border-[#DCE3FA]"
            />
            <button
              type="button"
              disabled={busy || !updateText.trim()}
              onClick={() =>
                void runAction(async () => {
                  await addInquiryUpdateApi(inquiry.id, updateText.trim());
                  setUpdateText('');
                })
              }
              className="px-3 py-2 rounded-xl bg-[#3546F3] text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {tab === 'notes' && canViewInternalNotes && (
        <div className="space-y-3 text-xs">
          <div className="p-2 rounded-xl bg-[#FEF3C7] text-[#92400E] flex items-center gap-1.5 text-[11px]">
            <Lock className="w-3.5 h-3.5 shrink-0" /> Confidential internal notes (hidden from
            requester).
          </div>
          <div className="max-h-52 overflow-y-auto space-y-2">
            {internalNotes.length === 0 ? (
              <p className="text-center text-[#64718A] py-4">No internal notes yet.</p>
            ) : (
              internalNotes.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-[#F8FAFF] border border-[#E6E9F5]">
                  <div className="flex justify-between mb-1">
                    <span className="font-bold text-[#202844]">{n.authorName}</span>
                    <span className="text-[10px] text-[#64718A]">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#445275]">{n.note}</p>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add confidential internal note..."
              className="flex-1 px-3 py-2 rounded-xl border border-[#DCE3FA]"
            />
            <button
              type="button"
              disabled={busy || !noteText.trim()}
              onClick={() =>
                void runAction(async () => {
                  await addInquiryInternalNoteApi(inquiry.id, noteText.trim());
                  setNoteText('');
                })
              }
              className="px-3 py-2 rounded-xl bg-[#202844] text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              Add Note
            </button>
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-2.5 text-xs">
          {approvals.length === 0 ? (
            <p className="text-[#64718A] text-center py-4">No approval stages recorded.</p>
          ) : (
            approvals.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl border border-[#E6E9F5] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-[#202844]">
                    Level {a.level}: {a.stageLabel}
                  </p>
                  <p className="text-[11px] text-[#64718A]">
                    Approver: {a.decidedByName || a.assignedApproverName}
                  </p>
                  {a.reason && <p className="text-[11px] text-[#DC526A]">Reason: {a.reason}</p>}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {a.decision}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'files' && (
        <div className="space-y-2 text-xs">
          {attachments.length === 0 ? (
            <p className="text-center text-[#64718A] py-4">No files attached.</p>
          ) : (
            attachments.map((f) => (
              <div
                key={f.id}
                className="p-3 rounded-xl border border-[#E6E9F5] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[#202844]">{f.fileName}</p>
                  <p className="text-[11px] text-[#64718A]">
                    {Math.round(f.sizeBytes / 1024)} KB · {f.uploadedByName}
                  </p>
                </div>
                <a
                  href={getInquiryAttachmentDownloadUrl(inquiry.id, f.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded-lg border border-[#DCE3FA] text-[#3546F3] hover:bg-[#EAF0FF]"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'activity' && (
        <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
          {activity.length === 0 ? (
            <p className="text-center text-[#64718A] py-4">No activity recorded yet.</p>
          ) : (
            activity.map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between py-2 border-b border-[#F1F3FA]"
              >
                <span className="font-medium text-[#202844] inline-flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#3546F3]" />
                  {act.action} · {act.actorName}
                </span>
                <span className="text-[10px] text-[#64718A]">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="pt-3 border-t border-[#F1F3FA] flex flex-wrap gap-2 text-xs">
        {inquiry.status === 'DRAFT' && isRequester && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => submitDraftInquiryApi(inquiry.id))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3546F3] text-white font-semibold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Submit Draft
          </button>
        )}

        {canManage && ['PENDING', 'SUBMITTED', 'REOPENED', 'WAITING_FOR_INFORMATION'].includes(inquiry.status) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => startInquiryApi(inquiry.id))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3546F3] text-white font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Start Progress
          </button>
        )}

        {canManage && !['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(inquiry.status) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setModalMode('assign')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#202844] font-semibold hover:bg-[#F7F8FF] cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#3546F3]" /> Assign / Reassign
          </button>
        )}

        {canManage && !inquiry.approvalRequired && !['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(inquiry.status) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => requestInquiryApprovalApi(inquiry.id))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#202844] font-semibold hover:bg-[#F7F8FF] cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#7C3AED]" /> Request Approval
          </button>
        )}

        {inquiry.approvalRequired && inquiry.approvalStatus === 'PENDING' && !isRequester && isPrivileged && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => approveInquiryApi(inquiry.id))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setModalMode('reject')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" /> Reject
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => forwardInquiryApprovalApi(inquiry.id))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#202844] font-semibold cursor-pointer"
            >
              Forward Level
            </button>
          </>
        )}

        {canManage && !['RESOLVED', 'CLOSED', 'ARCHIVED', 'CANCELLED'].includes(inquiry.status) && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setModalMode('clarify')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#202844] font-semibold cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Ask Clarification
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setModalMode('escalate')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] text-[#92400E] font-semibold cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" /> Escalate
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setModalMode('resolve')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Mark as Resolved
            </button>
          </>
        )}

        {inquiry.status === 'RESOLVED' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => closeInquiryApi(inquiry.id))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#202844] text-white font-semibold cursor-pointer"
          >
            Close Inquiry
          </button>
        )}

        {['RESOLVED', 'CLOSED', 'ARCHIVED'].includes(inquiry.status) && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => reopenInquiryApi(inquiry.id))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3546F3] text-white font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reopen Inquiry
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction(() => duplicateInquiryApi(inquiry.id))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#202844] font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Duplicate as New
            </button>
            {isPrivileged && inquiry.status !== 'ARCHIVED' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void runAction(() => archiveInquiryApi(inquiry.id))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-[#64718A] font-semibold cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" /> Archive
              </button>
            )}
          </>
        )}

        {isRequester && !['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(inquiry.status) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => cancelInquiryApi(inquiry.id))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FBCFE8] text-[#DC526A] font-semibold cursor-pointer"
          >
            Cancel Inquiry
          </button>
        )}
      </div>

      {/* Contextual Action Modal */}
      {modalMode && (
        <div className="p-4 rounded-xl bg-[#F7F9FF] border border-[#DCE3FA] space-y-3 text-xs">
          {modalMode === 'assign' && (
            <>
              <p className="font-bold text-[#202844]">Assign / Reassign Inquiry</p>
              <select
                value={assignTeamId}
                onChange={(e) => setAssignTeamId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">Keep / Select Team...</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
              >
                <option value="">Keep / Select Assignee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.designation})
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCE3FA] bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(() =>
                      assignInquiryApi(inquiry.id, {
                        assignedTeamId: assignTeamId || undefined,
                        assignedUserId: assignUserId || undefined,
                      })
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#3546F3] text-white font-semibold cursor-pointer"
                >
                  Save Assignment
                </button>
              </div>
            </>
          )}

          {modalMode === 'resolve' && (
            <>
              <p className="font-bold text-[#202844]">Mark Inquiry as Resolved</p>
              <textarea
                rows={2}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Resolution summary *"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
              />
              <input
                type="text"
                value={rootCauseInput}
                onChange={(e) => setRootCauseInput(e.target.value)}
                placeholder="Root cause / Action taken (optional)"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCE3FA] bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || !reasonInput.trim()}
                  onClick={() =>
                    void runAction(() =>
                      resolveInquiryApi(inquiry.id, {
                        resolutionSummary: reasonInput.trim(),
                        rootCauseAction: rootCauseInput.trim() || undefined,
                      })
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#0CA58A] text-white font-semibold cursor-pointer"
                >
                  Confirm Resolved
                </button>
              </div>
            </>
          )}

          {(modalMode === 'reject' || modalMode === 'escalate' || modalMode === 'clarify') && (
            <>
              <p className="font-bold text-[#202844]">
                {modalMode === 'reject'
                  ? 'Rejection Reason'
                  : modalMode === 'escalate'
                    ? 'Escalation Reason'
                    : 'Clarification Request'}
              </p>
              <textarea
                rows={2}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Enter reason..."
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCE3FA] bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || !reasonInput.trim()}
                  onClick={() =>
                    void runAction(() => {
                      if (modalMode === 'reject') {
                        return rejectInquiryApi(inquiry.id, reasonInput.trim());
                      }
                      if (modalMode === 'escalate') {
                        return escalateInquiryApi(inquiry.id, reasonInput.trim());
                      }
                      return requestInquiryClarificationApi(inquiry.id, reasonInput.trim());
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#3546F3] text-white font-semibold cursor-pointer"
                >
                  Submit
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
