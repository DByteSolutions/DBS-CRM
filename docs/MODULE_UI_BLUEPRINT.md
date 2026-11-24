# Module UI Blueprint & Screen Specifications

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.5)

---

## Overview

This document formalizes the screen layouts, interactive components, primary actions, and acceptance criteria for all **13 mandatory CRM functional areas**, ensuring ready execution in Phase 2.

---

## 1. Dashboard (`/dashboard`)

- **Target Audience:** All 6 roles (adaptive role-based layout).
- **Page Header:** *"CRM Operational Dashboard"* with personalized welcome banner and quick-action shortcuts.
- **Layout Architecture:**
  - *Top Row:* 4 Metric Counter Cards (Active Leads, Deal Pipeline Value, Ongoing Projects, Tasks Due Today).
  - *Middle Grid (2 columns on desktop):*
    - Left (60%): Interactive Sales/Project Velocity Chart and personalized **"My Action Items"** priority list.
    - Right (40%): **Daily Team Updates Feed** showing recent call outcomes and meeting logs across sales reps.
  - *Bottom Row:* Recent Client Inquiries & Upcoming Calendar Agendas.
- **Primary Actions:** `+ Add Lead`, `+ New Task`, `Log Daily Update`.

---

## 2. Lead Management (`/leads` & `/leads/[id]`)

### Index View (`/leads`)
- **Page Header:** *"Lead Management"* with tab filters: `All Leads`, `Assigned to Me`, `Unassigned Pool`, `Follow-up Due Today`.
- **Primary Action:** `+ Add Lead` (opens responsive slide-over drawer).
- **Main Content:** Tabular list showing Lead Code, Company Name, Contact Person, Source, Lead Status Badge, Priority, Lead Owner Avatar, and Next Follow-up Date.
- **Row Actions:** 1-click status switcher, **Quick Log Daily Update** button.

### Detail View (`/leads/[id]`)
- **Two-Column Layout:**
  - *Left Column (35%):* Prospect profile card, company background, contact phone/email, deal link, and status dropdown.
  - *Right Column (65%):* **Daily Team Updates & Timeline Feed**. An interactive form at the top allowing the rep to input call outcome, detailed notes, and scheduled next follow-up date with 1 click.

---

## 3. Data Collection (`/data-collection` & `/data-collection/[id]`) — Mandatory Core

### Index View (`/data-collection`)
- **Badge:** `Core Intake`
- **Page Header:** *"Data Collection"* with explanation banner: *"Raw Prospect Intake & Qualification Staging"*.
- **Primary Action:** `+ Add Raw Prospect` / `Import CSV`.
- **Main Content:** Staging table displaying Prospect Code, Company, Website, Contact Name, Verification Status (`Under Review`, `Verified`, `Potential Duplicate`), and Ingestion Date.
- **Key Action:** **Promote to Lead** button on verified rows. Prompts a lightweight assignment modal and immediately generates a lead without re-entering data.

---

## 4. Client Management (`/clients` & `/clients/[id]`)

### Index View (`/clients`)
- **Page Header:** *"Client Accounts"* with filters by Account Status (`Active`, `On Hold`, `Archived`) and Account Manager.
- **Main Content:** Searchable table with Client Code, Company Name, Industry, Primary Contact, Active Project Count, Lifetime Value (formatted currency), and Account Status Badge.

### Detail View (`/clients/[id]`)
- **Consolidated Tabs:**
  - Tab 1: `Account Overview & Contacts`
  - Tab 2: `Active Projects` (links directly to project workspaces)
  - Tab 3: `Deals & Contracts`
  - Tab 4: `Billing & Invoices` (shows paid, outstanding, and overdue invoices)

---

## 5. Sales Pipeline & Dealing Timeline (`/deals` & `/deals/[id]`)

### Index View (`/deals`)
- **View Toggle:** Interactive Kanban Board ⟷ Tabular View.
- **Kanban Columns:** `Discovery` → `Scoping` → `Proposal` → `Negotiation` → `Closed Won` / `Closed Lost`.
- **Deal Card Anatomy:** Deal Title, Client Name, Expected Value, Probability Gauge, Days in Stage, Deal Owner Avatar.
- **Stage Progression:** Dragging a deal to `Closed Won` automatically triggers a modal: *"Deal Won! Create Client & Delivery Project?"*.

