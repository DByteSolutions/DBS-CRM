# User Experience & Frontend Journey Flows

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.2)

---

## Executive UX Principle

> **Core Requirement:** The Dream Byte Solutions CRM must remain **exceptionally intuitive, simple, and self-explanatory**, designed specifically so that employees with minimal technical familiarity can complete their tasks quickly and confidently without training hurdles or unnecessary navigation loops.

---

## 10 Mandatory Planned User Journeys

---

### Journey 1: Employee Viewing and Updating Assigned Leads

- **User Role:** `EMPLOYEE` (Sales & Operations Executive)
- **Starting Page:** `/dashboard` or `/leads`
- **Main Action:** Review assigned active leads, check today's outreach obligations, and post a daily team update.
- **Expected Sequence:**
  1. Employee signs in and sees their **My Daily Leads** widget directly on `/dashboard` or navigates to `/leads` via the left sidebar (1 click).
  2. The Leads list defaults to filtering by `Assigned to Me` with high-contrast status tags (`New`, `Contacted`, `Follow-up Due`).
  3. Employee clicks the relevant lead row, opening `/leads/[id]`.
  4. Under the **Daily Team Updates** tab on the lead detail view, the employee enters notes: *Called client, discussed enterprise tier, agreed on follow-up call on Thursday at 3 PM*.
  5. Selects next status (`Follow-up Scheduled`) and enters the scheduled date.
  6. Clicks **Save Daily Update**.
- **Result & Feedback:**
  - An instant green confirmation banner appears: *"Update logged successfully & follow-up scheduled"*.
  - The Dealing/Lead timeline updates immediately with the timestamp and author attribution.
  - A linked reminder is automatically added to the employee's `/tasks` and `/calendar` without requiring separate manual task entry.
- **Potential Confusion Points:**
  - Employee wondering if they need to create a separate task manually after logging a follow-up.
  - Uncertainty about whether manager can see the update.
- **How UI Minimizes Unnecessary Steps:**
  - Merges update logging and next follow-up scheduling into a single form.
  - Displays a visible badge: *"Visible to Sales Manager & Team"*.

---

### Journey 2: Employee Collecting Prospect Information and Converting it into a Lead

- **User Role:** `EMPLOYEE` / `SALES_MANAGER`
- **Starting Page:** `/data-collection`
- **Main Action:** Ingest raw prospect contact data and promote the qualified prospect into an active Lead.
- **Expected Sequence:**
  1. Employee navigates to `/data-collection` from the sidebar.
  2. Clicks the prominent primary button **Add Raw Prospect**.
  3. Fills in basic fields: Company Name, Contact Name, Email, Phone Number, Source (e.g. *Website Form*, *LinkedIn*, *Event*).
  4. The system runs an inline pre-check against existing records: *“No duplicates found with this email/phone”*.
  5. After initial verification, employee clicks **Promote to Lead**.
  6. A confirmation modal verifies assignment: *“Assign Lead to: [Current Employee / Team Pool]”*.
  7. Employee confirms.
- **Result & Feedback:**
  - Status updates to `Promoted to Lead` with a direct link to the new record: `View Lead #L-104`.
  - The record is now officially active in `/leads` and will not be re-harvested or duplicated.
- **Potential Confusion Points:**
  - Confusion between what constitutes a "Data Collection Entry" vs. a "Lead".
  - Fear of losing original raw notes during promotion.
- **How UI Minimizes Unnecessary Steps:**
  - Clear banner in Data Collection: *“Staging Area — Promote clean contacts to Leads with 1 click”*.
  - All raw notes, tags, and attribution automatically migrate into the new Lead profile.

---

### Journey 3: Manager Assigning a Task to an Employee

- **User Role:** `SALES_MANAGER` / `PROJECT_MANAGER`
- **Starting Page:** `/tasks` or directly from `/leads/[id]` / `/projects/[id]`
- **Main Action:** Delegate a specific action item with a priority and due date to a team member.
- **Expected Sequence:**
  1. Manager clicks **New Task** button on `/tasks` or clicks **+ Add Task** inside a Lead or Project view.
  2. Modal opens with title pre-focused: enters *“Prepare revised quotation for Acme Corp”*.
  3. Selects Assignee from a clean employee dropdown showing name, role, and current active task count (preventing overbooking).
  4. Sets Priority (`Urgent`, `High`, `Medium`, `Low`) and Due Date.
  5. Clicks **Assign Task**.
