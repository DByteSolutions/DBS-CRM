/**
 * Dream Byte Solutions — Quotations, Invoices & Finance Mock Dataset
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 *
 * Mapped to canonical clients (client-*), canonical projects (prj-*), and canonical team members (emp-*).
 * All money amounts canonically represented in integer paise (₹1 = 100 paise).
 */

import {
  SupplierCompanyProfile,
  Quotation,
  Invoice,
  PaymentRecord,
  FinancialActivityEvent,
} from '@/types/finance';
import { calculateLineItem, calculateDocumentTotals } from '@/lib/financeCalculations';

export const DREAM_BYTE_SUPPLIER_PROFILE: SupplierCompanyProfile = {
  legalName: 'Dream Byte Solutions Private Limited (Demonstration Profile)',
  tradingName: 'Dream Byte Solutions',
  addressLine1: 'Tower B, 4th Floor, TechPark One (Demo Campus)',
  addressLine2: 'Outer Ring Road, Bellandur',
  city: 'Bengaluru',
  state: 'Karnataka',
  stateCode: '29',
  pincode: '560103',
  gstin: '29-DEMO-0000-Z5 (DEMO GSTIN)',
  pan: 'DEMO-PAN-0000',
  email: 'demo-billing@dreambytesolutions.example.com',
  phone: '+91 80 0000 0000',
  website: 'https://demo.dreambytesolutions.internal',
  bankDetails: {
    bankName: 'Fictional Demo Commercial Bank (Sandbox)',
    accountName: 'Dream Byte Solutions Pvt Ltd (Demo Ledger)',
    accountNumber: 'DEMO-0000-0000-0000 (Non-Operational)',
    ifscCode: 'DEMO0000000',
    branch: 'Demo Sandbox Branch, Bengaluru',
    upiId: 'dreambyte.demo@sandbox',
  },
};

// --- Initial Quotations ---

const q1Item1 = {
  id: 'q1-li-1',
  description: 'Enterprise Logistics Microservices Architecture & Telemetry Integration',
  hsnSacCode: '998313',
  quantity: 1,
  unit: 'Fixed Scope',
  unitPricePaise: 80000000, // ₹8,00,000
  discountPercent: 5,
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 80000000,
    discountPercent: 5,
    taxRatePercent: 18,
  }),
};

const q1Item2 = {
  id: 'q1-li-2',
  description: 'Automated Carrier Dispatch Cloud API Module & Dashboard',
  hsnSacCode: '998314',
  quantity: 1,
  unit: 'Fixed Scope',
  unitPricePaise: 45000000, // ₹4,50,000
  discountPercent: 0,
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 45000000,
    discountPercent: 0,
    taxRatePercent: 18,
  }),
};

const q1Totals = calculateDocumentTotals([q1Item1, q1Item2], 'Intra-State');

const q2Item1 = {
  id: 'q2-li-1',
  description: 'ABDM Health Records FHIR/HL7 Pipeline Architecture & Security Audit',
  hsnSacCode: '998313',
  quantity: 1,
  unit: 'Milestone Delivery',
  unitPricePaise: 120000000, // ₹12,00,000
  discountPercent: 0,
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 120000000,
    discountPercent: 0,
    taxRatePercent: 18,
  }),
};

const q2Totals = calculateDocumentTotals([q2Item1], 'Inter-State');

const q3Item1 = {
  id: 'q3-li-1',
  description: 'HNWI Portfolio Advisory Web Platform — Frontend Micro-app Implementation',
  hsnSacCode: '998313',
  quantity: 160,
  unit: 'Hours',
  unitPricePaise: 450000, // ₹4,500/hr
  discountPercent: 10,
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 160,
    unitPricePaise: 450000,
    discountPercent: 10,
    taxRatePercent: 18,
  }),
};

const q3Totals = calculateDocumentTotals([q3Item1], 'Inter-State');

