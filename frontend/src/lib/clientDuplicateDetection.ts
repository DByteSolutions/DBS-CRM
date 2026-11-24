/**
 * Dream Byte Solutions — Client Duplicate Detection Engine
 * Normalizes email, phone, domain, and company names to perform independent duplicate checks
 * across Clients, Leads, and Prospects.
 */

import { Client, DuplicateClientMatch } from '@/types/clients';
import { Lead } from '@/types/leads';
import { Prospect } from '@/types/prospects';
import { normalizeEmail, normalizePhone, normalizeDomain } from '@/lib/duplicateDetection';

export interface ClientDuplicateCheckInput {
  companyName: string;
  email?: string;
  phone?: string;
  website?: string;
}

export const detectClientDuplicates = (
  input: ClientDuplicateCheckInput,
  clients: Client[],
  leads: Lead[] = [],
  prospects: Prospect[] = [],
  currentClientId?: string
): DuplicateClientMatch[] => {
  const matches: DuplicateClientMatch[] = [];

  const targetEmail = normalizeEmail(input.email);
  const targetPhone = normalizePhone(input.phone);
  const targetDomain = normalizeDomain(input.website);
  const targetName = input.companyName.trim().toLowerCase();

  // 1. Check against existing Clients
  for (const client of clients) {
    if (currentClientId && client.id === currentClientId) continue;

    // Direct Email Match across primary and secondary contacts
    if (targetEmail) {
      const allEmails = [
        client.primaryContact.email,
        ...client.contacts.map((c) => c.email),
      ].map(normalizeEmail);

      if (allEmails.includes(targetEmail)) {
        matches.push({
          matchedWithId: client.id,
          matchedWithCode: client.clientCode,
          matchedEntity: 'Client',
          matchedName: client.companyName,
          matchedField: 'email',
          matchedValue: input.email || '',
          reason: `Contact email matches existing corporate client '${client.companyName}' (${client.clientCode}).`,
          severity: 'high',
        });
      }
    }

    // Direct Phone Match
    if (targetPhone) {
      const allPhones = [
        client.primaryContact.phone,
        ...client.contacts.map((c) => c.phone),
      ].map(normalizePhone);

      if (allPhones.includes(targetPhone)) {
        matches.push({
          matchedWithId: client.id,
          matchedWithCode: client.clientCode,
          matchedEntity: 'Client',
          matchedName: client.companyName,
          matchedField: 'phone',
          matchedValue: input.phone || '',
          reason: `Phone number matches registered contact at '${client.companyName}' (${client.clientCode}).`,
          severity: 'high',
        });
      }
    }

    // Domain Match
    if (targetDomain && client.website) {
      const clientDomain = normalizeDomain(client.website);
      if (clientDomain && clientDomain === targetDomain) {
        matches.push({
          matchedWithId: client.id,
          matchedWithCode: client.clientCode,
          matchedEntity: 'Client',
          matchedName: client.companyName,
          matchedField: 'website',
          matchedValue: client.website,
          reason: `Website domain '${targetDomain}' is already associated with '${client.companyName}' (${client.clientCode}). Verify if this is an affiliate division.`,
          severity: 'warning',
        });
      }
    }

    // Exact Company Name Match
    if (targetName && client.companyName.trim().toLowerCase() === targetName) {
      matches.push({
        matchedWithId: client.id,
        matchedWithCode: client.clientCode,
        matchedEntity: 'Client',
        matchedName: client.companyName,
        matchedField: 'companyName',
        matchedValue: client.companyName,
        reason: `A client named '${client.companyName}' already exists with code ${client.clientCode}.`,
        severity: 'warning',
      });
    }
  }

  // 2. Check against Leads
  for (const lead of leads) {
    if (targetEmail && lead.contactPerson.email) {
      if (normalizeEmail(lead.contactPerson.email) === targetEmail) {
        matches.push({
          matchedWithId: lead.id,
          matchedWithCode: lead.leadCode,
          matchedEntity: 'Lead',
          matchedName: lead.companyName,
          matchedField: 'email',
          matchedValue: lead.contactPerson.email,
          reason: `Email is associated with active sales lead '${lead.companyName}' (${lead.leadCode}).`,
          severity: 'warning',
        });
      }
    }
    if (targetPhone && lead.contactPerson.phone) {
      if (normalizePhone(lead.contactPerson.phone) === targetPhone) {
        matches.push({
          matchedWithId: lead.id,
          matchedWithCode: lead.leadCode,
          matchedEntity: 'Lead',
          matchedName: lead.companyName,
          matchedField: 'phone',
          matchedValue: lead.contactPerson.phone,
          reason: `Phone is associated with active sales lead '${lead.companyName}' (${lead.leadCode}).`,
          severity: 'warning',
        });
      }
    }
  }

  // 3. Check against Prospects
  for (const prsp of prospects) {
    if (targetEmail && prsp.contactPerson.email) {
      if (normalizeEmail(prsp.contactPerson.email) === targetEmail) {
        matches.push({
          matchedWithId: prsp.id,
          matchedWithCode: prsp.prospectCode,
          matchedEntity: 'Prospect',
          matchedName: prsp.companyName,
          matchedField: 'email',
          matchedValue: prsp.contactPerson.email,
          reason: `Email is found in collected prospect record '${prsp.companyName}' (${prsp.prospectCode}).`,
          severity: 'warning',
        });
      }
    }
  }

  return matches;
};
