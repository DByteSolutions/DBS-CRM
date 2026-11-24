# CRM Routing Architecture

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.2.0 (Phase 1 — Step 1.3 Updates)

---

## Overview

The CRM routing is organized into two primary workspace tiers:
1. **Main Workspace:** Operational day-to-day modules accessible to authorized staff members based on RBAC permissions (11 Primary Routes + 8 Dynamic Detail Routes).
2. **Super Admin Workspace (`/admin` prefix):** Privileged administration, financial control, HR documents, resume storage, and system settings (9 Primary Routes + 2 Dynamic Detail Routes).

**Route Inventory Summary:**
- **Primary / Top-Level Routes:** 20 routes (11 Main + 9 Super Admin).
- **Dynamic Detail / Sub-Resource Routes:** 10 routes (8 Main + 2 Super Admin).
- **Total Registered Endpoints:** 30 canonical routes across the Next.js App Router hierarchy.

---

## 1. Main Workspace Routes (11 Primary + 8 Detail = 19 Routes)

| Route | Target Module | Description | Authorized Roles |
|---|---|---|---|
| `/dashboard` | Dashboard | Main operational overview and KPI widgets | All authenticated users |
| `/leads` | Lead Management | Active lead pipeline, lead lists, daily updates | SUPER_ADMIN, SALES_MANAGER, EMPLOYEE |
| `/leads/[id]` | Lead Management | Individual lead profile, activity history, updates | SUPER_ADMIN, SALES_MANAGER, EMPLOYEE |
| `/data-collection` | Data Collection | Raw prospect intake and qualification staging | SUPER_ADMIN, SALES_MANAGER, EMPLOYEE |
| `/data-collection/[id]` | Data Collection | Review and enrichment for raw prospect entry | SUPER_ADMIN, SALES_MANAGER, EMPLOYEE |
| `/clients` | Client Management | Client directory and account listings | SUPER_ADMIN, SALES_MANAGER, PROJECT_MANAGER, FINANCE |
| `/clients/[id]` | Client Management | Complete client profile, contracts, linked projects | SUPER_ADMIN, SALES_MANAGER, PROJECT_MANAGER, FINANCE |
| `/deals` | Sales Pipeline | Visual pipeline stages and deal timeline | SUPER_ADMIN, SALES_MANAGER |
| `/deals/[id]` | Sales Pipeline | Deal detail, negotiation timeline, quotation link | SUPER_ADMIN, SALES_MANAGER |
| `/team` | Employee Management | Public employee directory and team rosters | All authenticated users |
| `/team/[id]` | Employee Management | Non-confidential team member profile | All authenticated users |
| `/tasks` | Tasks & Follow-ups | Task boards, assigned action items, follow-ups | All authenticated users |
| `/tasks/[id]` | Tasks & Follow-ups | Task detail, comments, and status modification | All authenticated users |
| `/calendar` | Scheduling | Team calendar, follow-ups, and milestone events | All authenticated users |
| `/projects` | Project Management | Project portfolio and milestone tracking | SUPER_ADMIN, PROJECT_MANAGER, EMPLOYEE |
| `/projects/[id]` | Project Management | Project workspace, deliverables, linked chat | SUPER_ADMIN, PROJECT_MANAGER, EMPLOYEE |
| `/chat` | Internal Chat | Direct messages, channels, and team threads | All authenticated users |
| `/chat/[conversationId]` | Internal Chat | Active chat room / project conversation thread | Participants of conversation |
| `/reports` | Reports & Analytics | Operational and sales performance analytics | SUPER_ADMIN, SALES_MANAGER, FINANCE |

---

## 2. Super Admin Workspace Routes

| Route | Target Module | Description | Authorized Roles |
|---|---|---|---|
| `/admin` | Super Admin | Administrative cockpit and governance summary | SUPER_ADMIN |
| `/admin/employees` | Employee Management | Full HR employee roster with salary/status | SUPER_ADMIN, HR |
| `/admin/employees/[id]` | Employee Management | Confidential employee file, contract, documents | SUPER_ADMIN, HR |
| `/admin/documents` | Super Admin | Secure repository for organization agreements | SUPER_ADMIN, HR |
| `/admin/resumes` | Resume Database | Candidate talent pool and applicant tracking | SUPER_ADMIN, HR |
| `/admin/resumes/[id]` | Resume Database | Candidate profile, evaluation notes, CV view | SUPER_ADMIN, HR |
| `/admin/finance` | Quotations & Invoices | Financial overview, receivables, revenues | SUPER_ADMIN, FINANCE |
| `/admin/quotations` | Quotations & Invoices | Quotation management, issuance, and revisions | SUPER_ADMIN, FINANCE, SALES_MANAGER |
| `/admin/invoices` | Quotations & Invoices | Official tax invoices, payment reconciliation | SUPER_ADMIN, FINANCE |
| `/admin/permissions` | Super Admin | Role and resource access permission matrices | SUPER_ADMIN |
| `/admin/settings` | Super Admin | Global system configuration, integrations | SUPER_ADMIN |

---

## 3. Route Layout & Workspace Guard Rules

- **Root Layout (`app/layout.tsx`):** Provides global theme providers, fonts, and base HTML structure.
- **App Workspace Layout (`(workspace)/layout.tsx`):** Houses the `AppShell` with:
  - **Dark Navy Sidebar (`#070B19` / `#0F172A`):** Expanded width `w-64` (`16rem` / 256px), Collapsed width `w-20` (`5rem` / 80px), Mobile drawer `w-72` (`18rem` / 288px) with backdrop overlay.
  - **White/Light Workspace (`#F8FAFC`):** Dynamically offset by `lg:pl-64` (expanded) or `lg:pl-20` (collapsed) on desktop, and `pl-0` on mobile.
  - **Blue-Purple Brand Accents:** Linear gradient highlights on active navigation items and primary action controls.
- **Admin Workspace Layout:** High-security administrative layout with clear indicator badges, elevated audit tracking, and restricted navigation items.
