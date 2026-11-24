'use client';

/**
 * Dream Byte Solutions — Candidate Profile & Dossier Detail View
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Building,
  Briefcase,
  Clock,
  Calendar,
  FileText,
  GitBranch,
  Star,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Download,
  Trash2,
  MessageSquare,
  History,
  Lock,
  Shield,
  Eye,
  Plus,
  Video,
  Info,
  ExternalLink,
} from 'lucide-react';
import {
  CandidateRecord,
  RecruitmentStage,
  InterviewStatus,
  InterviewOutcome,
} from '@/types/candidates';
import { useCandidate } from '@/context/CandidateContext';
import { useRolePreview } from '@/context/RolePreviewContext';
import {
  getRecruitmentStageBadge,
  getSourceBadge,
  getInterviewStatusBadge,
  getInterviewOutcomeBadge,
  formatCandidateSalaryINR,
  detectDuplicateCandidates,
} from '@/lib/candidateSelectors';
import { CandidateStageModal } from './CandidateStageModal';
import { CandidateInterviewModal } from './CandidateInterviewModal';
import { ResumeUploadModal } from './ResumeUploadModal';

interface CandidateDetailViewProps {
  candidateId: string;
}

export function CandidateDetailView({ candidateId }: CandidateDetailViewProps) {
  const {
    candidates,
    changeCandidateStage,
    addCandidateNote,
    addResumeMetadata,
    removeResumeMetadata,
    addInterview,
    updateInterview,
  } = useCandidate();

  const candidate = candidates.find((c) => c.id === candidateId);
  const { role } = useRolePreview();
  const canViewConfidentialNotes = role === 'SUPER_ADMIN' || role === 'HR';

  // Revoke temporary object URLs on unmount or candidate switch
  useEffect(() => {
    return () => {
      candidate?.resumes?.forEach((res) => {
        if (res.localPreviewUrl && res.localPreviewUrl.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(res.localPreviewUrl);
          } catch {
            // Safe fallback
          }
        }
      });
    };
  }, [candidate]);

  const handleDeleteResume = (resumeId: string, localUrl?: string) => {
    if (localUrl && localUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(localUrl);
      } catch {
        // Safe fallback
      }
    }
    if (candidate) {
      removeResumeMetadata(candidate.id, resumeId);
    }
  };

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    'overview' | 'resume' | 'interviews' | 'notes' | 'history'
  >('overview');

  // Modals state
  const [isStageModalOpen, setIsStageModalOpen] = useState<boolean>(false);
  const [isInterviewModalOpen, setIsInterviewModalOpen] = useState<boolean>(false);
  const [isResumeModalOpen, setIsResumeModalOpen] = useState<boolean>(false);

  // Note form state
  const [noteContent, setNoteContent] = useState<string>('');
  const [isConfidentialNote, setIsConfidentialNote] = useState<boolean>(false);
  const [noteMessage, setNoteMessage] = useState<string>('');

  if (!candidate) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm max-w-lg mx-auto my-12">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
          Candidate Profile Not Found
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          The requested candidate profile ID may have been archived or does not exist.
        </p>
        <Link
          href="/admin/resumes"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Candidate Directory
        </Link>
      </div>
    );
  }

  // Detect duplicate matches in background
  const duplicates = detectDuplicateCandidates(candidate, candidates, candidate.id);

  const stageBadge = getRecruitmentStageBadge(candidate.stage);
  const sourceBadge = getSourceBadge(candidate.source);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;

    const res = addCandidateNote(candidate.id, noteContent.trim(), isConfidentialNote);
    if (res.success) {
      setNoteContent('');
      setIsConfidentialNote(false);
      setNoteMessage('Note added successfully.');
      setTimeout(() => setNoteMessage(''), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link
            href="/admin/resumes"
            className="hover:text-blue-600 dark:hover:text-blue-400 font-medium flex items-center gap-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Resume Database
          </Link>
          <span>/</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {candidate.candidateCode}
          </span>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">
            {candidate.fullName}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <Shield className="w-3 h-3 text-emerald-500" />
          Confidential Dossier
        </span>
      </div>

      {/* Candidate Dossier Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Identity & Basic Role Info */}
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-extrabold text-2xl flex items-center justify-center shrink-0 shadow-md">
              {candidate.fullName.charAt(0)}
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                  {candidate.fullName}
                </h1>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                  {candidate.candidateCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${stageBadge.bg} ${stageBadge.text} ${stageBadge.border}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${stageBadge.dot}`} />
                  {stageBadge.label}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${sourceBadge.bg} ${sourceBadge.text}`}
                >
                  {sourceBadge.label}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mt-2 flex-wrap">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {candidate.targetRole} • {candidate.department}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {candidate.currentCompany}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {candidate.currentLocation}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setIsStageModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
            >
              <GitBranch className="w-4 h-4 text-purple-600" />
              Update Stage
            </button>

            <button
              type="button"
              onClick={() => setIsInterviewModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shadow-xs"
            >
              <Calendar className="w-4 h-4 text-indigo-600" />
              Schedule Interview
            </button>

            <button
              type="button"
              onClick={() => setIsResumeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              Attach Resume
            </button>
          </div>
        </div>

        {/* Highlight Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-medium">
              Experience & Notice
            </span>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {candidate.totalExperienceYears} Yrs ({candidate.relevantExperienceYears} Relevant)
            </div>
            <span className="text-[11px] text-slate-500">Notice: {candidate.noticePeriod}</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-medium">
              Compensation (INR ₹)
            </span>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Exp: {formatCandidateSalaryINR(candidate.expectedSalaryINR)}
            </div>
            <span className="text-[11px] text-slate-500">
              Cur: {formatCandidateSalaryINR(candidate.currentSalaryINR)}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-medium">
              Assigned Recruiter
            </span>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {candidate.assignedRecruiterName}
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              {candidate.assignedRecruiterEmployeeId}
            </span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-medium">
              Interviews Logged
            </span>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {candidate.interviews.length} Round{candidate.interviews.length === 1 ? '' : 's'}
            </div>
            <span className="text-[11px] text-slate-500">
              {candidate.interviews.filter((i) => i.status === 'Completed').length} Completed
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {[
          { id: 'overview' as const, label: 'Overview & Profile', icon: Briefcase },
          {
            id: 'resume' as const,
            label: `Resume & Files (${candidate.resumes.length})`,
            icon: FileText,
          },
          {
            id: 'interviews' as const,
            label: `Interviews & Evaluations (${candidate.interviews.length})`,
            icon: Calendar,
          },
          {
            id: 'notes' as const,
            label: `Recruiter Notes (${candidate.notes.length})`,
            icon: MessageSquare,
          },
          {
            id: 'history' as const,
            label: 'Audit Activity Timeline',
            icon: History,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-100">
          {/* Potential Duplicate Alert Banner if detected */}
          {duplicates.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs">
                <span className="font-bold text-amber-900 dark:text-amber-200">
                  Potential Duplicate Match Alert:
                </span>{' '}
                <span className="text-amber-800 dark:text-amber-300">
                  This candidate shares matching contact parameters with{' '}
                  <span className="font-semibold">{duplicates.length} other profile(s)</span> in the database.
                </span>
                <div className="flex items-center gap-2 mt-2">
                  {duplicates.map((dup) => (
                    <Link
                      key={dup.candidate.id}
                      href={`/admin/resumes/${dup.candidate.id}`}
                      className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 hover:underline"
                    >
                      {dup.candidate.fullName} ({dup.candidate.candidateCode})
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Contact & Personal Details Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-500" />
                Contact & Sourcing Information
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Email Address</span>
                  <a
                    href={`mailto:${candidate.email}`}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {candidate.email}
                  </a>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Mobile Phone</span>
                  <a
                    href={`tel:${candidate.phone}`}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:underline"
                  >
                    {candidate.phone}
                  </a>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Current Base Location</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.currentLocation}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Preferred Locations</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.preferredLocations.join(', ')}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Sourcing Channel</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.source}
                  </span>
                </div>

                {candidate.referrerName && (
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Referred By</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {candidate.referrerName}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Employment & Compensation Profile Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-purple-500" />
                Employment & Compensation Expectations
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Current Company</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.currentCompany}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Current Designation</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.currentDesignation}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Total Experience</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.totalExperienceYears} Years
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Current CTC</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatCandidateSalaryINR(candidate.currentSalaryINR)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <span className="text-slate-500">Expected CTC</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatCandidateSalaryINR(candidate.expectedSalaryINR)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Notice Period</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {candidate.noticePeriod}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Skills Breakdown Matrix */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Skills & Technical Capabilities
            </h3>

            <div>
              <span className="text-[11px] font-semibold text-slate-500 block mb-2">
                Primary Core Skills
              </span>
              <div className="flex flex-wrap gap-1.5">
                {candidate.primarySkills.map((sk) => (
                  <span
                    key={sk}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            {candidate.secondarySkills.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <span className="text-[11px] font-semibold text-slate-500 block mb-2">
                  Secondary Skills & Tools
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {candidate.secondarySkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Stage Details (Offer details or rejection justification) */}
          {candidate.offerDetails && (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-5 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Formal Offer Information
              </div>
              <p className="text-emerald-800 dark:text-emerald-300">
                Candidate extended offer with CTC of{' '}
                <span className="font-bold">
                  {formatCandidateSalaryINR(candidate.offerDetails.ctcINR)}
                </span>{' '}
                for the position of <span className="font-bold">{candidate.offerDetails.designation}</span>.
                Expected joining date: <span className="font-bold">{candidate.offerDetails.joiningDate}</span>.
              </p>
            </div>
          )}

          {candidate.rejectionReason && (
            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 rounded-2xl p-5 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                Rejection Justification Feedback
              </div>
              <p className="text-rose-800 dark:text-rose-300 leading-relaxed">
                {candidate.rejectionReason}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Resume & Files */}
      {activeTab === 'resume' && (
        <div className="space-y-6 animate-in fade-in duration-100">
          {/* Demonstration Disclaimer Banner */}
          <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-900 dark:text-blue-300 space-y-1">
              <span className="font-bold">Local File Preview Demonstration Mode:</span>
              <p className="text-blue-800 dark:text-blue-300/90 leading-relaxed">
                Resume documents uploaded in this workspace are processed and rendered entirely within your local browser session.
                No files are permanently uploaded to cloud storage buckets or external servers.
              </p>
            </div>
          </div>

          {candidate.resumes.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center shadow-sm">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                No Resume Files Attached
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                Attach a PDF or DOCX resume to preview qualifications and candidate history.
              </p>
              <button
                type="button"
                onClick={() => setIsResumeModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                Upload Resume Document
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Attached Candidate Resumes ({candidate.resumes.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setIsResumeModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Upload New Version
                </button>
              </div>

              {candidate.resumes.map((res) => (
                <div
                  key={res.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                          {res.fileName}
                          {res.isPrimary && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              Primary Resume
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Size: {res.fileSizeFormatted} • Uploaded by {res.uploadedByName} on{' '}
                          {new Date(res.uploadedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          alert(`Simulated Action: Downloading ${res.fileName} from local storage cache.`)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteResume(res.id, res.localPreviewUrl)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Delete resume attachment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Local Resume Preview Panel */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-blue-500" />
                        Extracted In-Browser Resume Preview
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {res.fileType}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                      {res.previewTextSnippet ||
                        'No textual snippet provided. Document preview loaded in browser.'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Interviews & Evaluations */}
      {activeTab === 'interviews' && (
        <div className="space-y-6 animate-in fade-in duration-100">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Interview Evaluation Pipeline ({candidate.interviews.length})
            </h3>
            <button
              type="button"
              onClick={() => setIsInterviewModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              Schedule New Round
            </button>
          </div>

          {candidate.interviews.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center shadow-sm">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                No Interview Rounds Scheduled
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                Schedule technical rounds, managerial evaluations, or screening calls.
              </p>
              <button
                type="button"
                onClick={() => setIsInterviewModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                Schedule First Interview
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {candidate.interviews.map((intv) => {
                const statusBadge = getInterviewStatusBadge(intv.status);
                const outcomeBadge = getInterviewOutcomeBadge(intv.outcome);

                return (
                  <div
                    key={intv.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            {intv.roundTitle}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${statusBadge.bg} ${statusBadge.text}`}
                          >
                            {statusBadge.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${outcomeBadge.bg} ${outcomeBadge.text}`}
                          >
                            Outcome: {outcomeBadge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-4 text-xs text-slate-500 mt-1 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {new Date(intv.scheduledAt).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}{' '}
                            ({intv.durationMinutes} mins)
                          </span>
                          <span>•</span>
                          <span>Interviewer: <span className="font-semibold text-slate-700 dark:text-slate-300">{intv.interviewerName}</span></span>
                        </div>
                      </div>

                      {/* Stars */}
                      {intv.rating && (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${
                                (intv.rating || 0) >= s
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-200 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Meeting Link */}
                    <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                      <Video className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>{intv.meetingLinkOrLocation}</span>
                    </div>

                    {/* Feedback Notes */}
                    {intv.feedbackNotes && (
                      <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200 block mb-1">
                          Interviewer Feedback & Observations:
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {intv.feedbackNotes}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Recruiter Notes */}
      {activeTab === 'notes' && (
        <div className="space-y-6 animate-in fade-in duration-100">
          {/* Note Form */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Add Recruiter Evaluation Note
            </h3>

            {noteMessage && (
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{noteMessage}</span>
              </div>
            )}

            <form onSubmit={handleAddNote} className="space-y-3">
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Log internal feedback, interview summary, salary negotiation discussions, or cultural evaluation notes..."
                rows={3}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="confidential-note-check"
                    checked={isConfidentialNote}
                    onChange={(e) => setIsConfidentialNote(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 dark:border-slate-700"
                  />
                  <label
                    htmlFor="confidential-note-check"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300 select-none cursor-pointer flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3 text-amber-500" />
                    Mark as Confidential Recruiter Note (HR Eyes Only)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!noteContent.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Post Note
                </button>
              </div>
            </form>
          </div>

          {/* Notes Stream */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Recruiter Note Log ({candidate.notes.length})
            </h3>

            {candidate.notes.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-500">
                No internal recruiter notes logged for this candidate yet.
              </div>
            ) : (
              candidate.notes.map((note) => (
                <div
                  key={note.id}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm space-y-2 ${
                    note.isConfidentialRecruiterNote
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {note.authorName}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        ({note.authorRole})
                      </span>
                      {note.isConfidentialRecruiterNote && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                          <Lock className="w-3 h-3" />
                          Confidential
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(note.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>

                  {note.isConfidentialRecruiterNote && !canViewConfidentialNotes ? (
                    <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>[Confidential Recruiter Evaluation — Content restricted to HR & Super Admin]</span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT: Audit Activity Timeline */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4 animate-in fade-in duration-100">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Recruitment Audit & Activity Log ({candidate.activityLog.length})
          </h3>

          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
            {candidate.activityLog.map((event) => (
              <div key={event.id} className="relative text-xs">
                {/* Timeline node */}
                <span className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-white dark:ring-slate-900" />

                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {event.actionType}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(event.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>

                <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {event.description}
                </p>

                <div className="text-[10px] text-slate-400 mt-1">
                  Actor: <span className="font-medium text-slate-600 dark:text-slate-400">{event.actorName}</span> ({event.actorRole})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <CandidateStageModal
        isOpen={isStageModalOpen}
        candidate={candidate}
        onClose={() => setIsStageModalOpen(false)}
        onUpdateStage={(id, stage, reason, offerDetails) =>
          changeCandidateStage(id, stage, reason, offerDetails)
        }
      />

      <CandidateInterviewModal
        isOpen={isInterviewModalOpen}
        candidate={candidate}
        onClose={() => setIsInterviewModalOpen(false)}
        onSaveInterview={(intvData) => addInterview(candidate.id, intvData)}
      />

      <ResumeUploadModal
        isOpen={isResumeModalOpen}
        candidateName={candidate.fullName}
        onClose={() => setIsResumeModalOpen(false)}
        onUpload={(resData) => addResumeMetadata(candidate.id, resData)}
      />
    </div>
  );
}