const q4Item1 = {
  id: 'q4-li-1',
  description: 'Cloud Infrastructure Audit & Multi-Region Disaster Recovery Plan',
  hsnSacCode: '998315',
  quantity: 1,
  unit: 'Fixed Scope',
  unitPricePaise: 35000000, // ₹3,50,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 35000000,
    taxRatePercent: 18,
  }),
};

const q4Totals = calculateDocumentTotals([q4Item1], 'Intra-State');

export const INITIAL_QUOTATIONS: Quotation[] = [
  {
    id: 'quote-2024-001',
    quotationNumber: 'DBS-QT-2024-001',
    clientId: 'client-acme-corp',
    clientName: 'Acme Corporation',
    clientGstin: '29AABCA1234B1Z2',
    clientBillingAddress: 'Plot 12, Whitefield Industrial Area, Bengaluru, Karnataka 560066',
    dealId: 'deal-software-suite',
    dealTitle: 'Enterprise Logistics Suite',
    quotationDate: '2024-01-20',
    validUntil: '2024-03-31',
    serviceCategory: 'Enterprise Software & Cloud Integration',
    preparedByEmployeeId: 'emp-priya',
    preparedByName: 'Priya Verma',
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    projectScopeSummary:
      'Design, development and cloud deployment of the multi-tenant logistics order telemetry engine.',
    paymentTerms: '40% advance, 40% upon UAT milestone approval, 20% on production go-live.',
    notes: 'Quotation prepared following technical discovery with client engineering director.',
    termsAndConditions: 'Validity 60 days. Standard Dream Byte master services agreement applies.',
    lineItems: [q1Item1, q1Item2],
    totals: q1Totals,
    status: 'Approved',
    approvalHistory: [
      {
        id: 'qapp-1',
        quotationId: 'quote-2024-001',
        actorEmployeeId: 'emp-priya',
        actorName: 'Priya Verma',
        actorRole: 'Head of Sales & Deals',
        action: 'Submitted',
        timestamp: '2024-01-20T11:00:00Z',
        comments: 'Standard enterprise pricing with 5% commercial goodwill discount on core scope.',
      },
      {
        id: 'qapp-2',
        quotationId: 'quote-2024-001',
        actorEmployeeId: 'emp-aditya',
        actorName: 'Aditya Sharma',
        actorRole: 'Managing Director & CTO',
        action: 'Approved',
        timestamp: '2024-01-20T14:30:00Z',
        comments: 'Approved. Margins and timeline aligned with delivery operations.',
      },
    ],
    createdAt: '2024-01-20T11:00:00Z',
    updatedAt: '2024-01-20T14:30:00Z',
  },
  {
    id: 'quote-2024-002',
    quotationNumber: 'DBS-QT-2024-002',
    clientId: 'client-zenith-health',
    clientName: 'Zenith Health Systems',
    clientGstin: '27AABCZ9876C1Z8',
    clientBillingAddress: 'Bandra-Kurla Complex, Bandra East, Mumbai, Maharashtra 400051',
    dealId: 'deal-biogene-genomics',
    dealTitle: 'ABDM Health Records Sync',
    quotationDate: '2024-01-15',
    validUntil: '2024-02-28',
    serviceCategory: 'Healthcare Interoperability',
    preparedByEmployeeId: 'emp-priya',
    preparedByName: 'Priya Verma',
    currency: 'INR',
    placeOfSupply: 'Maharashtra (27)',
    supplyType: 'Inter-State',
    projectScopeSummary:
      'Integration of ABDM compliant M1/M2/M3 milestone connectors and FHIR diagnostic sync.',
    paymentTerms: '50% milestone billing, 50% on final certificate signoff.',
    notes: 'Client accepted proposal on 28 Jan 2024. Invoiced via DBS-INV-2024-002.',
    termsAndConditions: 'All health data stored strictly within sovereign Indian cloud infrastructure.',
    lineItems: [q2Item1],
    totals: q2Totals,
    status: 'Accepted',
    approvalHistory: [
      {
        id: 'qapp-3',
        quotationId: 'quote-2024-002',
        actorEmployeeId: 'emp-priya',
        actorName: 'Priya Verma',
        actorRole: 'Head of Sales & Deals',
        action: 'Submitted',
        timestamp: '2024-01-15T10:00:00Z',
      },
      {
        id: 'qapp-4',
        quotationId: 'quote-2024-002',
        actorEmployeeId: 'emp-aditya',
        actorName: 'Aditya Sharma',
        actorRole: 'Managing Director & CTO',
        action: 'Approved',
        timestamp: '2024-01-16T12:00:00Z',
      },
      {
        id: 'qapp-5',
        quotationId: 'quote-2024-002',
        actorEmployeeId: 'emp-priya',
        actorName: 'Priya Verma',
        actorRole: 'Head of Sales & Deals',
        action: 'Client Accepted',
        timestamp: '2024-01-28T16:00:00Z',
        comments: 'Client issued countersigned work order WO-ZHS-2024-09.',
      },
    ],
    invoicedAt: '2024-02-01T10:00:00Z',
    generatedInvoiceId: 'inv-2024-002',
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2024-01-28T16:00:00Z',
  },
  {
    id: 'quote-2024-003',
    quotationNumber: 'DBS-QT-2024-003',
    clientId: 'client-vanguard-fintech',
    clientName: 'Vanguard Fintech',
    clientGstin: '07AABCV1234D1Z9',
    clientBillingAddress: 'Connaught Place, Barakhamba Road, New Delhi, Delhi 110001',
    dealId: 'deal-finpulse-core',
    dealTitle: 'HNWI Portfolio Advisory Platform',
    quotationDate: '2024-02-10',
    validUntil: '2024-04-15',
    serviceCategory: 'Fintech Web Applications',
    preparedByEmployeeId: 'emp-priya',
    preparedByName: 'Priya Verma',
    currency: 'INR',
    placeOfSupply: 'Delhi (07)',
    supplyType: 'Inter-State',
    projectScopeSummary: 'Dedicated engineering squad for responsive high-net-worth portfolio portal.',
    paymentTerms: 'Bi-weekly T&M invoices based on verified timesheets.',
    notes: 'Awaiting executive review by Managing Director.',
    termsAndConditions: 'Standard 30-day payment cycle from invoice date.',
    lineItems: [q3Item1],
    totals: q3Totals,
    status: 'Pending Approval',
    approvalHistory: [
      {
        id: 'qapp-6',
        quotationId: 'quote-2024-003',
        actorEmployeeId: 'emp-priya',
        actorName: 'Priya Verma',
        actorRole: 'Head of Sales & Deals',
        action: 'Submitted',
        timestamp: '2024-02-10T14:00:00Z',
        comments: 'Submitted for commercial review. 10% volume discount applied for 160 hours.',
      },
    ],
    createdAt: '2024-02-10T14:00:00Z',
    updatedAt: '2024-02-10T14:00:00Z',
  },
  {
    id: 'quote-2024-004',
    quotationNumber: 'DBS-QT-2024-004',
    clientId: 'client-cloudscale-infra',
    clientName: 'CloudScale Infra',
    clientGstin: '29AABCC4321E1Z4',
    clientBillingAddress: 'Electronic City Phase 1, Hosur Road, Bengaluru, Karnataka 560100',
    quotationDate: '2024-02-18',
    validUntil: '2024-04-30',
    serviceCategory: 'Cloud & SRE Consulting',
    preparedByEmployeeId: 'emp-priya',
    preparedByName: 'Priya Verma',
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    projectScopeSummary: 'Multi-region failover automation and Kubernetes resilience benchmarking.',
    paymentTerms: '100% on delivery and audit handover.',
    notes: 'Draft proposal under internal scoping review.',
    termsAndConditions: 'Non-disclosure agreement executed on 12 Feb 2024.',
    lineItems: [q4Item1],
    totals: q4Totals,
    status: 'Draft',
    approvalHistory: [],
    createdAt: '2024-02-18T09:30:00Z',
    updatedAt: '2024-02-18T09:30:00Z',
  },
];

