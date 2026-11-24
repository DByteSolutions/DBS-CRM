/**
 * Dream Byte Solutions — Prospect & Lead Duplicate Detection Engine
 * Normalizes email, phone, and website domains to perform independent deduplication checks.
 */

import { DuplicateMatchInfo, Prospect } from '@/types/prospects';
import { Lead } from '@/types/leads';

/**
 * Normalizes email addresses (lowercased, trimmed).
 */
export const normalizeEmail = (email?: string): string => {
  if (!email) return '';
  return email.trim().toLowerCase();
};

/**
 * Normalizes phone numbers by stripping formatting spaces, dashes, and standardizing country code.
 * Example: "+91 98201 12345" -> "919820112345", "098201 12345" -> "919820112345"
 */
export const normalizePhone = (phone?: string): string => {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
};

/**
 * Normalizes company website / domain URLs.
 * Example: "https://www.acmesuite.in/about" -> "acmesuite.in"
 */
export const normalizeDomain = (url?: string): string => {
  if (!url) return '';
  let cleaned = url.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//, '');
  cleaned = cleaned.replace(/^www\./, '');
  cleaned = cleaned.split('/')[0];
  cleaned = cleaned.split('?')[0];
  return cleaned;
};

export interface DuplicateCheckInput {
  email?: string;
  phone?: string;
  website?: string;
  companyName?: string;
}

/**
 * Runs independent checks for matching email, phone, or company domain across:
 * 1. Existing Prospects
 * 2. Existing Leads in the CRM sales pipeline
 */
export const detectDuplicates = (
  input: DuplicateCheckInput,
  prospects: Prospect[],
  leads: Lead[],
  currentProspectId?: string
): DuplicateMatchInfo[] => {
  const matches: DuplicateMatchInfo[] = [];

  const targetEmail = normalizeEmail(input.email);
  const targetPhone = normalizePhone(input.phone);
  const targetDomain = normalizeDomain(input.website);

  // 1. Check against existing Prospects
  for (const prsp of prospects) {
    if (currentProspectId && prsp.id === currentProspectId) continue;

    // Check Email Match
    if (targetEmail && prsp.contactPerson.email) {
      const prspEmail = normalizeEmail(prsp.contactPerson.email);
      if (prspEmail && prspEmail === targetEmail) {
        matches.push({
          matchedWithId: prsp.id,
          matchedWithCode: prsp.prospectCode,
          matchedEntity: 'Prospect',
          matchedName: prsp.companyName,
          matchedField: 'email',
          matchedValue: prsp.contactPerson.email,
          reason: `Exact email match found in Prospect '${prsp.companyName}' (${prsp.prospectCode})`,
          severity: 'high',
        });
      }
    }

    // Check Phone Match
    if (targetPhone && prsp.contactPerson.phone) {
      const prspPhone = normalizePhone(prsp.contactPerson.phone);
      if (prspPhone && prspPhone === targetPhone) {
        matches.push({
          matchedWithId: prsp.id,
          matchedWithCode: prsp.prospectCode,
          matchedEntity: 'Prospect',
          matchedName: prsp.companyName,
          matchedField: 'phone',
          matchedValue: prsp.contactPerson.phone,
          reason: `Direct phone number match found in Prospect '${prsp.companyName}' (${prsp.prospectCode})`,
          severity: 'high',
        });
      }
    }

    // Check Website Domain Match
    if (targetDomain && prsp.website) {
      const prspDomain = normalizeDomain(prsp.website);
      if (prspDomain && prspDomain === targetDomain) {
        matches.push({
          matchedWithId: prsp.id,
          matchedWithCode: prsp.prospectCode,
          matchedEntity: 'Prospect',
          matchedName: prsp.companyName,
          matchedField: 'website',
          matchedValue: prsp.website,
          reason: `Company domain '${targetDomain}' matches existing Prospect '${prsp.companyName}'. Please verify if this is an affiliate, subsidiary, or new contact person.`,
          severity: 'warning',
        });
      }
    }
  }

  // 2. Check against existing Leads
  for (const lead of leads) {
    // Check Lead Email Match
    if (targetEmail && lead.contactPerson.email) {
      const leadEmail = normalizeEmail(lead.contactPerson.email);
      if (leadEmail && leadEmail === targetEmail) {
        matches.push({
          matchedWithId: lead.id,
          matchedWithCode: lead.leadCode,
          matchedEntity: 'Lead',
          matchedName: lead.companyName,
          matchedField: 'email',
          matchedValue: lead.contactPerson.email,
          reason: `Direct email match already exists in active Sales Lead '${lead.companyName}' (${lead.leadCode}). Converting may create duplicate pipeline records.`,
          severity: 'high',
        });
      }
    }

    // Check Lead Phone Match
    if (targetPhone && lead.contactPerson.phone) {
      const leadPhone = normalizePhone(lead.contactPerson.phone);
      if (leadPhone && leadPhone === targetPhone) {
        matches.push({
          matchedWithId: lead.id,
          matchedWithCode: lead.leadCode,
          matchedEntity: 'Lead',
          matchedName: lead.companyName,
          matchedField: 'phone',
          matchedValue: lead.contactPerson.phone,
          reason: `Contact phone number already belongs to active Sales Lead '${lead.companyName}' (${lead.leadCode}) assigned to ${lead.assignedTo.name}.`,
          severity: 'high',
        });
      }
    }
  }

  return matches;
};
