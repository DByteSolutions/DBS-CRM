# Entity Relationship Architecture & Diagrams

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.3)

---

## 1. System-Wide Entity Relationship Diagram

The following Mermaid diagram illustrates the relationships connecting all 13 mandatory CRM modules:

```mermaid
erDiagram
    USERS ||--|| EMPLOYEES : "identifies (1:1)"
    USERS ||--o{ SESSIONS : "authenticates"
    USERS ||--o{ AUDIT_LOGS : "acts_in"
    
    EMPLOYEES ||--o{ EMP_CONFIDENTIAL : "has_private_hr_record (1:1)"
    EMPLOYEES ||--o{ EMP_DOCUMENTS : "owns"
    EMPLOYEES ||--o{ TEAM_MEMBERSHIPS : "belongs_to"
    TEAMS ||--o{ TEAM_MEMBERSHIPS : "contains"
    
    EMPLOYEES ||--o{ PROSPECTS : "collects"
    PROSPECTS |o--o| LEADS : "promotes_to (0..1:1)"
    
    EMPLOYEES ||--o{ LEADS : "assigned_owner"
    LEADS ||--o{ LEAD_ACTIVITIES : "logs_history"
    LEADS |o--o| DEALS : "spawns (0..1:1)"
    
    EMPLOYEES ||--o{ DEALS : "manages"
    DEALS ||--o{ DEAL_ACTIVITIES : "timeline_events"
    DEALS ||--o| CLIENTS : "converts_to_client (on won)"
    DEALS ||--o| PROJECTS : "originates_project (on won)"
    
    CLIENTS ||--o{ PROJECTS : "commissions"
    CLIENTS ||--o{ QUOTATIONS : "receives"
    CLIENTS ||--o{ INVOICES : "billed_by"
    
    QUOTATIONS ||--o| INVOICES : "converts_to (0..1:1)"
    INVOICES ||--o{ PAYMENTS : "reconciles"
    
    PROJECTS ||--o{ PROJECT_MEMBERS : "allocates"
    EMPLOYEES ||--o{ PROJECT_MEMBERS : "serves_as"
    PROJECTS ||--o{ PROJECT_MILESTONES : "tracks"
    PROJECTS ||--o| CONVERSATIONS : "provisions_channel"
    
    EMPLOYEES ||--o{ TASKS : "assigned_to"
    PROJECTS ||--o{ TASKS : "delivers"
    TASKS ||--o{ TASK_COMMENTS : "discusses"
    
    CONVERSATIONS ||--|{ CONVERSATION_MEMBERS : "contains"
    USERS ||--o{ CONVERSATION_MEMBERS : "participates_in"
    CONVERSATIONS ||--o{ MESSAGES : "hosts"
    USERS ||--o{ MESSAGES : "authors"
    MESSAGES ||--o{ MESSAGE_RECEIPTS : "tracks_read_state"
    
    CANDIDATES ||--|{ CANDIDATE_DOCUMENTS : "attaches_resumes"
    CANDIDATES ||--o{ RECRUITMENT_ACTIVITIES : "interviews"
    CANDIDATES |o--o| EMPLOYEES : "hired_as (0..1:1)"
```

---

## 2. Granular Domain Relationship Breakdown

### 2.1 Users, Identity & Confidential HR Separation
- **`users` ↔ `employees` (1:1):** Every employee record links to exactly one user account (`users._id`). This separates system authentication (email, password hash, session locks) from organizational metadata (department, designation, reporting manager).
- **`employees` ↔ `employee_confidential` (1:1 strictly segregated):** Sensitive HR details (base salary, statutory tax IDs, banking information, disciplinary notes) are stored in a dedicated collection. Non-HR API routes never join or project this collection.
- **`employees` ↔ `employee_documents` (1:N):** An employee owns multiple uploaded documents (NDAs, passport/identity proofs, offer letters) stored in private object storage.

