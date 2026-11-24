# Data Lifecycle, State Machines & Business Workflows

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.3)

---

## 1. Domain State Machines & Lifecycles

---

### 1.1 Prospect Lifecycle (`prospects`)

The prospect entity functions as an intake buffer preventing unverified data from polluting the primary sales pipeline:

```
[ Collected ] ──> [ Under Review ] ──> [ Verified ] ──(1-Click Promote)──> [ Converted to Lead ]
       │                 │                    │
       ├──> [ Duplicate ]├──> [ Rejected ]    └──> [ Archived ]
```

| State | Definition | Permitted Next States | Authorized Roles |
|---|---|---|---|
| **Collected** | Raw entry ingested via web form, CSV import, or manual harvesting. | `Under Review`, `Duplicate` | All Staff |
| **Under Review** | Sales / Ops reviewing contact person details, email syntax, and deduplication score. | `Verified`, `Duplicate`, `Rejected` | `EMPLOYEE`, `SALES_MANAGER`, `SUPER_ADMIN` |
| **Verified** | Validated company domain and contact details ready for promotion. | `Converted to Lead`, `Rejected` | `EMPLOYEE`, `SALES_MANAGER`, `SUPER_ADMIN` |
| **Duplicate** | Flagged by automated deduplication hash as already existing in Leads or Clients. | `Archived`, `Under Review` (override) | `SALES_MANAGER`, `SUPER_ADMIN` |
| **Rejected** | Not a valid business prospect or out-of-scope inquiry. | `Archived` | `SALES_MANAGER`, `SUPER_ADMIN` |
| **Converted to Lead** | Terminal state for staging: promoted into `leads`. Immutable reference stored. | Terminal | `EMPLOYEE`, `SALES_MANAGER`, `SUPER_ADMIN` |
| **Archived** | Retained for audit and duplicate-detection suppression. | Terminal | `SUPER_ADMIN` |

---

### 1.2 Lead vs. Deal State Separation (Preventing Contradictory State Machines)

To avoid confusing overlapping states, **Lead statuses** govern *contact qualification*, while **Deal stages** govern *commercial negotiation*:

- **Lead Lifecycle (`leads`):**
  `New` → `Contacted` → `Qualified` → `Proposal / Negotiating` → `Won` / `Lost`
  *Note:* When a lead reaches `Qualified` and a deal is initiated, the lead's status is automatically synced to reflect active deal progression (`Proposal / Negotiating` then `Won` or `Lost`).
- **Deal Pipeline Stages (`deals`):**
  `Discovery` → `Scoping` → `Proposal` → `Negotiation` → `Closed Won` / `Closed Lost`

---

### 1.3 Deal-to-Client & Project Conversion Workflow

When a Deal reaches `Closed Won`, a multi-document MongoDB transaction performs an atomic conversion:

```mermaid
sequenceDiagram
    autonumber
    actor Sales as Sales Manager / Super Admin
    participant Deal as deals collection
    participant Client as clients collection
    participant Project as projects collection
    participant Chat as conversations collection
    participant Audit as audit_logs collection

    Sales->>Deal: Mark Deal as Closed-Won
    activate Deal
    Note over Deal,Audit: Start MongoDB Multi-Document ACID Transaction
    Deal->>Deal: Update stage to "Closed Won", set actualCloseDate
    alt Client does not exist
        Deal->>Client: Insert new Client record (companyName, taxId, billingAddress)
    else Client already exists
        Deal->>Client: Update lifetime value & link dealId
    end
    Deal->>Project: Insert active Project (title, budget, targetDeliveryDate)
    Deal->>Chat: Provision Project Chat Channel & add project team members
    Deal->>Audit: Commit audit log (DEAL_CLOSED_WON, entity links)
    Note over Deal,Audit: Commit Transaction
    deactivate Deal
    Deal-->>Sales: Return 200 OK with Client and Project IDs
```

#### Idempotency & Failure Strategy:
- **Idempotency Key:** `dealId` serves as the idempotency anchor. If the conversion endpoint is triggered multiple times (e.g. double-click or network retry), the system checks `projects.findOne({ originatingDealId: dealId })`. If already present, it returns the existing project without creating duplicate records.
- **Rollback:** If any document creation fails (e.g. validation error in Project), the MongoDB transaction aborts completely, leaving the Deal in its previous state with zero orphaned records.

---

### 1.4 Quotation-to-Invoice Conversion Workflow