### Detail View (`/deals/[id]`)
- **Dealing Timeline:** Chronological feed recording stage shifts, pricing discussions, and quotation revisions with date stamps and author attribution.

---

## 6. Team Management (`/team` & `/team/[id]`)

### Index View (`/team`)
- **Page Header:** *"Company Team Directory"*.
- **Filters:** Department selector (`Engineering`, `Sales`, `Operations`, `HR`, `Finance`).
- **Main Content:** Clean card grid showing employee photo/avatar, Full Name, Designation, Department, Active Project Allocation, and a direct `Message` shortcut button to initiate an internal chat.

---

## 7. Tasks, Follow-ups & Scheduling (`/tasks`, `/tasks/[id]`, `/calendar`)

### Tasks View (`/tasks`)
- **View Toggle:** `My Tasks` vs `Team Board`.
- **List / Kanban Columns:** `To Do`, `In Progress`, `Under Review`, `Completed`.
- **Task Row:** Checkbox (1-click completion), Title, Linked Entity Badge (Lead/Deal/Project), Due Date (red badge if overdue), Priority Indicator, Assignee Avatar.

### Calendar View (`/calendar`)
- **Month, Week, and Agenda Views:** Color-coded event blocks showing client follow-ups, scheduled project milestones, and company events.

---

## 8. Quotations & Invoices (`/admin/quotations`, `/admin/invoices`, `/admin/finance`)

### Quotations Screen
- **Builder Modal:** Line item grid with auto-calculating subtotals, discounts, tax rates, and total payable in integer minor currency units.
- **1-Click Conversion:** Approved quotations feature a prominent **Convert to Invoice** button.

### Invoices Screen
- **Tabular Ledger:** Sequential Tax Invoice number, Client, Issue Date, Due Date, Total Amount, Amount Paid, Amount Due, Status (`Sent`, `Partially Paid`, `Paid`, `Overdue`).
- **Payment Recorder:** Slide-over modal to record bank wire receipts and update outstanding balances atomically.

---

## 9. Reports & Analytics (`/reports`)

- **Clean Business Metrics (No Chart Clutter):**
  - Section 1: Sales Conversion Funnel (Prospects → Leads → Deals → Won Clients).
  - Section 2: Team Task Completion Rates and Overdue Follow-ups.
  - Section 3: Monthly Revenue Realization & Accounts Receivable Aging.
  - Section 4: Export to CSV and Branded PDF.

---

## 10. Super Admin Governance (`/admin`, `/admin/permissions`, `/admin/settings`)

- **Admin Dashboard:** System health gauges, active user session count, recent security audit entries.
- **Permissions Editor:** Interactive RBAC matrix with clear indicators.
- **Settings:** Company legal name, currency defaults, and operational working hours.

---

## 11. Internal Chat (`/chat` & `/chat/[conversationId]`) — Mandatory Core

- **Familiar Chat Architecture:**
  - *Left Sidebar (25%):* Search bar, `Direct Messages` list (with online presence dots), and `Project Rooms` list.
  - *Chat Canvas (75%):* Header with conversation title/participants, scrollable message history with auto-scroll to bottom, date separators, and bottom message composer with attachment paperclip and emoji shortcuts.
- **Privacy Notice:** Direct messages feature a subtle lock icon: *"Private conversation between you and [User]"*.

---

## 12. Employee HR Records & Documents (`/admin/employees`, `/admin/documents`)

- **Confidential HR Roster:** Restrictive view displaying compensation bands, statutory tax numbers, and contract status.
- **Documents Vault:** Categorized private document list with time-limited (15-min) secure preview links.

---

## 13. Resume Database (`/admin/resumes` & `/admin/resumes/[id]`) — Mandatory Core

- **Search-First Talent Pool:**
  - Top Search Bar: Instant filtering by Target Job Title (e.g. *“React Developer”*), Skills (e.g. *“TypeScript”*), and Experience Years.
  - Candidate Cards: Candidate Name, Current Role, Experience, Location, Status Badge (`Applied`, `Interview`, `Hired`), and **View CV** button.
- **Detail View:** Candidate interview scorecard, feedback notes, and 1-click **Convert to Employee** button upon hiring.
