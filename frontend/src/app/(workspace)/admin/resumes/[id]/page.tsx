'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  FileText,
  Mail,
  MapPin,
  Phone,
  Upload,
  Clock,
  Send,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import {
  CANDIDATE_STAGES,
  CandidateStage,
  addCandidateNoteApi,
  fetchCandidateDetail,
  getCandidateResumeDownloadUrl,
  updateCandidateStageApi,
  uploadCandidateResumeApi,
} from '@/lib/candidatesApi';
import { CandidateDetailView } from '@/components/modules/resumes/CandidateDetailView';
import { ResumeAccessRestricted } from '@/components/modules/resumes/ResumeAccessRestricted';

interface AdminResumeDetailPageProps {
  params: { id: string };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export default function AdminResumeDetailPage({ params }: AdminResumeDetailPageProps) {
  const { effectiveGrants } = useAuth();
  const canView = Boolean(effectiveGrants?.modules?.resumes?.actions?.includes('view'));
  const canEdit = Boolean(effectiveGrants?.modules?.resumes?.actions?.includes('edit'));

  const isMongoId = /^[a-f\d]{24}$/i.test(params.id);

  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchCandidateDetail>> | null>(
    null
  );
  const [loading, setLoading] = useState(isMongoId);
  const [noteText, setNoteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isMongoId || !canView) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetchCandidateDetail(params.id);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load candidate profile.');
    } finally {
      setLoading(false);
    }
  }, [isMongoId, canView, params.id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!canView) {
    return (
      <PageContainer>
        <ResumeAccessRestricted />
      </PageContainer>
    );
  }

  // Legacy mock ID fallback
  if (!isMongoId) {
    return (
      <PageContainer>
        <CandidateDetailView candidateId={params.id} />
      </PageContainer>
    );
  }

  if (loading && !detail) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center text-xs text-[#64718A]">
          Loading candidate profile...
        </div>
      </PageContainer>
    );
  }

  if (error || !detail) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-3">
          <p className="text-xs font-semibold text-[#DC526A]">
            {error || 'Candidate record not found.'}
          </p>
          <Link
            href="/admin/resumes"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Resume Database</span>
          </Link>
        </div>
      </PageContainer>
    );
  }

  const { candidate, documents, activities, talentPools } = detail;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setBusy(true);
      const b64 = await fileToBase64(file);
      await uploadCandidateResumeApi(candidate.id, {
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        contentBase64: b64,
      });
      await loadDetail();
    } catch (err: any) {
      setError(err?.message || 'Resume upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      setBusy(true);
      await addCandidateNoteApi(candidate.id, noteText.trim());
      setNoteText('');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#202844]">{candidate.fullName}</h1>
              <span className="px-2 py-0.5 rounded-full bg-[#F4F6FC] text-[#64718A] text-[11px] font-mono">
                {candidate.candidateCode}
              </span>
            </div>
            <p className="text-xs text-[#64718A] mt-0.5">
              {candidate.targetRole} • {candidate.experienceYears.toFixed(1)} yrs •{' '}
              {candidate.source}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/resumes"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] text-xs font-semibold text-[#202844]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Directory</span>
            </Link>
            {canEdit && (
              <select
                value={candidate.stage}
                onChange={async (e) => {
                  await updateCandidateStageApi(candidate.id, e.target.value as CandidateStage);
                  loadDetail();
                }}
                className="px-3 py-2 rounded-xl bg-[#2F6BFF] text-white text-xs font-semibold cursor-pointer"
              >
                {CANDIDATE_STAGES.map((st) => (
                  <option key={st} value={st} className="text-[#202844] bg-white">
                    Stage: {st}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="crm-glass-card rounded-2xl p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-[#202844]">Candidate Overview</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#4655F5]" />
                  <span className="font-medium text-[#202844]">{candidate.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#4655F5]" />
                  <span className="font-medium text-[#202844]">{candidate.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#4655F5]" />
                  <span className="font-medium text-[#202844]">{candidate.location}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E6E9F5]">
                {(candidate.skills || []).map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 rounded-lg bg-[#EAF0FF] text-[#4655F5] text-[11px] font-semibold"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            {/* Activity & Notes */}
            <div className="crm-glass-card rounded-2xl p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold text-[#202844]">Sourcing Activity &amp; Notes</h2>
              {canEdit && (
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add sourcing note or interview feedback..."
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F8F9FF]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3.5 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {activities.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#64718A]">
                      <span className="font-semibold text-[#4655F5]">{a.activityType}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(a.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                      </span>
                    </div>
                    <p className="text-[#202844]">{a.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            {/* Resumes */}
            <div className="crm-glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#202844]">Uploaded Resumes</h2>
                {canEdit && (
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF0FF] text-[#4655F5] font-semibold cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {documents.length === 0 ? (
                <p className="text-[#64718A]">No resume uploaded yet.</p>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-2.5 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-[#4655F5] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#202844] truncate">{doc.fileName}</div>
                          <div className="text-[10px] text-[#7C879B]">
                            {Math.round(doc.sizeBytes / 1024)} KB
                          </div>
                        </div>
                      </div>
                      <a
                        href={getCandidateResumeDownloadUrl(candidate.id, doc.id)}
                        className="p-1.5 rounded-lg bg-white border border-[#E6E9F5] text-[#4655F5] hover:bg-[#EAF0FF]"
                        title="Download Resume"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Talent Pools */}
            <div className="crm-glass-card rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-bold text-[#202844]">Talent Pools</h2>
              {talentPools.length === 0 ? (
                <p className="text-[#64718A]">Not assigned to any talent pool.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {talentPools.map((p) => (
                    <span
                      key={p.id}
                      className="px-2.5 py-1 rounded-lg bg-[#F2EDFF] text-[#8556F6] font-semibold"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
