/**
 * Dream Byte Solutions — Resume Database & Candidate Sourcing Selectors
 * Phase 2 — Step 2.14 Resume Database & Candidate Sourcing Frontend UI
 */

import {
  CandidateRecord,
  CandidateKpiSummary,
  CandidateFilterState,
  CandidateDuplicateMatch,
  RecruitmentStage,
  CandidateSource,
  InterviewStatus,
  InterviewOutcome,
} from '@/types/candidates';

export function normalizeEmail(email?: string): string {
  if (!email) return '';
  return email.trim().toLowerCase();
}

export function normalizePhone(phone?: string): string {
  if (!phone) return '';
  // Strip non-digits except a leading plus if needed, or simply extract digits
  return phone.replace(/[^\d]/g, '');
}

export function normalizeName(name?: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s]/g, '')
    .trim();
}

/**
 * Detect potential duplicate candidates based on normalized email, phone, or name similarity.
 * Returns matching candidates with specific reasons and match scores.
 */
export function detectDuplicateCandidates(
  target: { id?: string; email?: string; phone?: string; fullName?: string },
  candidateList: CandidateRecord[],
  excludeId?: string
): CandidateDuplicateMatch[] {
  const targetEmail = normalizeEmail(target.email);
  const targetPhone = normalizePhone(target.phone);
  const targetName = normalizeName(target.fullName);

  const currentExclude = excludeId || target.id;
  const matches: CandidateDuplicateMatch[] = [];

  for (const candidate of candidateList) {
    if (currentExclude && candidate.id === currentExclude) {
      continue;
    }

    const reasons: ('email' | 'phone' | 'name')[] = [];
    let score = 0;

    const candEmail = normalizeEmail(candidate.email);
    if (targetEmail && candEmail && targetEmail === candEmail) {
      reasons.push('email');
      score += 60;
    }

    const candPhone = normalizePhone(candidate.phone);
    if (targetPhone && candPhone) {
      // If both numbers specify full country codes and lengths differ in prefix, verify country code compatibility
      const p1 = targetPhone.slice(-10);
      const p2 = candPhone.slice(-10);
      const prefix1 = targetPhone.length > 10 ? targetPhone.slice(0, -10) : '';
      const prefix2 = candPhone.length > 10 ? candPhone.slice(0, -10) : '';
      const countryCodesCompatible = !prefix1 || !prefix2 || prefix1 === prefix2;

      if (p1 === p2 && p1.length >= 7 && countryCodesCompatible) {
        reasons.push('phone');
        score += 40;
      }
    }

    const candName = normalizeName(candidate.fullName);
    if (targetName && candName) {
      if (targetName === candName) {
        reasons.push('name');
        score += 30;
      } else if (
        targetName.length > 4 &&
        candName.length > 4 &&
        (targetName.includes(candName) || candName.includes(targetName))
      ) {
        reasons.push('name');
        score += 15;
      }
    }

    if (reasons.length > 0) {
      matches.push({
        candidate,
        reasons,
        matchScore: Math.min(score, 100),
      });
    }
  }

  return matches.sort((a, b) => b.matchScore - a.matchScore);
}

/**
 * Calculate KPI summary metrics across candidates
 */
export function deriveCandidateKpis(candidates: CandidateRecord[]): CandidateKpiSummary {
  let newCandidates = 0;
  let screeningCandidates = 0;
  let shortlistedCandidates = 0;
  let interviewCandidates = 0;
  let offeredCandidates = 0;
  let hiredCandidates = 0;
  let archivedCandidates = 0;

  for (const c of candidates) {
    switch (c.stage) {
      case 'New':
        newCandidates++;
        break;
      case 'Screening':
        screeningCandidates++;
        break;
      case 'Shortlisted':
        shortlistedCandidates++;
        break;
      case 'Interview':
        interviewCandidates++;
        break;
      case 'Offered':
        offeredCandidates++;
        break;
      case 'Hired':
        hiredCandidates++;
        break;
      case 'Archived':
        archivedCandidates++;
        break;
      default:
        break;
    }
  }

  // Count candidates that have at least one duplicate match in the candidate list
  let potentialDuplicatesCount = 0;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const dups = detectDuplicateCandidates(c, candidates, c.id);
    if (dups.length > 0) {
      potentialDuplicatesCount++;
    }
  }

  return {
    totalCandidates: candidates.length,
    newCandidates,
    screeningCandidates,
    shortlistedCandidates,
    interviewCandidates,
    offeredCandidates,
    hiredCandidates,
    archivedCandidates,
    potentialDuplicatesCount,
  };
}

/**
 * Multi-skill and attribute filtering with customizable sorting
 */