// --- Initial Invoices ---

const inv1Item1 = {
  id: 'inv1-li-1',
  description: 'Enterprise Logistics Microservices Architecture — Milestone 1 Advance',
  hsnSacCode: '998313',
  quantity: 1,
  unit: 'Milestone 1',
  unitPricePaise: 40000000, // ₹4,00,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 40000000,
    taxRatePercent: 18,
  }),
};

const inv1Totals = calculateDocumentTotals([inv1Item1], 'Intra-State');

const inv2Item1 = {
  id: 'inv2-li-1',
  description: 'ABDM Health Records Sync Module — Full Project Contract Value',
  hsnSacCode: '998313',
  quantity: 1,
  unit: 'Complete Scope',
  unitPricePaise: 120000000, // ₹12,00,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 120000000,
    taxRatePercent: 18,
  }),
};

const inv2Totals = calculateDocumentTotals([inv2Item1], 'Inter-State');

const inv3Item1 = {
  id: 'inv3-li-1',
  description: 'HNWI Portfolio Web Platform — Initial Sprint Delivery',
  hsnSacCode: '998313',
  quantity: 1,
  unit: 'Sprint 1',
  unitPricePaise: 25000000, // ₹2,50,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 25000000,
    taxRatePercent: 18,
  }),
};

const inv3Totals = calculateDocumentTotals([inv3Item1], 'Inter-State');