### 2.2 Prospect-to-Lead-to-Deal-to-Client Pipeline
```
[ prospects ] ──(1-click promote)──> [ leads ] ──(negotiate)──> [ deals ] ──(closed-won)──> [ clients ] & [ projects ]
```
1. **`prospects` → `leads` (1:1 optional):** A prospect in Data Collection starts independent. Upon qualification, a single `leads` document is created referencing `originatingProspectId`. The prospect's `verificationStatus` becomes `Converted to Lead` and stores `convertedLeadId`.
2. **`leads` → `deals` (1:1 optional):** When a lead advances to active commercial proposal, a deal is instantiated. The lead references `dealId` and the deal references `leadId`.
3. **`deals` → `clients` (N:1) & `deals` → `projects` (1:1):**
   - When a Deal reaches `Closed Won`, if the company is new, a `clients` record is created. If the client already exists, the deal binds to the existing `clientId`.
   - Simultaneously, an active `projects` document is created with `originatingDealId` referencing the deal, and `clientId` referencing the client.

### 2.3 Quotation-to-Invoice-to-Payment Lifecycle
```
[ quotations ] ──(acceptance)──> [ invoices ] ──(bank receipt)──> [ payments ]
```
- **`clients` ↔ `quotations` (1:N):** A client may receive multiple quotations across deals and contract renewals.
- **`deals` ↔ `quotations` (1:N):** Multiple quote revisions (`version: 1`, `version: 2`) can be tied to a single deal. The deal points to `currentQuotationId`.
- **`quotations` → `invoices` (1:1):** Upon approval, a quotation converts into an official invoice (`originatingQuotationId`). Line items and pricing are copied idempotently.
- **`invoices` ↔ `payments` (1:N):** An invoice can receive multiple partial payments. Each payment record updates `amountPaidMinor` and recalculates `amountDueMinor` atomically.

### 2.4 Internal Chat Entity Boundaries
- **`conversations` ↔ `conversation_members` (1:N) & `users` ↔ `conversation_members` (1:N):** Many-to-many relationship mediated by `conversation_members`. 
- **Privacy Enforcement:** Users can only query messages from conversations where an active `conversation_members` document exists for their `userId`.
- **Project Linking:** For `Project` type conversations, `projectId` links directly to `projects._id`, allowing project team members to be synchronized automatically.

### 2.5 Recruitment & Talent Bank
- **`candidates` ↔ `candidate_documents` (1:N):** A candidate applicant can have multiple files (original PDF resume, portfolio, cover letter).
- **`candidates` ↔ `recruitment_activities` (1:N):** Chronological interview scorecards and interviewer feedback.
- **`candidates` → `employees` (0..1:1):** Upon being marked `Hired`, an onboarding workflow provisions an employee profile with `candidates.hiredEmployeeId` linking the talent history.

---

## 3. Structural Decision: Embedded vs. Referenced Documents

| Data Structure | Implementation Pattern | Architectural Justification |
|---|:---:|---|
| **Commercial Line Items** | **Embedded Subdocuments** | Line items (unit price, hours, tax rate) have no independent lifecycle outside their parent Quote/Invoice. Embedding ensures transactional atomicity and historical price snapshotting. |
| **Project Deliverables** | **Embedded Subdocuments** | Deliverable checklist items are intrinsic to a milestone and are always queried and updated with the milestone. |
| **Daily Lead Activities** | **Referenced Collection** (`lead_activities`) | Lead interactions grow continuously over months. Embedding would risk exceeding the 16MB document boundary and degrade query performance. |
| **Dealing Timeline** | **Referenced Collection** (`deal_activities`) | High-frequency audit events and stage changes requiring independent pagination and sorting. |
| **Chat Messages** | **Referenced Collection** (`messages`) | Channels contain thousands of messages; referencing allows efficient cursor-based pagination. |
| **Candidate Documents** | **Referenced Collection** (`candidate_documents`) | File metadata and text extraction results are managed independently from high-volume candidate profile searches. |