export function filterAndSortCandidates(
  candidates: CandidateRecord[],
  filters: CandidateFilterState
): CandidateRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const selectedSkills = filters.skills.map((s) => s.toLowerCase());

  return candidates
    .filter((c) => {
      // Free-text query
      if (query) {
        const skillsString = [...c.primarySkills, ...c.secondarySkills].join(' ').toLowerCase();
        const matchesQuery =
          c.fullName.toLowerCase().includes(query) ||
          c.candidateCode.toLowerCase().includes(query) ||
          c.email.toLowerCase().includes(query) ||
          c.phone.toLowerCase().includes(query) ||
          c.currentDesignation.toLowerCase().includes(query) ||
          c.targetRole.toLowerCase().includes(query) ||
          c.currentCompany.toLowerCase().includes(query) ||
          c.currentLocation.toLowerCase().includes(query) ||
          skillsString.includes(query);

        if (!matchesQuery) return false;
      }

      // Stage filter
      if (filters.stage !== 'All' && c.stage !== filters.stage) {
        return false;
      }

      // Source filter
      if (filters.source !== 'All' && c.source !== filters.source) {
        return false;
      }

      // Location filter
      if (filters.location !== 'All' && c.currentLocation !== filters.location) {
        return false;
      }

      // Recruiter filter
      if (
        filters.recruiterId !== 'All' &&
        c.assignedRecruiterEmployeeId !== filters.recruiterId
      ) {
        return false;
      }

      // Min experience
      if (
        filters.minExperience !== '' &&
        typeof filters.minExperience === 'number' &&
        c.totalExperienceYears < filters.minExperience
      ) {
        return false;
      }

      // Max experience
      if (
        filters.maxExperience !== '' &&
        typeof filters.maxExperience === 'number' &&
        c.totalExperienceYears > filters.maxExperience
      ) {
        return false;
      }

      // Multi-skills matching
      if (selectedSkills.length > 0) {
        const candidateSkills = [
          ...c.primarySkills.map((s) => s.toLowerCase()),
          ...c.secondarySkills.map((s) => s.toLowerCase()),
        ];

        if (filters.skillsMatchMode === 'ALL') {
          // Must have every selected skill
          const hasAll = selectedSkills.every((sk) =>
            candidateSkills.some((csk) => csk.includes(sk) || sk.includes(csk))
          );
          if (!hasAll) return false;
        } else {
          // Has at least one selected skill
          const hasAny = selectedSkills.some((sk) =>
            candidateSkills.some((csk) => csk.includes(sk) || sk.includes(csk))
          );
          if (!hasAny) return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (filters.sortBy) {
        case 'name':
          comparison = a.fullName.localeCompare(b.fullName);
          break;
        case 'experience':
          comparison = a.totalExperienceYears - b.totalExperienceYears;
          break;
        case 'createdAt':
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case 'updatedAt':
        default:
          comparison = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
          break;
      }
      return filters.sortDirection === 'asc' ? comparison : -comparison;
    });
}

/**
 * Stage styling helper
 */
export function getRecruitmentStageBadge(stage: RecruitmentStage): {
  label: string;
  bg: string;
  text: string;
  border: string;
  dot: string;
} {
  switch (stage) {
    case 'New':
      return {
        label: 'New',
        bg: 'bg-blue-50 dark:bg-blue-950/40',
        text: 'text-blue-700 dark:text-blue-400',
        border: 'border-blue-200 dark:border-blue-800',
        dot: 'bg-blue-500',
      };
    case 'Screening':
      return {
        label: 'Screening',
        bg: 'bg-amber-50 dark:bg-amber-950/40',
        text: 'text-amber-700 dark:text-amber-400',
        border: 'border-amber-200 dark:border-amber-800',
        dot: 'bg-amber-500',
      };
    case 'Shortlisted':
      return {
        label: 'Shortlisted',
        bg: 'bg-purple-50 dark:bg-purple-950/40',
        text: 'text-purple-700 dark:text-purple-400',
        border: 'border-purple-200 dark:border-purple-800',
        dot: 'bg-purple-500',
      };
    case 'Interview':
      return {
        label: 'Interviewing',
        bg: 'bg-indigo-50 dark:bg-indigo-950/40',
        text: 'text-indigo-700 dark:text-indigo-400',
        border: 'border-indigo-200 dark:border-indigo-800',
        dot: 'bg-indigo-500',
      };
    case 'Offered':
      return {
        label: 'Offered',
        bg: 'bg-teal-50 dark:bg-teal-950/40',
        text: 'text-teal-700 dark:text-teal-400',
        border: 'border-teal-200 dark:border-teal-800',
        dot: 'bg-teal-500',
      };
    case 'Hired':
      return {
        label: 'Hired',
        bg: 'bg-emerald-50 dark:bg-emerald-950/40',
        text: 'text-emerald-700 dark:text-emerald-400',
        border: 'border-emerald-200 dark:border-emerald-800',
        dot: 'bg-emerald-500',
      };
    case 'Rejected':
      return {
        label: 'Rejected',
        bg: 'bg-rose-50 dark:bg-rose-950/40',
        text: 'text-rose-700 dark:text-rose-400',
        border: 'border-rose-200 dark:border-rose-800',
        dot: 'bg-rose-500',
      };
    case 'Archived':
      return {
        label: 'Archived',
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-600 dark:text-slate-400',
        border: 'border-slate-200 dark:border-slate-700',
        dot: 'bg-slate-400',
      };
    default:
      return {
        label: stage,
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
        dot: 'bg-slate-400',
      };
  }
}

/**
 * Sourcing channel badge styling
 */
export function getSourceBadge(source: CandidateSource): {
  label: string;
  bg: string;
  text: string;
} {
  switch (source) {
    case 'LinkedIn':
      return { label: 'LinkedIn', bg: 'bg-sky-50 dark:bg-sky-950/50', text: 'text-sky-700 dark:text-sky-300' };
    case 'Naukri':
      return { label: 'Naukri', bg: 'bg-blue-50 dark:bg-blue-950/50', text: 'text-blue-700 dark:text-blue-300' };
    case 'Indeed':
      return { label: 'Indeed', bg: 'bg-indigo-50 dark:bg-indigo-950/50', text: 'text-indigo-700 dark:text-indigo-300' };
    case 'Employee Referral':
      return { label: 'Referral', bg: 'bg-emerald-50 dark:bg-emerald-950/50', text: 'text-emerald-700 dark:text-emerald-300' };
    case 'Company Website':
      return { label: 'Careers Page', bg: 'bg-purple-50 dark:bg-purple-950/50', text: 'text-purple-700 dark:text-purple-300' };
    case 'Recruitment Agency':
      return { label: 'Agency', bg: 'bg-amber-50 dark:bg-amber-950/50', text: 'text-amber-700 dark:text-amber-300' };
    case 'Direct Application':
      return { label: 'Direct', bg: 'bg-cyan-50 dark:bg-cyan-950/50', text: 'text-cyan-700 dark:text-cyan-300' };
    case 'Job Fair':
      return { label: 'Job Fair', bg: 'bg-orange-50 dark:bg-orange-950/50', text: 'text-orange-700 dark:text-orange-300' };
    default:
      return { label: source, bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' };
  }
}

export function getInterviewStatusBadge(status: InterviewStatus): {
  label: string;
  bg: string;
  text: string;
} {
  switch (status) {
    case 'Scheduled':
      return { label: 'Scheduled', bg: 'bg-blue-50 dark:bg-blue-950/50', text: 'text-blue-700 dark:text-blue-300' };
    case 'Completed':
      return { label: 'Completed', bg: 'bg-emerald-50 dark:bg-emerald-950/50', text: 'text-emerald-700 dark:text-emerald-300' };
    case 'Rescheduled':
      return { label: 'Rescheduled', bg: 'bg-amber-50 dark:bg-amber-950/50', text: 'text-amber-700 dark:text-amber-300' };
    case 'Cancelled':
      return { label: 'Cancelled', bg: 'bg-rose-50 dark:bg-rose-950/50', text: 'text-rose-700 dark:text-rose-300' };
    default:
      return { label: status, bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' };
  }
}

export function getInterviewOutcomeBadge(outcome: InterviewOutcome): {
  label: string;
  bg: string;
  text: string;
} {
  switch (outcome) {
    case 'Strong Hire':
      return { label: 'Strong Hire', bg: 'bg-emerald-100 dark:bg-emerald-900/60', text: 'text-emerald-800 dark:text-emerald-200' };
    case 'Recommended':
    case 'Passed':
      return { label: outcome, bg: 'bg-teal-50 dark:bg-teal-950/50', text: 'text-teal-700 dark:text-teal-300' };
    case 'Not Recommended':
      return { label: 'Not Recommended', bg: 'bg-rose-50 dark:bg-rose-950/50', text: 'text-rose-700 dark:text-rose-300' };
    case 'On Hold':
      return { label: 'On Hold', bg: 'bg-amber-50 dark:bg-amber-950/50', text: 'text-amber-700 dark:text-amber-300' };
    case 'Pending':
    default:
      return { label: 'Pending', bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-600 dark:text-slate-400' };
  }
}

/**
 * Format salary in INR lakhs or standard notation without any dollar signs
 */
export function formatCandidateSalaryINR(amount: number): string {
  if (!amount || amount <= 0) return 'Undisclosed';
  if (amount >= 100000) {
    const inLakhs = (amount / 100000).toFixed(1);
    return `₹${inLakhs} LPA`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Extract unique skills across all candidates
 */
export function getAllAvailableSkills(candidates: CandidateRecord[]): string[] {
  const set = new Set<string>();
  for (const c of candidates) {
    for (const sk of c.primarySkills) set.add(sk.trim());
    for (const sk of c.secondarySkills) set.add(sk.trim());
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

/**
 * Extract unique locations across all candidates
 */
export function getAllAvailableLocations(candidates: CandidateRecord[]): string[] {
  const set = new Set<string>();
  for (const c of candidates) {
    if (c.currentLocation) set.add(c.currentLocation.trim());
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
