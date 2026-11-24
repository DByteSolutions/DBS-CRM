/**
 * Dream Byte Solutions — Client-side RFC 4180 Compliant CSV Parser
 * Safely parses CSV files handling quoted fields, commas inside text, and empty lines.
 */

import { ProspectIndustry, PROSPECT_INDUSTRIES } from '@/types/prospects';

export interface ParsedProspectRow {
  rowNumber: number;
  companyName: string;
  contactName?: string;
  phone?: string;
  email?: string;
  website?: string;
  industry: ProspectIndustry;
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  location?: string;
  notes?: string;
}

export interface CsvParseResult {
  validRows: ParsedProspectRow[];
  invalidRows: { rowNumber: number; rawText: string; reason: string }[];
  totalParsed: number;
}

/**
 * Standard RFC 4180 line parser supporting commas inside double quotes.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Parses raw CSV string content into validated prospect records.
 */
export function parseProspectCsv(csvContent: string): CsvParseResult {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      validRows: [],
      invalidRows: [
        {
          rowNumber: 1,
          rawText: csvContent.slice(0, 100),
          reason: 'CSV must contain at least a header row and one data row.',
        },
      ],
      totalParsed: 0,
    };
  }

  const rawHeaders = parseCsvLine(lines[0]);
  const headers = rawHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  // Column index resolvers
  const colIndex = {
    company: headers.findIndex((h) => h.includes('company') || h.includes('business') || h.includes('prospect') || h.includes('organization')),
    contact: headers.findIndex((h) => h.includes('contact') || h.includes('name') || h.includes('person')),
    phone: headers.findIndex((h) => h.includes('phone') || h.includes('mobile') || h.includes('tel')),
    email: headers.findIndex((h) => h.includes('email') || h.includes('mail')),
    website: headers.findIndex((h) => h.includes('website') || h.includes('domain') || h.includes('url') || h.includes('web')),
    industry: headers.findIndex((h) => h.includes('industry') || h.includes('sector') || h.includes('vertical')),
    service: headers.findIndex((h) => h.includes('service') || h.includes('requirement') || h.includes('need')),
    budget: headers.findIndex((h) => h.includes('budget') || h.includes('amount') || h.includes('value')),
    location: headers.findIndex((h) => h.includes('location') || h.includes('city') || h.includes('state')),
    notes: headers.findIndex((h) => h.includes('note') || h.includes('comment') || h.includes('remark')),
  };

  const validRows: ParsedProspectRow[] = [];
  const invalidRows: { rowNumber: number; rawText: string; reason: string }[] = [];

  for (let idx = 1; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const values = parseCsvLine(rawLine);
    const rowNum = idx + 1;

    const companyName = colIndex.company >= 0 ? values[colIndex.company] || '' : '';
    const contactName = colIndex.contact >= 0 ? values[colIndex.contact] || '' : '';
    const phone = colIndex.phone >= 0 ? values[colIndex.phone] || '' : '';
    const email = colIndex.email >= 0 ? values[colIndex.email] || '' : '';
    const website = colIndex.website >= 0 ? values[colIndex.website] || '' : '';
    const rawIndustry = colIndex.industry >= 0 ? values[colIndex.industry] || '' : '';
    const serviceRequirement = colIndex.service >= 0 ? values[colIndex.service] || '' : '';
    const rawBudget = colIndex.budget >= 0 ? values[colIndex.budget] || '' : '';
    const location = colIndex.location >= 0 ? values[colIndex.location] || '' : '';
    const notes = colIndex.notes >= 0 ? values[colIndex.notes] || '' : '';

    // Validation: Company name OR contact name must exist
    const hasName = Boolean(companyName.trim() || contactName.trim());
    // Validation: At least one contact/research identifier (phone, email, or website)
    const hasIdentifier = Boolean(phone.trim() || email.trim() || website.trim());

    if (!hasName) {
      invalidRows.push({
        rowNumber: rowNum,
        rawText: rawLine,
        reason: 'Missing both Company Name and Contact Person Name.',
      });
      continue;
    }

    if (!hasIdentifier) {
      invalidRows.push({
        rowNumber: rowNum,
        rawText: rawLine,
        reason: 'Missing at least one useful research identifier (Phone, Email, or Website Domain).',
      });
      continue;
    }

    // Match industry or fallback to Other
    const matchedIndustry =
      PROSPECT_INDUSTRIES.find((ind) => ind.toLowerCase() === rawIndustry.toLowerCase()) ||
      'SaaS & Enterprise Tech';

    const parsedBudget = rawBudget ? parseFloat(rawBudget.replace(/[^0-9.]/g, '')) : undefined;

    validRows.push({
      rowNumber: rowNum,
      companyName: companyName.trim() || `${contactName.trim()}'s Organization`,
      contactName: contactName.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      website: website.trim() || undefined,
      industry: matchedIndustry,
      serviceRequirement: serviceRequirement.trim() || 'Custom Technology Solution',
      estimatedBudgetRupees: parsedBudget && !isNaN(parsedBudget) ? parsedBudget : undefined,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  }

  return {
    validRows,
    invalidRows,
    totalParsed: lines.length - 1,
  };
}

/**
 * Returns a standard sample CSV template for downloading or copying.
 */
export function generateSampleCsvTemplate(): string {
  return [
    'Company Name,Contact Person,Phone,Email,Website,Industry,Service Requirement,Estimated Budget (INR),Location,Notes',
    'TechMatrix Solutions,Rohan Kapoor,+91 98200 45678,rohan@techmatrix.in,https://techmatrix.in,SaaS & Enterprise Tech,Custom Web Platform,850000,Bengaluru Karnataka,Met at Bangalore Tech Summit',
    'GreenLeaf Organics,Meera Nair,+91 97110 33445,meera@greenleaforganics.com,https://greenleaforganics.com,E-Commerce & Retail,Mobile App Development,650000,Mumbai Maharashtra,Inbound Shopify app inquiry',
    'CareFirst Diagnostics,Dr. Sanjay Verma,+91 98450 66778,sanjay@carefirstlabs.in,https://carefirstlabs.in,Healthcare & Diagnostics,AI / ML Workflow Automation,1100000,New Delhi,Looking for automated lab OCR pipeline',
    'SwiftLogix Warehousing,Harish Iyer,+91 99100 88221,harish@swiftlogix.co.in,https://swiftlogix.co.in,Logistics & Supply Chain,CRM System Architecture,480000,Chennai Tamil Nadu,Fleet tracking integration needed',
  ].join('\n');
}
