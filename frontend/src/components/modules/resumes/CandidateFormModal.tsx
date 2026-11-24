'use client';

/**
 * Dream Byte Solutions — Add / Edit Candidate Form Modal
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import React, { useState } from 'react';
import {
  UserPlus,
  X,
  Check,
  AlertCircle,
  FileText,
  UploadCloud,
  Info,
} from 'lucide-react';
import {
  CandidateRecord,
  CandidateSource,
  NoticePeriodRange,
  CANDIDATE_SOURCES,
  NOTICE_PERIODS,
  CandidateDuplicateMatch,
} from '@/types/candidates';
import { useCandidate } from '@/context/CandidateContext';
import { CandidateDuplicateWarning } from './CandidateDuplicateWarning';

interface CandidateFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCandidateCreated?: (candidateId: string) => void;
}

export function CandidateFormModal({
  isOpen,
  onClose,
  onCandidateCreated,
}: CandidateFormModalProps) {
  const { createCandidate } = useCandidate();

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [currentDesignation, setCurrentDesignation] = useState<string>('');
  const [targetRole, setTargetRole] = useState<string>('');
  const [department, setDepartment] = useState<string>('Engineering');
  const [currentCompany, setCurrentCompany] = useState<string>('');
  const [currentLocation, setCurrentLocation] = useState<string>('Bengaluru');
  const [preferredLocationsText, setPreferredLocationsText] = useState<string>('Bengaluru, Remote');
  const [totalExperienceYears, setTotalExperienceYears] = useState<number | ''>(4.5);
  const [relevantExperienceYears, setRelevantExperienceYears] = useState<number | ''>(4.0);
  const [primarySkillsText, setPrimarySkillsText] = useState<string>('React, TypeScript, Next.js');
  const [secondarySkillsText, setSecondarySkillsText] = useState<string>('Node.js, Tailwind CSS');
  const [currentSalaryINR, setCurrentSalaryINR] = useState<number | ''>(1400000);
  const [expectedSalaryINR, setExpectedSalaryINR] = useState<number | ''>(1900000);
  const [noticePeriod, setNoticePeriod] = useState<NoticePeriodRange>('30 Days');
  const [source, setSource] = useState<CandidateSource>('LinkedIn');
  const [referrerName, setReferrerName] = useState<string>('');

  // Local Resume file attachment
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeSnippet, setResumeSnippet] = useState<string>('');

  // Duplicate warning state
  const [duplicateMatches, setDuplicateMatches] = useState<CandidateDuplicateMatch[]>([]);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const handleResumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError('Resume file exceeds maximum allowed size of 10 MB.');
      return;
    }
    setResumeFile(file);
    if (!resumeSnippet) {
      setResumeSnippet(
        `${fullName.trim() || 'Candidate'} — Resume submitted via ${source}. Extracted for local evaluation.`
      );
    }
  };

  const handleFormSubmit = (e: React.FormEvent, forceCreate: boolean = false) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !email.trim() || !phone.trim() || !targetRole.trim()) {
      setError('Please fill in all mandatory fields: Full Name, Email, Phone, and Target Role.');
      return;
    }

    const primarySkills = primarySkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (primarySkills.length === 0) {
      setError('Please provide at least one primary skill (e.g. React, Python, Figma).');
      return;
    }

    const secondarySkills = secondarySkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const preferredLocations = preferredLocationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    let initialResumePayload:
      | {
          fileName: string;
          fileSizeFormatted: string;
          fileSizeBytes: number;
          fileType: string;
          previewTextSnippet?: string;
          localPreviewUrl?: string;
        }
      | undefined;

    if (resumeFile) {
      const sizeInKb = (resumeFile.size / 1024).toFixed(0);
      const sizeFormatted =
        resumeFile.size >= 1024 * 1024
          ? `${(resumeFile.size / (1024 * 1024)).toFixed(1)} MB`
          : `${sizeInKb} KB`;

      let localUrl: string | undefined;
      try {
        localUrl = URL.createObjectURL(resumeFile);
      } catch {
        // fallback
      }

      initialResumePayload = {
        fileName: resumeFile.name,
        fileSizeFormatted: sizeFormatted,
        fileSizeBytes: resumeFile.size,
        fileType: resumeFile.type || 'application/pdf',
        previewTextSnippet:
          resumeSnippet.trim() ||
          `${fullName.trim()} — Qualified applicant for ${targetRole.trim()}.`,
        localPreviewUrl: localUrl,
      };
    }

    const result = createCandidate(
      {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        currentDesignation: currentDesignation.trim() || targetRole.trim(),
        targetRole: targetRole.trim(),
        department: department.trim(),
        totalExperienceYears:
          typeof totalExperienceYears === 'number' ? totalExperienceYears : 0,
        relevantExperienceYears:
          typeof relevantExperienceYears === 'number' ? relevantExperienceYears : 0,
        currentCompany: currentCompany.trim() || 'Independent / Confidential',
        currentLocation: currentLocation.trim(),
        preferredLocations:
          preferredLocations.length > 0 ? preferredLocations : [currentLocation.trim()],
        primarySkills,
        secondarySkills,
        currentSalaryINR:
          typeof currentSalaryINR === 'number' ? currentSalaryINR : 0,
        expectedSalaryINR:
          typeof expectedSalaryINR === 'number' ? expectedSalaryINR : 0,
        noticePeriod,
        source,
        referrerName: source === 'Employee Referral' ? referrerName.trim() : undefined,
      },
      initialResumePayload,
      forceCreate
    );

    if (!result.success) {
      if (result.duplicateMatches && result.duplicateMatches.length > 0) {
        setDuplicateMatches(result.duplicateMatches);
      } else {
        setError(result.error || 'Failed to create candidate profile.');
      }
      return;
    }

    if (onCandidateCreated && result.candidateId) {
      onCandidateCreated(result.candidateId);
    }
    handleClose();
  };

  const handleClose = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setCurrentDesignation('');
    setTargetRole('');
    setCurrentCompany('');
    setResumeFile(null);
    setResumeSnippet('');
    setDuplicateMatches([]);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add Candidate Profile
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catalog new candidate dossier into confidential talent pool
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

        {/* Scrollable Form */}
        <form onSubmit={(e) => handleFormSubmit(e, false)} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Potential Duplicate Warning Component */}
          {duplicateMatches.length > 0 && (
            <CandidateDuplicateWarning
              duplicates={duplicateMatches}
              onProceedAnyway={() => {
                const syntheticEvent = { preventDefault: () => {} } as React.FormEvent;
                handleFormSubmit(syntheticEvent, true);
              }}
              onCancel={() => setDuplicateMatches([])}
            />
          )}

          {/* Section: Basic Identity */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              1. Candidate Contact & Identity
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Singhania"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav.singhania@example.com"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Section: Professional Background */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              2. Professional Role & Experience
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Role *
                </label>
                <input
                  type="text"
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Lead Frontend Architect"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department *
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="Engineering">Engineering</option>
                  <option value="Design">Design</option>
                  <option value="Sales">Sales & Marketing</option>
                  <option value="Human Resources">Human Resources</option>
                  <option value="Operations">Operations</option>
                  <option value="Data & Analytics">Data & Analytics</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Company
                </label>
                <input
                  type="text"
                  value={currentCompany}
                  onChange={(e) => setCurrentCompany(e.target.value)}
                  placeholder="e.g. Infosurge Tech"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Designation
                </label>
                <input
                  type="text"
                  value={currentDesignation}
                  onChange={(e) => setCurrentDesignation(e.target.value)}
                  placeholder="e.g. Senior Developer"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Total Exp (Yrs) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={totalExperienceYears}
                  onChange={(e) =>
                    setTotalExperienceYears(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Relevant Exp (Yrs)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={relevantExperienceYears}
                  onChange={(e) =>
                    setRelevantExperienceYears(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notice Period
                </label>
                <select
                  value={noticePeriod}
                  onChange={(e) => setNoticePeriod(e.target.value as NoticePeriodRange)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  {NOTICE_PERIODS.map((np) => (
                    <option key={np} value={np}>
                      {np}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section: Skills & Compensation */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              3. Skills & Compensation
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Skills (Comma Separated) *
                </label>
                <input
                  type="text"
                  required
                  value={primarySkillsText}
                  onChange={(e) => setPrimarySkillsText(e.target.value)}
                  placeholder="React, Next.js, TypeScript"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Secondary Skills (Comma Separated)
                </label>
                <input
                  type="text"
                  value={secondarySkillsText}
                  onChange={(e) => setSecondarySkillsText(e.target.value)}
                  placeholder="GraphQL, Jest, Docker"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current CTC (INR ₹)
                </label>
                <input
                  type="number"
                  value={currentSalaryINR}
                  onChange={(e) =>
                    setCurrentSalaryINR(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  placeholder="1400000"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expected CTC (INR ₹)
                </label>
                <input
                  type="number"
                  value={expectedSalaryINR}
                  onChange={(e) =>
                    setExpectedSalaryINR(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  placeholder="1900000"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Current Location
                </label>
                <input
                  type="text"
                  value={currentLocation}
                  onChange={(e) => setCurrentLocation(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sourcing Channel
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as CandidateSource)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  {CANDIDATE_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {source === 'Employee Referral' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Referring Employee Name
                </label>
                <input
                  type="text"
                  value={referrerName}
                  onChange={(e) => setReferrerName(e.target.value)}
                  placeholder="e.g. Arjun Sen"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )}
          </div>

          {/* Section: Resume Attachment (Demonstration Mode) */}
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                4. Resume Document Attachment (Optional)
              </h4>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded">
                Local Preview Demo
              </span>
            </div>

            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/40">
              <input
                type="file"
                id="modal-resume-input"
                className="hidden"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleResumeFileChange}
              />
              <label
                htmlFor="modal-resume-input"
                className="cursor-pointer flex items-center gap-3 text-xs"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="flex-1 truncate">
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                    {resumeFile ? resumeFile.name : 'Click to attach candidate resume (PDF / DOCX)'}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {resumeFile
                      ? `${(resumeFile.size / 1024).toFixed(0)} KB • Ready for preview`
                      : 'Max size 10MB • Local in-browser storage'}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Modal Actions */}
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Create Candidate Record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
