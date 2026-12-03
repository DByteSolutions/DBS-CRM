'use client';

import React, { useState } from 'react';
import {
  X,
  Upload,
  UserPlus,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Layers,
} from 'lucide-react';
import {
  CANDIDATE_SOURCES,
  CANDIDATE_STAGES,
  CandidateSource,
  CandidateStage,
  CandidatesOverviewResponse,
  ResumeImportBatchItem,
  TalentPoolItem,
  bulkImportResumesApi,
  createCandidateRecord,
  createTalentPoolApi,
  uploadCandidateResumeApi,
} from '@/lib/candidatesApi';

const SOURCES: CandidateSource[] = [
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Company Website',
  'Employee Referral',
  'Recruitment Agency',
  'Direct Application',
  'Email',
  'Job Fair',
  'Other',
];

const STAGES: CandidateStage[] = ['New', 'Screening', 'Shortlisted', 'Interview', 'Offered', 'Hired'];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export function AddCandidateModal({
  open,
  pools,
  onClose,
  onSaved,
}: {
  open: boolean;
  pools: TalentPoolItem[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('Bengaluru, KA');
  const [targetRole, setTargetRole] = useState('');
  const [experienceYears, setExperienceYears] = useState('2.0');
  const [skillsText, setSkillsText] = useState('');
  const [source, setSource] = useState<CandidateSource>('LinkedIn');
  const [stage, setStage] = useState<CandidateStage>('New');
  const [availability, setAvailability] = useState<'Available' | 'Notice Period' | 'Not Available'>(
    'Available'
  );
  const [noticePeriod, setNoticePeriod] = useState('30 Days');
  const [currentCompany, setCurrentCompany] = useState('');
  const [expectedCtcInr, setExpectedCtcInr] = useState('');
  const [talentPoolId, setTalentPoolId] = useState('');
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [recruiterNotes, setRecruiterNotes] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setLocation('Bengaluru, KA');
    setTargetRole('');
    setExperienceYears('2.0');
    setSkillsText('');
    setSource('LinkedIn');
    setStage('New');
    setAvailability('Available');
    setNoticePeriod('30 Days');
    setCurrentCompany('');
    setExpectedCtcInr('');
    setTalentPoolId('');
    setConsentRecorded(false);
    setRecruiterNotes('');
    setResumeFile(null);
    setAllowDuplicate(false);
    setError(null);
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const expectedCtcPaise =
        expectedCtcInr.trim() && Number(expectedCtcInr) > 0
          ? Math.round(Number(expectedCtcInr) * 100)
          : undefined;

      const res = await createCandidateRecord({
        fullName,
        email,
        phone,
        location,
        targetRole,
        experienceYears: Number(experienceYears) || 0,
        skills,
        source,
        stage,
        availability,
        noticePeriod,
        currentCompany: currentCompany || undefined,
        expectedCtcPaise,
        talentPoolId: talentPoolId || undefined,
        consentRecorded,
        consentBasis: consentRecorded ? 'Candidate Application Consent' : undefined,
        recruiterNotes: recruiterNotes || undefined,
        allowDuplicateOverride: allowDuplicate,
      });

      const createdId = (res.candidate as any)._id || res.candidate.id;
      if (resumeFile && createdId) {
        const b64 = await fileToBase64(resumeFile);
        await uploadCandidateResumeApi(createdId, {
          fileName: resumeFile.name,
          mimeType: resumeFile.type || 'application/pdf',
          contentBase64: b64,
        });
      }

      onSaved(`Added candidate ${fullName} to Resume Database.`);
      resetForm();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create candidate.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Add Candidate Profile</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {error.toLowerCase().includes('duplicate') && (
                <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                  />
                  <span>Confirm creating separate candidate record despite match</span>
                </label>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Mobile Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru, KA"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#202844] mb-1">Target Role *</label>
              <input
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Senior Frontend Developer"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Experience (yrs)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="60"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">
              Skills (comma-separated)
            </label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, TypeScript, Next.js, Node.js"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as CandidateSource)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Pipeline Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as CandidateStage)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Availability</label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="Available">Available</option>
                <option value="Notice Period">Notice Period</option>
                <option value="Not Available">Not Available</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Current Company</label>
              <input
                value={currentCompany}
                onChange={(e) => setCurrentCompany(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Expected CTC (INR)</label>
              <input
                type="number"
                value={expectedCtcInr}
                onChange={(e) => setExpectedCtcInr(e.target.value)}
                placeholder="e.g. 1800000"
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#202844] mb-1">Talent Pool</label>
              <select
                value={talentPoolId}
                onChange={(e) => setTalentPoolId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
              >
                <option value="">None</option>
                {pools.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#202844] mb-1">
              Upload Resume (PDF, DOC, DOCX — max 15 MB)
            </label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-[#F8F9FF]"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-[#64718A]">
            <input
              type="checkbox"
              checked={consentRecorded}
              onChange={(e) => setConsentRecorded(e.target.checked)}
            />
            <span>Candidate consent / application privacy notice recorded</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E6E9F5]">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Candidate'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BulkImportResumesModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (batch: ResumeImportBatchItem) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [resultBatch, setResultBatch] = useState<ResumeImportBatchItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleImport = async () => {
    if (files.length === 0) {
      setError('Select one or more PDF, DOC, or DOCX files.');
      return;
    }
    try {
      setUploading(true);
      setError(null);
      const payload = await Promise.all(
        files.map(async (f) => ({
          fileName: f.name,
          mimeType: f.type || 'application/pdf',
          contentBase64: await fileToBase64(f),
          source: 'Direct Application' as CandidateSource,
        }))
      );
      const res = await bulkImportResumesApi(payload);
      setResultBatch(res.batch);
      onImported(res.batch);
    } catch (err: any) {
      setError(err?.message || 'Import failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Bulk Import Resumes</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setResultBatch(null);
              setFiles([]);
              onClose();
            }}
            className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#FFEAF0] text-[#DC526A] font-semibold">{error}</div>
          )}

          <div className="p-4 rounded-xl border-2 border-dashed border-[#D9DEF0] bg-[#F8F9FF] text-center space-y-2">
            <Upload className="w-6 h-6 text-[#4655F5] mx-auto" />
            <p className="font-semibold text-[#202844]">
              Select PDF, DOC, or DOCX resumes (max 15 MB each)
            </p>
            <p className="text-[11px] text-[#64718A]">
              Files are validated by signature &amp; SHA-256 hash. Automated AI parsing is not
              enabled; unmatched files are flagged for manual review.
            </p>
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="mx-auto block text-xs"
            />
          </div>

          {files.length > 0 && !resultBatch && (
            <div className="text-[11px] text-[#64718A]">
              Selected {files.length} file(s): {files.map((f) => f.name).join(', ')}
            </div>
          )}

          {resultBatch && (
            <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] space-y-2">
              <div className="font-bold text-[#202844]">
                Batch {resultBatch.batchCode} — {resultBatch.status}
              </div>
              <div className="text-[11px] text-[#64718A]">
                Imported: {resultBatch.importedCount} • Duplicates: {resultBatch.duplicateCount} •
                Requires Review: {resultBatch.reviewCount} • Failed: {resultBatch.failedCount}
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {resultBatch.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-[11px]">
                    <span className="truncate font-medium">{it.fileName}</span>
                    <span className="font-semibold text-[#4655F5] shrink-0 ml-2">
                      {it.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E9F5]">
            <button
              type="button"
              onClick={() => {
                setResultBatch(null);
                setFiles([]);
                onClose();
              }}
              className="px-4 py-2 rounded-xl border border-[#E6E9F5] bg-white font-semibold text-[#64718A]"
            >
              Close
            </button>
            {!resultBatch && (
              <button
                type="button"
                disabled={uploading || files.length === 0}
                onClick={handleImport}
                className="px-4 py-2 rounded-xl bg-[#2F6BFF] hover:bg-[#2358E6] text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {uploading ? 'Importing...' : 'Start Secure Import'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreateTalentPoolModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [roleFocus, setRoleFocus] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'Private' | 'Team' | 'Organization'>('Team');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await createTalentPoolApi({
        name,
        roleFocus: roleFocus || undefined,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: description || undefined,
        visibility,
      });
      setName('');
      setRoleFocus('');
      setSkillsText('');
      setDescription('');
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to create talent pool.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Create Talent Pool</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-[#FFEAF0] border border-[#FCD5DF] text-[#DC526A] font-semibold">
              {error}
            </div>
          )}
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Pool Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Frontend Developers"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Role Focus</label>
            <input
              value={roleFocus}
              onChange={(e) => setRoleFocus(e.target.value)}
              placeholder="React / Next.js Engineers"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Target Skills</label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, TypeScript, Tailwind"
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#202844] mb-1">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white"
            >
              <option value="Team">Team</option>
              <option value="Organization">Organization</option>
              <option value="Private">Private</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E9F5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E6E9F5] font-semibold text-[#64718A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#2F6BFF] text-white font-semibold cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create Pool'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SourcingInsightsModal({
  open,
  overview,
  onClose,
}: {
  open: boolean;
  overview: CandidatesOverviewResponse | null;
  onClose: () => void;
}) {
  if (!open) return null;

  const kpis = overview?.kpis || {
    totalCandidates: 0,
    newThisMonth: 0,
    shortlisted: 0,
    inReview: 0,
    available: 0,
  };
  const sourceBreakdown = overview?.sourceBreakdown || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E6E9F5] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E9F5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#4655F5]" />
            <h2 className="text-base font-bold text-[#202844]">Sourcing Insights</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-[#64718A] hover:bg-[#F7F8FF] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {!overview ? (
            <div className="py-6 text-center text-[#64718A]">Loading sourcing analytics...</div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5]">
                  <div className="text-[#64718A]">Total Candidates</div>
                  <div className="text-lg font-bold text-[#202844]">{kpis.totalCandidates}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#C9F0E3]">
                  <div className="text-[#0CA58A]">Shortlisted</div>
                  <div className="text-lg font-bold text-[#202844]">{kpis.shortlisted}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#EAF0FF] border border-[#D5E0FF]">
                  <div className="text-[#4655F5]">Available</div>
                  <div className="text-lg font-bold text-[#202844]">{kpis.available}</div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-[#202844] mb-2">Candidates by Source</h3>
                <div className="space-y-1.5">
                  {sourceBreakdown.length === 0 ? (
                    <p className="text-[#64718A]">No candidate sources recorded yet.</p>
                  ) : (
                    sourceBreakdown.map((s) => (
                      <div key={s.source} className="flex items-center justify-between">
                        <span className="text-[#202844]">{s.source}</span>
                        <span className="font-bold text-[#4655F5]">{s.count}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