const inv4Item1 = {
  id: 'inv4-li-1',
  description: 'Container Manifest Tracking Portal — Retainer Billing',
  hsnSacCode: '998314',
  quantity: 1,
  unit: 'Monthly Retainer',
  unitPricePaise: 30000000, // ₹3,00,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 30000000,
    taxRatePercent: 18,
  }),
};

const inv4Totals = calculateDocumentTotals([inv4Item1], 'Intra-State');

const inv5Item1 = {
  id: 'inv5-li-1',
  description: 'Multi-Region K8s Failover Pipeline Implementation (Draft)',
  hsnSacCode: '998315',
  quantity: 1,
  unit: 'Scope',
  unitPricePaise: 15000000, // ₹1,50,000
  taxRatePercent: 18,
  ...calculateLineItem({
    quantity: 1,
    unitPricePaise: 15000000,
    taxRatePercent: 18,
  }),
};

const inv5Totals = calculateDocumentTotals([inv5Item1], 'Intra-State');

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv-2024-001',
    invoiceNumber: 'DBS-INV-2024-001',
    clientId: 'client-acme-corp',
    clientName: 'Acme Corporation',
    clientGstin: '29AABCA1234B1Z2',
    clientBillingAddress: 'Plot 12, Whitefield Industrial Area, Bengaluru, Karnataka 560066',
    quotationId: 'quote-2024-001',
    quotationNumber: 'DBS-QT-2024-001',
    projectId: 'prj-acme-portal',
    projectCode: 'PRJ-2026-001',
    projectName: 'Warehouse Logistics Orchestration Engine',
    dealId: 'deal-software-suite',
    issueDate: '2024-02-01',
    dueDate: '2024-03-02', // past due if current date > 2024-03-02
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    paymentTerms: 'Net 30 Days',
    notes: 'First milestone advance billing against approved quotation DBS-QT-2024-001.',
    termsAndConditions: 'Please remit payment via NEFT/RTGS to the designated company bank account.',
    lineItems: [inv1Item1],
    totals: inv1Totals,
    status: 'Issued',
    issuedAt: '2024-02-01T10:00:00Z',
    issuedByEmployeeId: 'emp-vikram',
    issuedByName: 'Vikram Malhotra',
    createdAt: '2024-02-01T09:30:00Z',
    updatedAt: '2024-02-01T10:00:00Z',
  },
  {
    id: 'inv-2024-002',
    invoiceNumber: 'DBS-INV-2024-002',
    clientId: 'client-zenith-health',
    clientName: 'Zenith Health Systems',
    clientGstin: '27AABCZ9876C1Z8',
    clientBillingAddress: 'Bandra-Kurla Complex, Bandra East, Mumbai, Maharashtra 400051',
    quotationId: 'quote-2024-002',
    quotationNumber: 'DBS-QT-2024-002',
    projectId: 'prj-zenith-abdm',
    projectCode: 'PRJ-2026-003',
    projectName: 'ABDM Health Records Sync Module',
    dealId: 'deal-biogene-genomics',
    issueDate: '2024-02-02',
    dueDate: '2024-03-04',
    currency: 'INR',
    placeOfSupply: 'Maharashtra (27)',
    supplyType: 'Inter-State',
    paymentTerms: 'Net 30 Days',
    notes: 'Full contract invoice for ABDM compliance delivery.',
    termsAndConditions: 'Paid in full across two installments.',
    lineItems: [inv2Item1],
    totals: inv2Totals,
    status: 'Issued',
    issuedAt: '2024-02-02T11:00:00Z',
    issuedByEmployeeId: 'emp-vikram',
    issuedByName: 'Vikram Malhotra',
    createdAt: '2024-02-02T10:00:00Z',
    updatedAt: '2024-02-02T11:00:00Z',
  },
  {
    id: 'inv-2024-003',
    invoiceNumber: 'DBS-INV-2024-003',
    clientId: 'client-vanguard-fintech',
    clientName: 'Vanguard Fintech',
    clientGstin: '07AABCV1234D1Z9',
    clientBillingAddress: 'Connaught Place, Barakhamba Road, New Delhi, Delhi 110001',
    projectId: 'prj-vanguard-portal',
    projectCode: 'PRJ-2026-004',
    projectName: 'HNWI Portfolio Advisory Web Platform',
    dealId: 'deal-finpulse-core',
    issueDate: '2024-01-10',
    dueDate: '2024-02-10', // Strictly Overdue
    currency: 'INR',
    placeOfSupply: 'Delhi (07)',
    supplyType: 'Inter-State',
    paymentTerms: 'Net 30 Days',
    notes: 'Direct contract billing for Sprint 1 frontend delivery.',
    termsAndConditions: 'Late payment interest applicable as per terms.',
    lineItems: [inv3Item1],
    totals: inv3Totals,
    status: 'Issued',
    issuedAt: '2024-01-10T12:00:00Z',
    issuedByEmployeeId: 'emp-vikram',
    issuedByName: 'Vikram Malhotra',
    createdAt: '2024-01-10T11:00:00Z',
    updatedAt: '2024-01-10T12:00:00Z',
  },
  {
    id: 'inv-2024-004',
    invoiceNumber: 'DBS-INV-2024-004',
    clientId: 'client-nexora-logistics',
    clientName: 'Nexora Logistics',
    clientGstin: '29AABCN5432F1Z1',
    clientBillingAddress: 'Peenya Industrial Area 2nd Phase, Bengaluru, Karnataka 560058',
    projectId: 'prj-nexora-dock',
    projectCode: 'PRJ-2026-006',
    projectName: 'Container Manifest Tracking Portal',
    issueDate: '2024-01-15',
    dueDate: '2024-02-15', // Overdue with partial payment
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    paymentTerms: 'Net 30 Days',
    notes: 'Container tracking module retainer billing.',
    termsAndConditions: 'Standard payment terms apply.',
    lineItems: [inv4Item1],
    totals: inv4Totals,
    status: 'Issued',
    issuedAt: '2024-01-15T14:00:00Z',
    issuedByEmployeeId: 'emp-vikram',
    issuedByName: 'Vikram Malhotra',
    createdAt: '2024-01-15T13:30:00Z',
    updatedAt: '2024-01-15T14:00:00Z',
  },
  {
    id: 'inv-2024-005',
    invoiceNumber: 'DBS-INV-2024-005',
    clientId: 'client-cloudscale-infra',
    clientName: 'CloudScale Infra',
    clientGstin: '29AABCC4321E1Z4',
    clientBillingAddress: 'Electronic City Phase 1, Hosur Road, Bengaluru, Karnataka 560100',
    projectId: 'prj-cloudscale-k8s',
    projectCode: 'PRJ-2026-005',
    projectName: 'Multi-Region K8s Failover Pipeline',
    issueDate: '2024-03-01',
    dueDate: '2024-03-31',
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    paymentTerms: 'Net 30 Days',
    notes: 'Draft invoice prepared for SRE infrastructure engagement.',
    termsAndConditions: 'Awaiting client approval of delivery milestones.',
    lineItems: [inv5Item1],
    totals: inv5Totals,
    status: 'Draft',
    createdAt: '2024-03-01T15:00:00Z',
    updatedAt: '2024-03-01T15:00:00Z',
  },
  {
    id: 'inv-2024-006',
    invoiceNumber: 'DBS-INV-2024-006',
    clientId: 'client-apex-retail',
    clientName: 'Apex Retailers',
    clientGstin: '29AABCA9988G1Z3',
    clientBillingAddress: 'Commercial Street, Tasker Town, Bengaluru, Karnataka 560001',
    issueDate: '2024-01-05',
    dueDate: '2024-02-05',
    currency: 'INR',
    placeOfSupply: 'Karnataka (29)',
    supplyType: 'Intra-State',
    paymentTerms: 'Net 30 Days',
    notes: 'Invoice voided due to revised project requirements agreement.',
    termsAndConditions: 'Voided — Not collectible.',
    lineItems: [
      {
        id: 'inv6-li-1',
        description: 'Catalog AI Engine Setup (Cancelled)',
        quantity: 1,
        unit: 'Scope',
        unitPricePaise: 20000000,
        taxRatePercent: 18,
        ...calculateLineItem({
          quantity: 1,
          unitPricePaise: 20000000,
          taxRatePercent: 18,
        }),
      },
    ],
    totals: calculateDocumentTotals([
      {
        id: 'inv6-li-1',
        description: 'Catalog AI Engine Setup (Cancelled)',
        quantity: 1,
        unit: 'Scope',
        unitPricePaise: 20000000,
        taxRatePercent: 18,
        ...calculateLineItem({
          quantity: 1,
          unitPricePaise: 20000000,
          taxRatePercent: 18,
        }),
      },
    ], 'Intra-State'),
    status: 'Void',
    voidReason: 'Client changed enterprise scope; re-issued under different project mandate.',
    voidedAt: '2024-01-20T16:00:00Z',
    createdAt: '2024-01-05T10:00:00Z',
    updatedAt: '2024-01-20T16:00:00Z',
  },
];

