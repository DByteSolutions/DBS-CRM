'use client';

/**
 * Dream Byte Solutions — Candidate Interview Scheduling & Evaluation Modal
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import { Calendar, X, Check, Star, Video, AlertCircle, Clock } from 'lucide-react';
import {
  CandidateRecord,
  CandidateInterviewRecord,
  InterviewType,
  InterviewStatus,
  InterviewOutcome,
  INTERVIEW_TYPES,
  INTERVIEW_STATUSES,
  INTERVIEW_OUTCOMES,
} from '@/types/candidates';

interface CandidateInterviewModalProps {
  isOpen: boolean;
  candidate: CandidateRecord | null;
  existingInterview?: CandidateInterviewRecord | null;
  onClose: () => void;
  onSaveInterview: (interviewData: Omit<CandidateInterviewRecord, 'id' | 'candidateId'>) => void;
}

const CANONICAL_INTERVIEWERS = [
  { id: 'emp-neha', name: 'Neha Kapoor', role: 'Talent Acquisition & HR Lead' },
  { id: 'emp-rohan', name: 'Rohan Mehta', role: 'Delivery Lead' },
  { id: 'emp-aditya', name: 'Aditya Sharma', role: 'Managing Director & CTO' },
  { id: 'emp-priya', name: 'Priya Verma', role: 'Head of Sales & Deals' },
];

export function CandidateInterviewModal({
  isOpen,
  candidate,
  existingInterview,
  onClose,
  onSaveInterview,
}: CandidateInterviewModalProps) {
  const isEditing = !!existingInterview;

  const [roundTitle, setRoundTitle] = useState<string>(
    existingInterview?.roundTitle || 'Technical Interview Round 1'
  );
  const [interviewType, setInterviewType] = useState<InterviewType>(
    existingInterview?.interviewType || 'Technical Round 1'
  );

  // Default to tomorrow 11:00 AM
  const defaultDateTime = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(11, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  };

  const [scheduledAt, setScheduledAt] = useState<string>(
    existingInterview
      ? new Date(existingInterview.scheduledAt).toISOString().slice(0, 16)
      : defaultDateTime()
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    existingInterview?.durationMinutes || 60
  );
  const [interviewerEmployeeId, setInterviewerEmployeeId] = useState<string>(
    existingInterview?.interviewerEmployeeId || 'emp-rohan'
  );
  const [meetingLink, setMeetingLink] = useState<string>(
    existingInterview?.meetingLinkOrLocation || 'Google Meet (meet.google.com/dbs-eval)'
  );
  const [status, setStatus] = useState<InterviewStatus>(
    existingInterview?.status || 'Scheduled'
  );
  const [outcome, setOutcome] = useState<InterviewOutcome>(
    existingInterview?.outcome || 'Pending'
  );
  const [rating, setRating] = useState<number>(existingInterview?.rating || 0);
  const [feedbackNotes, setFeedbackNotes] = useState<string>(
    existingInterview?.feedbackNotes || ''
  );
  const [error, setError] = useState<string>('');

  if (!isOpen || !candidate) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!roundTitle.trim()) {
      setError('Please provide a descriptive round title.');
      return;
    }

    const interviewer = CANONICAL_INTERVIEWERS.find(
      (i) => i.id === interviewerEmployeeId
    );

    const scheduledDateObj = new Date(scheduledAt);
    if (isNaN(scheduledDateObj.getTime())) {
      setError('Please provide a valid schedule date and time.');
      return;
    }

    onSaveInterview({
      roundTitle: roundTitle.trim(),
      interviewType,
      scheduledAt: scheduledDateObj.toISOString(),
      durationMinutes,
      interviewerEmployeeId,
      interviewerName: interviewer?.name || 'Assigned Interviewer',
      meetingLinkOrLocation: meetingLink.trim() || 'Internal Meeting Room',
      status,
      outcome,
      rating: rating > 0 ? rating : undefined,
      feedbackNotes: feedbackNotes.trim() || undefined,
      conductedAt:
        status === 'Completed'
          ? existingInterview?.conductedAt || new Date().toISOString()
          : undefined,
    });

    handleClose();
  };

  const handleClose = () => {
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Update Interview Round' : 'Schedule Interview Round'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {candidate.fullName} • {candidate.targetRole}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Round Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Round Title *
            </label>
            <input
              type="text"
              value={roundTitle}
              onChange={(e) => setRoundTitle(e.target.value)}
              placeholder="e.g. Technical Round 1: React & System Design"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Type & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Interview Type
              </label>
              <select
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {INTERVIEW_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Duration (Minutes)
              </label>
              <div className="flex items-center gap-1.5">
                {[30, 45, 60, 90].map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDurationMinutes(dur)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      durationMinutes === dur
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800'
                    }`}
                  >
                    {dur}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Date & Time */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Date & Scheduled Time *
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Interviewer */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Interviewer Panel Lead
            </label>
            <select
              value={interviewerEmployeeId}
              onChange={(e) => setInterviewerEmployeeId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CANONICAL_INTERVIEWERS.map((intv) => (
                <option key={intv.id} value={intv.id}>
                  {intv.name} ({intv.role})
                </option>
              ))}
            </select>
          </div>

          {/* Meeting Link or Location */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Meeting Link or Location
            </label>
            <div className="relative">
              <Video className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="e.g. Google Meet or Conference Room 3"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Status & Outcome */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Interview Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InterviewStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {INTERVIEW_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Evaluation Outcome
              </label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as InterviewOutcome)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {INTERVIEW_OUTCOMES.map((oc) => (
                  <option key={oc} value={oc}>
                    {oc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Rating */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Evaluation Score (1 to 5 Stars)
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(rating === star ? 0 : star)}
                  className="p-1 hover:scale-110 transition-transform"
                >
                  <Star
                    className={`w-5 h-5 ${
                      rating >= star
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs text-slate-500 ml-2">
                {rating > 0 ? `${rating} / 5 Stars` : 'Not Rated'}
              </span>
            </div>
          </div>

          {/* Feedback Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Feedback Notes & Recommendation
            </label>
            <textarea
              value={feedbackNotes}
              onChange={(e) => setFeedbackNotes(e.target.value)}
              placeholder="Candidate strengths, code quality assessment, system design observations, or areas of concern..."
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              {isEditing ? 'Update Interview' : 'Confirm Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