- **Result & Feedback:**
  - Task appears instantly in the task board under the assignee's name.
  - Assigned employee receives an unread notification alert in their Top Header.
- **Potential Confusion Points:**
  - Manager not knowing if employee is already overwhelmed with tasks.
- **How UI Minimizes Unnecessary Steps:**
  - The employee selector shows a capacity pill: e.g. *“Ananya G. (2 active tasks — Available)”*.
  - If opened from a Lead or Project, the task automatically binds to that entity without asking the manager to manually link IDs.

---

### Journey 4: Employee Viewing Tasks and Updating Status

- **User Role:** `EMPLOYEE`
- **Starting Page:** `/dashboard` or `/tasks`
- **Main Action:** Review assigned obligations, begin work, and mark a deliverable completed.
- **Expected Sequence:**
  1. Employee clicks `/tasks` in the sidebar or clicks on a task card directly from their Dashboard.
  2. The page opens to a clean Kanban or List view defaulting to `Assigned to Me`.
  3. Employee drags the task from `To Do` to `In Progress` or clicks the status badge on the row.
  4. When finished, clicks `Mark as Completed` or drags to `Completed`.
  5. A quick completion note prompt appears (optional): *“Uploaded revised PDF to project files”*.
- **Result & Feedback:**
  - Task card turns green with a checkmark.
  - The delegating manager's dashboard reflects the updated progress.
- **Potential Confusion Points:**
  - Overly complex task forms with 15 mandatory fields when all the employee wanted was to mark a job done.
- **How UI Minimizes Unnecessary Steps:**
  - 1-click status change directly from the list row without forcing the employee to enter the detail page.

---

### Journey 5: Employee Opening an Internal Conversation and Sending a Message

