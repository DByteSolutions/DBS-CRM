# MongoDB Data Model Specification

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.3)

---

## 1. Architectural Standards & Design Conventions

### 1.1 Fundamental Conventions
- **Collection Naming:** Snake_case, pluralized (e.g. `users`, `employees`, `prospects`, `leads`, `deals`, `invoices`).
- **Identifiers:** Primary keys are MongoDB `ObjectId` mapped to `_id`. Human-readable business keys (e.g. `leadCode`, `dealCode`, `quoteNumber`, `invoiceNumber`, `employeeId`) use indexed, sequential/formatted strings with unique constraints.
- **Timestamps:** Every collection includes `createdAt` and `updatedAt` as BSON Date (`Date`) via schema timestamps.
- **Soft Deletion:** Business-critical entities implement soft-deletion via `isDeleted: Boolean` (default `false`) and `deletedAt: Date | null`, paired with partial indexes to preserve uniqueness on active records.
- **Monetary Precision:** All currency values are stored as **64-bit Integers (`NumberLong`) representing minor currency units** (e.g. cents, paise, pence). Floating-point `Double` arithmetic is strictly forbidden to eliminate IEEE-754 precision errors. Multi-currency is supported via explicit ISO 4217 `currency` code attributes.
- **Audit Traceability:** Mutation operations track `createdBy: ObjectId` and `updatedBy: ObjectId` referencing `users._id`.

### 1.2 Canonical Inventory: Exactly 33 Collections
The CRM data tier consists of **exactly 33 collections** grouped into 11 domain clusters:
1. **Users, Employees & Access (7):** `users`, `employees`, `employee_confidential`, `teams`, `team_memberships`, `sessions`, `audit_logs`.
2. **Data Collection (1):** `prospects`.
3. **Lead Management (3):** `leads`, `lead_activities`, `daily_update_tracking`.
4. **Client Management (1):** `clients`.
5. **Sales Pipeline (2):** `deals`, `deal_activities`.
6. **Tasks, Follow-ups & Scheduling (4):** `tasks`, `task_comments`, `calendar_events`, `notifications`.
7. **Project Management (3):** `projects`, `project_members`, `project_milestones`.
8. **Internal Chat (4):** `conversations`, `conversation_members`, `messages`, `message_receipts`.
9. **Quotations, Invoices & Payments (3):** `quotations`, `invoices`, `payments`.
10. **Employee Documents Vault (1):** `employee_documents`.
11. **Recruitment & Analytics (4):** `candidates`, `candidate_documents`, `recruitment_activities`, `reporting_daily_snapshots`.

---

## 2. Collections by Functional Domain

---

### 2.1 Users, Employees & Access Control

