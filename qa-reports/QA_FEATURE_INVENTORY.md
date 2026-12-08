# Feature inventory

The starting snapshot contains 64 page files, 27 navigation entries, 119 JSX form declarations, 2,568 action declarations, 105 table declarations, 1,312 input and related component declarations, 390 backend route declarations, 71 distinct Mongoose collection declarations, and six system roles. [Source inventory](evidence/inventory.json) · [Inventory script](inventory.cjs)

The JSX counts include shared, conditional, repeated, and legacy declarations. They count source declarations. Endpoint guards and handlers are captured as written. Record scope and conditional requirements can also be enforced inside controllers or services. Discovery alone does not confer a PASS.

| Surface | Feature group | Principal API | Database impact | Evidence |
|---|---|---|---|---|
| Login, account setup, MFA and password recovery | Credentials, onboarding, MFA, recovery, sessions | /auth, employee account commands | Users, sessions, audit | Genuine browser login and MFA plus backend policy tests. Recovery browser workflow untested. |
| Workspace and admin dashboards | Metrics, dates, preferences | /dashboard | Cross-module data, preferences | Workspace smoke and backend dashboard suite. Full KPI reconciliation and widget interactions untested. |
| Data Collection and public forms | Prospect states, verification, duplicates, conversion, import | /data-collection | Prospects, forms, leads, imports and sources | Browser verification, API conversion with Mongo references, backend management suite. |
| Lead Management | Lead detail, scoring, updates and ownership | /leads | Leads and activity | Populated list smoke, conversion plus backend management tests. |
| Clients | Client detail, contacts, status and linked records | /clients | Clients, contacts, activities, related projects | Populated list smoke, backend management tests and live persisted relationship checks. |
| Sales Pipeline | Opportunity stages, wins, losses, client links | /deals | Deals, activity, references | API win and client link persisted, browser smoke and backend tests. |
| Projects | List, Kanban, workload, milestones and client/deal linkage | /projects | Projects and resource assignments | Browser list smoke and live persisted cross-module links. |
| Tasks | Assignment, rescheduling, completion, reopening | /tasks | Tasks, comments and activity | Browser list smoke and live API lifecycle persistence. |
| Teams and Employee Management | Directory, roles, hierarchy and schedules | /teams and /employees | Teams, memberships, employees, HR records | Populated Team and Employee Management browser checks. Representative role matrix. |
| Requests and Inquiries | Submission, review, routing and history | /employee-requests and /internal-inquiries | Requests, inquiries and history | Admin request fixture rendered, live approval, inquiry creation and ownership denial. |
| Resumes and Employee Documents | Candidate and file access, upload and archive | /candidates and /employee-documents | Candidates, file metadata and activity | List request smoke and backend suites. No populated browser upload/download/archive coverage. |
| Attendance | Check-in, checkout, networks, register, corrections | /attendance and /admin/office-networks | Attendance, corrections and office networks | Register smoke and executed isolated office assertion and attendance tests. |
| Finance | Quotations, invoices, collections and reports | /finance | Quotes, invoices and payments | Cross-module quote link, verified partial/full INR payments, duplicate reference error failed. |
| Internal Chat | Conversations, messages, files and membership | /chat | Conversations, members, messages and receipts | Two-party API message, persistence and outsider denial. Browser delivery and read flags untested. |
| Calendar, Reports and Settings | Schedule, reports, exports, defaults | /calendar, /reports, /settings | Activity, saved reports and settings history | Calendar smoke and backend suites. Most browser workflows untested. |
| Accounts, Roles, Profiles and Audit | Account access, audit and settings | /admin/accounts, /admin/roles, /admin/permissions, /admin/events, /admin/audit | Roles, accounts, audit trail, outbox | Representative live RBAC plus backend role and audit suites. |

Event mechanisms include the chat SSE stream and unread polling, conversation receipts, inquiry activity and assignment history, audit records, event outbox processing, and notification preference settings. External email delivery and the complete notification lifecycle were not executed.