- **User Role:** `EMPLOYEE` / All Roles
- **Starting Page:** Any page via Top Header, or `/chat` via sidebar, or via `/team`
- **Main Action:** Start a direct chat or ask a question in a project channel.
- **Expected Sequence:**
  1. Employee clicks `/chat` in the sidebar (or clicks **Send Message** directly on a coworker's card in `/team`).
  2. The chat workspace opens with two simple tabs: **Direct Messages** and **Project Rooms**.
  3. Employee selects coworker *“Rohan Mehta (Project Manager)”*.
  4. Types message in the bottom composer: *“Hi Rohan, client approved the milestone 1 mockups. Can we proceed to frontend?”*
  5. Hits `Enter` or clicks the send icon.
- **Result & Feedback:**
  - Message appears instantly in the active stream with a sent indicator.
  - Recipient gets an immediate unread badge on `/chat` in their sidebar and Top Header.
- **Potential Confusion Points:**
  - Having to switch out to Slack, Teams, or external WhatsApp.
  - Losing track of which project the discussion pertains to.
- **How UI Minimizes Unnecessary Steps:**
  - Project rooms are directly linked on project pages so discussions happen with full project context.
  - No external app configuration or login required.

---

### Journey 6: Sales Manager Progressing a Deal Through Its Timeline

- **User Role:** `SALES_MANAGER`
- **Starting Page:** `/deals`
- **Main Action:** Move a negotiation through the sales pipeline and log a revised commercial term.
- **Expected Sequence:**
  1. Sales Manager navigates to `/deals`.
  2. Views the interactive Kanban board showing total pipeline value at each stage.
  3. Drags deal *“Acme Corp — Custom CRM Platform”* from `Proposal` into `Negotiation`.
  4. The **Dealing Timeline** side-panel automatically expands asking for negotiation context:
     - Enters: *“Client requested 10% volume discount for a 2-year commitment. Approved by Finance.”*
     - Updates Deal Expected Value.
  5. Clicks **Confirm Stage Progression**.
- **Result & Feedback:**
  - Deal moves to the `Negotiation` column; total pipeline stage values re-calculate automatically.
  - The milestone is permanently stamped on the deal's chronological Dealing Timeline.
- **Potential Confusion Points:**
  - Moving a deal accidentally without recording what changed.
- **How UI Minimizes Unnecessary Steps:**
  - Inline slide-over drawer captures timeline notes without navigating the user away from the Kanban board.

---

### Journey 7: Project Manager Monitoring Project Progress

- **User Role:** `PROJECT_MANAGER`
- **Starting Page:** `/projects`
- **Main Action:** Check milestone health, review deliverable deadlines, and reassign tasks.
- **Expected Sequence:**
  1. PM opens `/projects` from the sidebar.
  2. Reviews project cards with visual health indicators (`On Track` in green, `At Risk` in amber).
  3. Clicks project *“Dream Byte CRM Implementation”* (`/projects/[id]`).
  4. Views the **Milestones & Deliverables** progress bar (e.g. *“Phase 1: 100% | Phase 2: 30%”*).
  5. Notices a deliverable is delayed; clicks the task row and selects **Reassign** to allocate additional staff.
- **Result & Feedback:**
  - Progress percentages recalculate.
  - The assigned employee is notified immediately.
- **Potential Confusion Points:**
  - Unclear correlation between individual task completions and overall project milestone progress.
- **How UI Minimizes Unnecessary Steps:**
  - Deliverable checklist directly influences the overall milestone percentage bar in real time.

---

### Journey 8: Super Admin Viewing Employee Records

- **User Role:** `SUPER_ADMIN`
- **Starting Page:** `/admin`
- **Main Action:** Review confidential HR employee records, compensation, and access roles.
- **Expected Sequence:**
  1. Super Admin clicks `/admin` or `/admin/employees` in the Super Admin sidebar section.
  2. Roster displays with elevated administrative badges, department filters, and security tags.
  3. Clicks an employee row (`/admin/employees/[id]`).
  4. Views confidential tabs: **Employment Agreement**, **Compensation Details**, and **Security & Roles**.
  5. Modifies an authorization setting or updates bank details.
  6. Clicks **Save HR Changes**.
- **Result & Feedback:**
  - Confirmation alert shows changes saved.
  - An entry is automatically committed to the immutable system audit log (`/admin/permissions`).
- **Potential Confusion Points:**
  - Wondering if standard employees can see these confidential compensation figures.
- **How UI Minimizes Unnecessary Steps:**
  - Explicit purple administrative banner at the top confirms: *“Restricted to Super Admin & HR. Invisible to regular employees.”*

---

### Journey 9: HR Uploading a Candidate Resume and Searching by Job Title

- **User Role:** `HR` / `SUPER_ADMIN`
- **Starting Page:** `/admin/resumes`
- **Main Action:** Add a candidate profile with their CV and search existing talent by skills.
- **Expected Sequence:**
  1. HR user opens `/admin/resumes` from the sidebar.
  2. Clicks **Add Candidate**.
  3. Fills in candidate name, email, phone, and targets role *“Senior React Engineer”*.
  4. Drags and drops the candidate's PDF resume into the upload dropzone.
  5. Adds skill tags: `TypeScript`, `Next.js`, `Tailwind`.
  6. Clicks **Save to Resume Database**.
  7. Later, in the candidate bank search bar, types *“React”* or *“Senior”* to filter candidates instantaneously.
- **Result & Feedback:**
  - Candidate profile card is generated with a secure PDF viewer button using an expiring pre-signed URL.
  - Candidate is indexed in the searchable applicant pool.
- **Potential Confusion Points:**
  - Wondering if uploaded resumes are publicly accessible on the web.
- **How UI Minimizes Unnecessary Steps:**
  - File uploader displays a padlock icon with notice: *“Encrypted in Private Object Storage. Available only to HR.”*

---

### Journey 10: Super Admin Creating Quotations and Invoices

- **User Role:** `SUPER_ADMIN` / `FINANCE`
- **Starting Page:** `/admin/quotations` or `/admin/finance`
- **Main Action:** Draft a commercial quotation for a client and convert it into a tax invoice upon client approval.
- **Expected Sequence:**
  1. Admin navigates to `/admin/quotations`.
  2. Clicks **Create Quotation**.
  3. Selects Client *“Acme Corp”* (pre-fills client tax ID, address, and billing contact).
  4. Adds line items: *“CRM Customization Services — 120 hrs”* with rate and tax rate.
  5. Reviews total and clicks **Issue Quotation**.
  6. Once the client approves, Admin clicks **Convert to Invoice** on the quotation record.
- **Result & Feedback:**
  - The quotation status changes to `Accepted & Invoiced`.
  - An official sequential Tax Invoice (`INV-2026-0042`) is generated under `/admin/invoices` with payment status `Awaiting Payment`.
  - Receivable amount reflects in the `/admin/finance` dashboard.
- **Potential Confusion Points:**
  - Having to re-enter all quotation line items when generating the invoice.
- **How UI Minimizes Unnecessary Steps:**
  - 1-click **Convert to Invoice** copies all agreed deliverables, prices, and tax calculations automatically without duplicate data entry.