#### A. `users`
System authentication credentials, login security, and user account status.
```typescript
interface UserSchema {
  _id: ObjectId;
  email: string;                  // Normalized lowercase
  phone?: string;                 // E.164 format
  passwordHash?: string;          // Argon2id / bcrypt hash (nullable if SSO)
  role: 'SUPER_ADMIN' | 'SALES_MANAGER' | 'PROJECT_MANAGER' | 'EMPLOYEE' | 'HR' | 'FINANCE';
  isActive: boolean;              // Default: true
  isEmailVerified: boolean;
  failedLoginAttempts: number;    // Default: 0
  lockoutUntil?: Date;
  lastLoginAt?: Date;
  lastLoginIp?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `employees`
Public and operational employee directory information.
```typescript
interface EmployeeSchema {
  _id: ObjectId;
  userId: ObjectId;               // 1-to-1 ref -> users._id
  employeeId: string;             // Unique code, e.g. "DBS-EMP-0104"
  firstName: string;
  lastName: string;
  workEmail: string;              // Normalized lowercase
  personalPhone?: string;
  avatarUrl?: string;
  department: 'Engineering' | 'Sales' | 'Project Management' | 'Operations' | 'Human Resources' | 'Finance' | 'Leadership';
  designation: string;            // e.g. "Senior Sales Executive", "Full Stack Developer"
  employmentStatus: 'Active' | 'Onboarding' | 'On Leave' | 'Notice Period' | 'Terminated';
  joiningDate: Date;
  reportingManagerId?: ObjectId;  // Self ref -> employees._id
  assignedTeamId?: ObjectId;      // Ref -> teams._id
  skills: string[];               // e.g. ["Next.js", "Lead Qualification", "React Native"]
  emergencyContact?: {
    name: string;
    relationship: string;
    phone: string;
  };
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### C. `employee_confidential`
Strictly segregated, access-controlled HR records (salary, banking, statutory documents). Accessible only to `SUPER_ADMIN` and `HR`.
```typescript
interface EmployeeConfidentialSchema {
  _id: ObjectId;
  employeeId: ObjectId;           // Unique 1-to-1 ref -> employees._id
  baseSalaryMinor: number;        // Integer minor currency units (e.g. 8500000 = $85,000.00)
  currency: string;               // ISO 4217 (e.g. "USD", "INR", "EUR")
  payFrequency: 'Monthly' | 'Biweekly' | 'Annual';
  panOrTaxId?: string;            // Encrypted at application layer
  bankAccountDetails?: {
    accountHolderName: string;
    bankName: string;
    accountNumber: string;        // Masked/Encrypted
    routingOrIfscCode: string;
  };
  performanceRating?: number;     // e.g. 4.5
  disciplinaryNotes?: Array<{
    date: Date;
    note: string;
    recordedBy: ObjectId;         // Ref -> users._id
  }>;
  createdAt: Date;
  updatedAt: Date;
}
```

#### D. `teams` & `team_memberships`
```typescript
interface TeamSchema {
  _id: ObjectId;
  name: string;                   // e.g. "Enterprise Sales Squad Alpha"
  code: string;                   // e.g. "TEAM-SALES-A"
  department: string;
  teamLeadId: ObjectId;           // Ref -> employees._id
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface TeamMembershipSchema {
  _id: ObjectId;
  teamId: ObjectId;               // Ref -> teams._id
  employeeId: ObjectId;           // Ref -> employees._id
  roleInTeam: 'Lead' | 'Senior Member' | 'Member' | 'Contributor';
  joinedAt: Date;
}
```

#### E. `sessions` & `audit_logs`
```typescript
interface SessionSchema {
  _id: string;                    // Session ID / Token hash
  userId: ObjectId;               // Ref -> users._id
  role: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;                // MongoDB TTL indexed for automatic cleanup
  createdAt: Date;
}

interface AuditLogSchema {
  _id: ObjectId;
  actorId: ObjectId;              // Ref -> users._id
  actorRole: string;
  action: string;                 // e.g. "PROSPECT_CONVERTED", "INVOICE_GENERATED", "RESUME_ACCESSED"
  resourceType: string;           // e.g. "prospects", "invoices", "candidates"
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>; // Before/after delta or parameters
  timestamp: Date;
}
```

---

### 2.2 Data Collection (Mandatory Core Module)

#### `prospects`
Intake staging gateway for raw marketing, event, and scraped prospects before formal qualification.
```typescript
interface ProspectSchema {
  _id: ObjectId;
  prospectCode: string;           // Sequential code, e.g. "PRSP-2026-0042"
  companyName: string;
  companyNormalized: string;      // Lowercase, stripped of legal entities (Inc, LLC, Ltd)
  website?: string;
  normalizedDomain?: string;      // Extracted root domain, e.g. "acme.com"
  contactPerson: {
    fullName: string;
    email?: string;               // Stored raw
    emailNormalized?: string;     // Trimmed, lowercase for indexing & deduplication
    phone?: string;               // Stored raw
    phoneNormalized?: string;     // Strict E.164 without spaces/dashes
    designation?: string;
  };
  industry?: string;
  location?: {
    city?: string;
    state?: string;
    country: string;
  };
  serviceRequirement?: string;    // e.g. "Enterprise CRM Development", "Mobile App"
  source: 'Web Inbound' | 'LinkedIn' | 'Outreach' | 'Referral' | 'Event' | 'Manual Intake';
  collectedBy: ObjectId;          // Ref -> users._id (or employees._id)
  assignedTo?: ObjectId;          // Ref -> employees._id
  collectionDate: Date;
  verificationStatus: 'Under Review' | 'Verified' | 'Potential Duplicate' | 'Duplicate' | 'Rejected' | 'Converted to Lead' | 'Archived';
  notes: string;
  // Multi-Vector Deduplication Architecture
  deduplication: {
    emailKey?: string;            // Exact lowercase email (sparse unique indexed)
    phoneKey?: string;            // Exact E.164 phone (sparse unique indexed)
    domainKey?: string;           // Root web domain
    compoundHash?: string;        // SHA256 of domainKey + emailKey + phoneKey (where available)
    matchedEntities?: Array<{
      entityType: 'Prospect' | 'Lead' | 'Client';
      entityId: ObjectId;
      matchType: 'Exact Email' | 'Exact Phone' | 'Domain & Name Match' | 'Fuzzy Company Match';
      confidenceScore: number;    // 0 to 100
      flaggedAt: Date;
    }>;
  };
  concurrencyLock?: {
    isLocked: boolean;
    lockedAt?: Date;
    lockedBy?: ObjectId;
  };
  convertedLeadId?: ObjectId;     // Ref -> leads._id (Set upon conversion)
  convertedAt?: Date;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

---

### 2.3 Lead Management (including Daily Team Updates)

#### A. `leads`
Authoritative sales lead entity.
```typescript
interface LeadSchema {
  _id: ObjectId;
  leadCode: string;               // Unique code, e.g. "LEAD-2026-0012"
  originatingProspectId?: ObjectId; // Ref -> prospects._id (if promoted from Data Collection)
  companyName: string;
  contactPerson: {
    name: string;
    email: string;
    phone: string;
    designation?: string;
  };
  source: string;
  status: 'New' | 'Contacted' | 'Qualified' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost';
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  serviceRequirement: string;
  estimatedBudgetMinor?: number;  // In minor currency units
  currency: string;               // Default: "USD"
  assignedTo: ObjectId;           // Ref -> employees._id (Lead Owner)
  assignedTeamId?: ObjectId;      // Ref -> teams._id
  lastActivityAt?: Date;
  nextFollowUpDate?: Date;
  hasPendingDailyUpdate: boolean; // Flag to easily spot reps needing to log updates
  dealId?: ObjectId;              // Ref -> deals._id (populated upon conversion to deal)
  lossReason?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `lead_activities` (Append-Only Daily Team Updates & Interaction Log)
Preserves immutable chronological records of calls, emails, meetings, and daily team progress.
```typescript
interface LeadActivitySchema {
  _id: ObjectId;
  leadId: ObjectId;               // Ref -> leads._id
  authorId: ObjectId;             // Ref -> users._id (The employee who made the call/update)
  activityType: 'Daily Team Update' | 'Phone Call' | 'Client Email' | 'Meeting' | 'Stage Progression' | 'Note';
  summary: string;                // Short description
  detailedNotes?: string;         // In-depth call outcome or meeting minutes
  callOutcome?: 'Connected - Positive' | 'Connected - Neutral' | 'Left Voicemail' | 'Busy/No Answer' | 'Wrong Contact';
  scheduledFollowUpDate?: Date;
  previousStatus?: string;
  newStatus?: string;
  timestamp: Date;
}
```

#### C. `daily_update_tracking`
Operational tracking to identify employees who have not submitted their required daily lead updates for a given business day.
```typescript
interface DailyUpdateTrackingSchema {
  _id: ObjectId;
  employeeId: ObjectId;           // Ref -> employees._id
  businessDate: string;           // Formatted "YYYY-MM-DD" in configured company timezone
  hasSubmittedUpdate: boolean;
  totalLeadsAssigned: number;
  leadsUpdatedCount: number;
  submittedAt?: Date;
  configuredTimezone: string;     // e.g. "Asia/Kolkata", "America/New_York"
}
```

---

### 2.4 Client Management

#### `clients`
Central corporate client account repository.
```typescript
interface ClientSchema {
  _id: ObjectId;
  clientCode: string;             // Unique, e.g. "CLI-ACME-001"
  originatingDealId?: ObjectId;   // Ref -> deals._id (Won Deal lineage)
  originatingLeadId?: ObjectId;   // Ref -> leads._id
  companyName: string;
  domain?: string;
  industry?: string;
  billingAddress: {
    street: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
  taxIdOrVat?: string;            // Corporate Tax ID / GSTIN
  primaryContact: {
    fullName: string;
    email: string;
    phone: string;
    designation: string;
  };
  secondaryContacts?: Array<{
    fullName: string;
    email: string;
    phone: string;
    designation?: string;
  }>;
  accountStatus: 'Active' | 'On Hold' | 'Archived' | 'Past Client';
  accountManagerId: ObjectId;     // Ref -> employees._id
  totalLifetimeValueMinor: number; // Running total of paid invoice amounts (minor units)
  currency: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

---

### 2.5 Sales Pipeline & Dealing Timeline

#### A. `deals`
Sales opportunity and commercial negotiation tracking.
```typescript
interface DealSchema {
  _id: ObjectId;
  dealCode: string;               // e.g. "DEAL-2026-0042"
  dealName: string;               // e.g. "Acme Corp — Custom CRM Platform"
  leadId: ObjectId;               // Ref -> leads._id
  clientId?: ObjectId;            // Ref -> clients._id (If existing client or post-win)
  dealOwnerId: ObjectId;          // Ref -> employees._id
  stage: 'Discovery' | 'Scoping' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost';
  dealValueMinor: number;         // 64-bit integer in minor currency units
  currency: string;               // e.g. "USD"
  probabilityPercentage: number;  // 0 - 100
  expectedCloseDate: Date;
  actualCloseDate?: Date;
  negotiationNotes?: string;
  currentQuotationId?: ObjectId;  // Ref -> quotations._id
  wonReason?: string;
  lossReason?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `deal_activities` (Dealing Timeline Events)
Chronological, append-only record of every stage progression, pricing concession, and negotiation event.
```typescript
interface DealActivitySchema {
  _id: ObjectId;
  dealId: ObjectId;               // Ref -> deals._id
  actorId: ObjectId;              // Ref -> users._id
  eventType: 'Stage Changed' | 'Deal Value Revised' | 'Quotation Issued' | 'Negotiation Log' | 'Close Decision';
  previousStage?: string;
  newStage?: string;
  previousValueMinor?: number;
  newValueMinor?: number;
  notes: string;
  timestamp: Date;
}
```

---

### 2.6 Team Management, Tasks & Scheduling

#### A. `tasks` (Unified Task Model)
Unified across general team duties, lead follow-ups, and project milestone deliverables.
```typescript
interface TaskSchema {
  _id: ObjectId;
  taskCode: string;               // e.g. "TSK-0841"
  title: string;
  description?: string;
  creatorId: ObjectId;            // Ref -> users._id
  assignedToId: ObjectId;         // Ref -> employees._id
  entityType?: 'Lead' | 'Deal' | 'Client' | 'Project' | 'General';
  entityId?: ObjectId;            // Polymorphic ref to linked record
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'To Do' | 'In Progress' | 'Under Review' | 'Completed';
  dueDate: Date;
  completedAt?: Date;
  estimatedHours?: number;
  progressPercentage: number;     // 0 - 100
  tags?: string[];
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `task_comments`
```typescript
interface TaskCommentSchema {
  _id: ObjectId;
  taskId: ObjectId;               // Ref -> tasks._id
  authorId: ObjectId;             // Ref -> users._id
  comment: string;
  attachments?: Array<{
    fileName: string;
    fileUrl: string;              // Signed/internal key
  }>;
  createdAt: Date;
}
```

#### C. `calendar_events`
```typescript
interface CalendarEventSchema {
  _id: ObjectId;
  title: string;
  description?: string;
  eventType: 'Meeting' | 'Client Follow-up' | 'Project Milestone' | 'Internal Reminder';
  startTime: Date;
  endTime: Date;
  isAllDay: boolean;
  organizerId: ObjectId;          // Ref -> users._id
  participantIds: ObjectId[];     // Array of users._id / employees._id
  entityType?: 'Lead' | 'Deal' | 'Client' | 'Project' | 'Task';
  entityId?: ObjectId;
  meetingLink?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

#### D. `notifications`
```typescript
interface NotificationSchema {
  _id: ObjectId;
  recipientId: ObjectId;          // Ref -> users._id
  title: string;
  message: string;
  type: 'Task Assigned' | 'Lead Update Due' | 'Chat Mention' | 'Invoice Paid' | 'Deal Won' | 'System';
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;                // TTL indexed for 30-day retention
}
```

---

### 2.7 Project Management

#### A. `projects`
Governs delivery commitments originating from closed-won deals.
```typescript
interface ProjectSchema {
  _id: ObjectId;
  projectCode: string;            // e.g. "PRJ-2026-003"
  title: string;
  description?: string;
  clientId: ObjectId;             // Ref -> clients._id
  originatingDealId?: ObjectId;   // Ref -> deals._id
  projectManagerId: ObjectId;     // Ref -> employees._id
  status: 'Planning' | 'Active' | 'Under Review' | 'Completed' | 'On Hold';
  startDate: Date;
  targetDeliveryDate: Date;
  actualCompletionDate?: Date;
  budgetMinor: number;            // Total contract value in minor units
  currency: string;
  chatConversationId?: ObjectId;  // Ref -> conversations._id (Linked project room)
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `project_members` & `project_milestones`
```typescript
interface ProjectMemberSchema {
  _id: ObjectId;
  projectId: ObjectId;            // Ref -> projects._id
  employeeId: ObjectId;           // Ref -> employees._id
  projectRole: 'Project Manager' | 'Tech Lead' | 'Full Stack Developer' | 'UI/UX Designer' | 'QA Engineer';
  allocatedHoursPerWeek: number;
  assignedAt: Date;
}

interface ProjectMilestoneSchema {
  _id: ObjectId;
  projectId: ObjectId;            // Ref -> projects._id
  milestoneName: string;          // e.g. "Phase 1: Architecture & Auth"
  description?: string;
  dueDate: Date;
  status: 'Pending' | 'In Progress' | 'In Review' | 'Approved' | 'Completed';
  completionPercentage: number;   // 0 - 100
  deliverableItems: Array<{
    title: string;
    isCompleted: boolean;
    completedAt?: Date;
  }>;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

---

### 2.8 Internal Chat (Mandatory Core Module)

#### A. `conversations`
```typescript
interface ConversationSchema {
  _id: ObjectId;
  type: 'Direct' | 'Team' | 'Project';
  name?: string;                  // Required for Team & Project channels
  projectId?: ObjectId;           // Ref -> projects._id (if type === 'Project')
  teamId?: ObjectId;              // Ref -> teams._id (if type === 'Team')
  creatorId: ObjectId;            // Ref -> users._id
  lastMessageAt?: Date;
  lastMessagePreview?: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `conversation_members`
Controls conversation visibility strictly by membership.
```typescript
interface ConversationMemberSchema {
  _id: ObjectId;
  conversationId: ObjectId;       // Ref -> conversations._id
  userId: ObjectId;               // Ref -> users._id
  memberRole: 'Admin' | 'Member';
  joinedAt: Date;
  lastReadMessageId?: ObjectId;   // Ref -> messages._id
  lastReadAt?: Date;
  unreadCount: number;
  isMuted: boolean;
}
```

#### C. `messages` & `message_receipts`
```typescript
interface MessageSchema {
  _id: ObjectId;
  conversationId: ObjectId;       // Ref -> conversations._id
  senderId: ObjectId;             // Ref -> users._id
  content: string;
  messageType: 'Text' | 'Attachment' | 'System Notification';
  attachments?: Array<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    storageObjectKey: string;     // Stored in private bucket
  }>;
  replyToMessageId?: ObjectId;    // Self-ref -> messages._id
  isEdited: boolean;
  isDeleted: boolean;             // Soft delete for chat
  createdAt: Date;
  updatedAt: Date;
}

interface MessageReceiptSchema {
  _id: ObjectId;
  messageId: ObjectId;            // Ref -> messages._id
  conversationId: ObjectId;       // Ref -> conversations._id
  userId: ObjectId;               // Ref -> users._id
  status: 'Delivered' | 'Read';
  readAt?: Date;
}
```

---

### 2.9 Quotations, Invoices & Payments

#### A. Embedded Line Item Definition
Used within both `quotations` and `invoices` to avoid unnecessary table joins for items whose lifecycle is strictly bound to their parent document:
```typescript
interface CommercialLineItem {
  itemId: string;                 // UUID/random id for frontend keying
  serviceName: string;            // e.g. "Full Stack Next.js Development"
  description?: string;
  quantity: number;               // e.g. 80 (hours) or 1 (fixed scope)
  unitPriceMinor: number;         // Minor units (e.g. 5000 = $50.00/hr)
  discountMinor: number;          // Line item discount in minor units
  taxRateBasisPoints: number;     // e.g. 1800 basis points = 18.00% tax
  taxAmountMinor: number;         // Computed line tax in minor units
  subtotalMinor: number;          // (quantity * unitPriceMinor) - discountMinor
  totalMinor: number;             // subtotalMinor + taxAmountMinor
}
```

#### B. `quotations`
```typescript
interface QuotationSchema {
  _id: ObjectId;
  quotationNumber: string;        // Unique, e.g. "QUO-2026-0089"
  version: number;                // Increments on revision (e.g. 1, 2)
  clientId: ObjectId;             // Ref -> clients._id
  dealId?: ObjectId;              // Ref -> deals._id
  preparedBy: ObjectId;           // Ref -> users._id
  currency: string;               // ISO 4217 (e.g. "USD")
  items: CommercialLineItem[];    // Embedded line items
  subtotalMinor: number;          // Total before taxes and document discounts
  discountMinor: number;          // Total document discount
  taxMinor: number;               // Total tax sum
  totalMinor: number;             // Final payable sum
  status: 'Draft' | 'Sent' | 'Approved' | 'Rejected' | 'Converted to Invoice' | 'Expired';
  validUntil: Date;
  termsAndConditions?: string;
  convertedInvoiceId?: ObjectId;  // Ref -> invoices._id
  pdfStorageKey?: string;         // Generated PDF stored in private storage
  createdAt: Date;
  updatedAt: Date;
}
```

#### C. `invoices`
```typescript
interface InvoiceSchema {
  _id: ObjectId;
  invoiceNumber: string;          // Unique sequential tax code, e.g. "INV-2026-0042"
  originatingQuotationId?: ObjectId; // Ref -> quotations._id (Enforces strict 1-to-1 conversion via unique sparse index)
  clientId: ObjectId;             // Ref -> clients._id
  dealId?: ObjectId;              // Ref -> deals._id
  projectId?: ObjectId;           // Ref -> projects._id
  currency: string;               // ISO 4217
  items: CommercialLineItem[];    // Embedded items
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;             // Total invoice value
  amountPaidMinor: number;        // Running sum of verified payments
  amountDueMinor: number;         // totalMinor - amountPaidMinor
  status: 'Draft' | 'Sent' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Voided';
  issueDate: Date;
  dueDate: Date;
  pdfStorageKey?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### D. `payments`
```typescript
interface PaymentSchema {
  _id: ObjectId;
  paymentReceiptNumber: string;   // Unique, e.g. "REC-2026-0019"
  invoiceId: ObjectId;            // Ref -> invoices._id
  clientId: ObjectId;             // Ref -> clients._id
  amountMinor: number;            // Amount received in minor units
  currency: string;
  paymentMethod: 'Bank Wire / ACH' | 'Credit Card' | 'Stripe' | 'Cheque' | 'Other';
  transactionReference: string;   // Bank UTR or payment gateway txn id
  paymentDate: Date;
  recordedBy: ObjectId;           // Ref -> users._id (Finance staff)
  notes?: string;
  createdAt: Date;
}
```

---

### 2.10 Employee Documents (Confidential Vault)

#### `employee_documents`
Metadata records tracking files stored strictly in private object storage.
```typescript
interface EmployeeDocumentSchema {
  _id: ObjectId;
  employeeId: ObjectId;           // Ref -> employees._id
  documentType: 'Identification' | 'Employment Contract' | 'Offer Letter' | 'Tax Certificate' | 'Degree / Diploma' | 'NDA';
  originalFileName: string;
  storageObjectKey: string;       // Private S3/MinIO bucket key (Never a public URL)
  fileSizeBytes: number;
  mimeType: string;
  sha256Checksum: string;         // File integrity verification
  uploadedBy: ObjectId;           // Ref -> users._id
  accessClassification: 'Strictly Confidential (HR & Admin)' | 'Employee Accessible';
  status: 'Active' | 'Pending Verification' | 'Archived';
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

---

### 2.11 Resume Database (Mandatory Core Module)

#### A. `candidates`
Searchable applicant talent bank.
```typescript
interface CandidateSchema {
  _id: ObjectId;
  candidateCode: string;          // e.g. "CAN-2026-0158"
  fullName: string;
  email: string;                  // Raw email
  emailNormalized: string;        // Indexed & unique
  phone: string;
  phoneNormalized: string;        // E.164 formatted
  targetJobTitle: string;         // e.g. "Senior React Developer", "Sales Executive"
  skills: string[];               // e.g. ["React", "TypeScript", "Node.js", "Docker"]
  experienceYears: number;        // e.g. 4.5
  currentLocation: {
    city?: string;
    state?: string;
    country: string;
  };
  currentCompany?: string;
  noticePeriodDays?: number;
  expectedSalaryMinor?: number;   // Minor units
  currency?: string;
  status: 'Applied' | 'Screening' | 'Technical Interview' | 'HR Round' | 'Offer Extended' | 'Hired' | 'Rejected' | 'Archived';
  source: 'LinkedIn' | 'Career Portal' | 'Referral' | 'Recruitment Agency' | 'Direct Email';
  resumeDocumentId?: ObjectId;    // Ref -> candidate_documents._id
  notes?: string;
  hiredEmployeeId?: ObjectId;     // Ref -> employees._id (Populated if candidate is converted to employee)
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### B. `candidate_documents` (Resume & Portfolio Files)
```typescript
interface CandidateDocumentSchema {
  _id: ObjectId;
  candidateId: ObjectId;          // Ref -> candidates._id
  documentType: 'Resume / CV' | 'Portfolio' | 'Reference Letter' | 'Assessment';
  originalFileName: string;
  storageObjectKey: string;       // Private bucket key
  fileSizeBytes: number;
  mimeType: string;
  extractedTextStatus: 'Pending' | 'Completed' | 'Failed' | 'Not Supported';
  parsedKeywords?: string[];      // Future automated parsing support
  uploadDate: Date;
}
```

#### C. `recruitment_activities`
```typescript
interface RecruitmentActivitySchema {
  _id: ObjectId;
  candidateId: ObjectId;          // Ref -> candidates._id
  interviewerId: ObjectId;        // Ref -> employees._id
  roundName: string;              // e.g. "System Design & Coding"
  ratingScore: number;            // 1 to 5
  feedbackNotes: string;
  recommendation: 'Strong Yes' | 'Yes' | 'Neutral' | 'No' | 'Strong No';
  scheduledDate: Date;
  conductedAt?: Date;
  createdAt: Date;
}
```

---

### 2.12 Reports & Analytics Strategy

To prevent database bloat, operational metrics are computed directly using optimized MongoDB Aggregation Pipelines:
- **Real-Time Operational Queries:**
  - Lead conversion rates: computed from `leads` grouped by `status` and `createdAt`.
  - Daily team updates compliance: queried from `daily_update_tracking` joined with active sales employees.
  - Outstanding receivables: calculated by summing `invoices.amountDueMinor` where `status` in `['Sent', 'Partially Paid', 'Overdue']`.
- **Cached Daily Analytics Snapshot (`reporting_daily_snapshots`):**
  For expensive multi-year historical reports, a lightweight nightly job stores daily summary documents:
```typescript
interface ReportingDailySnapshotSchema {
  _id: ObjectId;
  snapshotDate: string;           // Formatted "YYYY-MM-DD"
  totalActiveLeads: number;
  newLeadsCount: number;
  dealsWonCount: number;
  dealsLostCount: number;
  totalRevenueRealizedMinor: number;
  totalOutstandingReceivablesMinor: number;
  activeProjectsCount: number;
  tasksCompletedTodayCount: number;
  createdAt: Date;
}
```