// --- Initial Payments ---

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'pay-2024-001',
    paymentNumber: 'PAY-2024-001',
    invoiceId: 'inv-2024-001',
    invoiceNumber: 'DBS-INV-2024-001',
    clientId: 'client-acme-corp',
    clientName: 'Acme Corporation',
    amountPaise: 20000000, // ₹2,00,000 partial payment against ₹4,72,000
    paymentDate: '2024-02-15',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'HDFC-UTR-8899221144',
    recordedByEmployeeId: 'emp-vikram',
    recordedByName: 'Vikram Malhotra',
    status: 'Valid',
    notes: 'Advance part payment received into HDFC corporate account.',
    createdAt: '2024-02-15T14:30:00Z',
  },
  {
    id: 'pay-2024-002',
    paymentNumber: 'PAY-2024-002',
    invoiceId: 'inv-2024-002',
    invoiceNumber: 'DBS-INV-2024-002',
    clientId: 'client-zenith-health',
    clientName: 'Zenith Health Systems',
    amountPaise: 70800000, // ₹7,08,000 (50% of ₹14,16,000)
    paymentDate: '2024-02-10',
    paymentMethod: 'NEFT',
    referenceNumber: 'ICIC-NEFT-20240210-9988',
    recordedByEmployeeId: 'emp-vikram',
    recordedByName: 'Vikram Malhotra',
    status: 'Valid',
    notes: 'First milestone tranche received.',
    createdAt: '2024-02-10T16:00:00Z',
  },
  {
    id: 'pay-2024-003',
    paymentNumber: 'PAY-2024-003',
    invoiceId: 'inv-2024-002',
    invoiceNumber: 'DBS-INV-2024-002',
    clientId: 'client-zenith-health',
    clientName: 'Zenith Health Systems',
    amountPaise: 70800000, // ₹7,08,000 (Remaining 50% settling invoice)
    paymentDate: '2024-02-25',
    paymentMethod: 'RTGS',
    referenceNumber: 'ICIC-RTGS-20240225-1122',
    recordedByEmployeeId: 'emp-vikram',
    recordedByName: 'Vikram Malhotra',
    status: 'Valid',
    notes: 'Final settlement payment received. Invoice fully cleared.',
    createdAt: '2024-02-25T11:15:00Z',
  },
  {
    id: 'pay-2024-004',
    paymentNumber: 'PAY-2024-004',
    invoiceId: 'inv-2024-004',
    invoiceNumber: 'DBS-INV-2024-004',
    clientId: 'client-nexora-logistics',
    clientName: 'Nexora Logistics',
    amountPaise: 15000000, // ₹1,50,000 against ₹3,54,000
    paymentDate: '2024-02-05',
    paymentMethod: 'UPI',
    referenceNumber: 'UPI-NXR-4029192918',
    recordedByEmployeeId: 'emp-vikram',
    recordedByName: 'Vikram Malhotra',
    status: 'Valid',
    notes: 'Partial retainer settlement via corporate UPI.',
    createdAt: '2024-02-05T17:00:00Z',
  },
];