```
[ Quotation: Draft ] ──> [ Quotation: Sent ] ──> [ Quotation: Approved ]
                                                         │
                                               (Convert to Invoice)
                                                         ▼
                                            [ Invoice: Sent / Unpaid ]
                                                         │
                                               (Payments Received)
                                                         ▼
                                            [ Invoice: Partially Paid ]
                                                         │
                                                         ▼
                                            [ Invoice: Paid (Terminal) ]
```

1. **Validation Pre-condition:** A quotation can only be converted if `status === 'Approved'` and `convertedInvoiceId === null`.
2. **Snapshotting:** All line items, itemized taxes, and agreed discounts are copied from the quotation into the new invoice document. Future edits to quotation templates never mutate issued tax invoices.
3. **Numbering:** The sequential tax invoice number (`INV-YYYY-XXXX`) is allocated atomically using a counter document or atomic sequence generator.
4. **Quotation Update:** `quotation.status` transitions to `Converted to Invoice` and stores `convertedInvoiceId`.

---

### 1.5 Task Lifecycle (`tasks`)

```
[ To Do ] ──> [ In Progress ] ──> [ Under Review ] ──> [ Completed ]
```
- **Quick Status Changes:** Employees can change task status directly from list rows or Kanban drag-and-drop.
- **Completion Audit:** Transition to `Completed` sets `completedAt: new Date()` and `progressPercentage: 100`.

---

### 1.6 Candidate / Resume Lifecycle (`candidates`)

```
[ Applied ] ──> [ Screening ] ──> [ Technical Interview ] ──> [ HR Round ] ──> [ Offer Extended ] ──> [ Hired ]
     │                 │                     │                      │                    │
     └──> [ Rejected ] ┴─────────────────────┴──────────────────────┴────────────────────┴───> [ Archived ]
```
- **Hiring Transition:** Marking a candidate `Hired` unlocks a one-click **Provision Employee Profile** button, migrating candidate details into `employees` without requiring manual re-typing.

---

## 2. Daily Lead Updates Compliance Logic

To ensure sales reps complete their required daily outreach updates:
1. **Configurable Timezone & Cutoff:** System configuration defines the company business timezone (e.g. `Asia/Kolkata` or `America/New_York`) and daily cutoff time (e.g. `18:30` / 6:30 PM).
2. **Evaluation Query:** At the end of each business day, a scheduled cron checks all employees with role `EMPLOYEE` or `SALES_MANAGER` who have at least one active lead:
   ```javascript
   // Pseudo-query for pending daily updates
   const pendingEmployees = await employees.find({
     department: "Sales",
     employmentStatus: "Active",
     _id: { $nin: submittedEmployeeIdsForToday }
   });
   ```
3. **Escalation & Dashboard Notice:** Employees who have not submitted updates are flagged in `daily_update_tracking` with `hasSubmittedUpdate: false`. Their dashboard displays an urgent alert, and a summary notification is dispatched to the Sales Manager.

---

## 3. Data Retention, Soft Deletion & Archival Policies

| Entity | Deletion Mode | Retention Period | Deletion Enforcement Rule |
|---|:---:|:---:|---|
| **Users & Employees** | **Soft Delete** (`isDeleted: true`) | Indefinite (Legal/Tax Audit) | Account deactivated, session invalidated, unique email freed via partial index. |
| **Prospects & Leads** | **Soft Delete** | 3 Years | Soft-deleted; conversion records preserved for attribution. |
| **Clients & Invoices** | **Soft Delete Only** | 7 Years (Statutory Requirement) | Financial tax invoices can never be permanently destroyed; status marked `Voided` or `isDeleted: true`. |
| **Internal Chat Messages** | **Soft Delete** (`isDeleted: true`) | 1 Year Active | Content cleared or marked *“Message deleted”*, receipts retained. |
| **Candidate Resumes** | **Soft Delete / Hard Purge on Request** | 2 Years / Immediate on GDPR request | When purged, both the candidate record and physical object in private storage bucket are destroyed. |
| **Sessions** | **Automatic Hard Delete** | 7 Days | MongoDB TTL index on `expiresAt` automatically evicts expired tokens. |
| **In-App Notifications** | **Automatic Hard Delete** | 30 Days | MongoDB TTL index on `createdAt` automatically cleans up old notifications. |
| **Audit Logs** | **Immutable Append-Only** | 5 Years | Write-only collection; deletion APIs are completely blocked. |
