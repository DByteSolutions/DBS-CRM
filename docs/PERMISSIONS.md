# User Roles & Permissions Matrix

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.1)

---

## 1. Defined User Roles

The system defines **6 discrete operational roles** with explicit boundaries of authority:

1. **`SUPER_ADMIN`**
   - Full system-wide administrative control across all 13 modules.
   - Manages role configurations, system settings, financial overrides, employee records, and audit logs.
2. **`SALES_MANAGER`**
   - Manages sales pipelines, leads, dealing timelines, client interactions, quotations, and sales team assignments.
   - Limited access to organizational administrative settings and confidential HR data.
3. **`PROJECT_MANAGER`**
   - Manages project execution, milestone delivery, task delegation, team allocation, and project chat channels.
   - Accesses client project scopes and assigned team members.
4. **`EMPLOYEE`**
   - General staff member access to assigned tasks, assigned projects, internal team chat, public team directory, and personal schedule.
5. **`HR` (Human Resources)**
   - Manages employee profiles, onboarding/offboarding, internal contracts, confidential documents, and the Resume Database.
6. **`FINANCE`**
   - Manages quotations, invoices, payment status tracking, billing reconciliation, and financial reports.

---

## 2. Granular Role-Based Access Control (RBAC) Matrix

Legend:
- `C`: Create
- `V`: View
- `E`: Edit
- `D`: Delete
- `A`: Assign
- `X`: Export
- `P`: Approve
- `-`: No Access

| Module | SUPER_ADMIN | SALES_MANAGER | PROJECT_MANAGER | EMPLOYEE | HR | FINANCE |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Dashboard** | Full View | Sales View | PM View | Staff View | HR View | Finance View |
| **Data Collection** | C V E D A X | C V E A X | - | C V (assigned) | - | - |
| **Lead Management** | C V E D A X P | C V E A X P | V (linked) | C V E (assigned) | - | - |
| **Client Management** | C V E D A X | C V E X | V E (assigned) | V (assigned) | - | V E X |
| **Sales Pipeline** | C V E D A X P | C V E A X P | V (linked) | - | - | V |
| **Projects** | C V E D A X P | V | C V E D A X P | V E (assigned) | - | V |
| **Tasks & Scheduling** | C V E D A X | C V E A (team) | C V E A (team) | C V E (assigned) | C V E | V |
| **Quotations & Invoices** | C V E D A X P | C V E (quotes) | - | - | - | C V E D X P |
| **Reports & Analytics** | C V E D X | V X (sales) | V (projects) | - | V X (HR) | V X (finance) |
| **Internal Chat** | Member Only (Audit Protocol) | Member Only [1-on-1/Team] | Member Only [1-on-1/Team] | Member Only [1-on-1/Team] | Member Only [1-on-1/Team] | Member Only [1-on-1/Team] |
| **Resume Database** | C V E D X P | - | - | - | C V E D X P | - |
| **Employee Files (Confidential)** | C V E D X | - | - | Own Profile | C V E D X | - |
| **Super Admin Governance** | Full Control | - | - | - | - | - |

---

## 3. Resource-Based Access Control (ReBAC) Rules

Beyond role designations, fine-grained resource level boundaries apply strictly:

### 3.1 Employee Documents & Sensitive HR Records
- **Access Rule:** Accessible **strictly** by `SUPER_ADMIN` and `HR`.
- Individual employees can view their own non-confidential documents (e.g. executed offer letter copy).
- Salary histories, disciplinary records, and performance appraisals are restricted from general staff and operational managers.

### 3.2 Candidate Resumes & Talent Records
- **Access Rule:** Stored in segregated private storage namespaces.
- Pre-screening notes, interviewer scorecards, and original resume files are visible **exclusively** to `SUPER_ADMIN` and `HR`.
- If an employee is brought in as an interviewer, access is granted strictly to that specific candidate's interview brief without revealing external candidate records.

### 3.3 Quotations, Invoices & Financial Records
- **Access Rule:** `FINANCE` and `SUPER_ADMIN` possess full authority to generate, modify, void, and reconcile invoices.
- `SALES_MANAGER` can draft and review Quotations tied to their active deals, but cannot issue final tax invoices or modify invoice payment reconciliation.

### 3.4 Internal Chat Conversations
- **Access Rule:** 
  - Direct messages are visible **only** to the two participating individuals.
  - Project channels are accessible **only** to active team members assigned to the respective project.
  - Departmental channels are restricted to department members.
  - `SUPER_ADMIN` does **not** have automatic access to private direct messages or closed team channels. Administrative compliance access requires a dual-authorization protocol and is permanently recorded in `audit_logs`.

---

> **Notice:** This document defines the architectural security specification. Runtime authentication, session tokens, and middleware enforcement will be implemented in subsequent phases.