// --- Initial Activity Log ---

export const INITIAL_FINANCIAL_ACTIVITIES: FinancialActivityEvent[] = [
  {
    id: 'fact-1',
    entityType: 'Quotation',
    entityId: 'quote-2024-001',
    entityReferenceNumber: 'DBS-QT-2024-001',
    actorEmployeeId: 'emp-priya',
    actorName: 'Priya Verma',
    actorRole: 'Head of Sales & Deals',
    action: 'Quotation Created',
    description: 'Created draft proposal for Acme Corporation.',
    timestamp: '2024-01-20T11:00:00Z',
  },
  {
    id: 'fact-2',
    entityType: 'Quotation',
    entityId: 'quote-2024-001',
    entityReferenceNumber: 'DBS-QT-2024-001',
    actorEmployeeId: 'emp-aditya',
    actorName: 'Aditya Sharma',
    actorRole: 'Managing Director & CTO',
    action: 'Quotation Approved',
    description: 'Approved commercial quotation terms.',
    timestamp: '2024-01-20T14:30:00Z',
  },
  {
    id: 'fact-3',
    entityType: 'Invoice',
    entityId: 'inv-2024-001',
    entityReferenceNumber: 'DBS-INV-2024-001',
    actorEmployeeId: 'emp-vikram',
    actorName: 'Vikram Malhotra',
    actorRole: 'Commercial Accounting & Billing Lead',
    action: 'Invoice Issued',
    description: 'Issued official tax invoice for Acme Corporation.',
    timestamp: '2024-02-01T10:00:00Z',
  },
  {
    id: 'fact-4',
    entityType: 'Payment',
    entityId: 'pay-2024-001',
    entityReferenceNumber: 'PAY-2024-001',
    actorEmployeeId: 'emp-vikram',
    actorName: 'Vikram Malhotra',
    actorRole: 'Commercial Accounting & Billing Lead',
    action: 'Partial Payment Recorded',
    description: 'Recorded partial payment of ₹2,00,000.00 from Acme Corporation.',
    timestamp: '2024-02-15T14:30:00Z',
  },
];
