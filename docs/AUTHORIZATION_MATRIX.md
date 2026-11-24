# Role & Resource Authorization Matrix (RBAC & ReBAC)

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.4)

---

## 1. Authorization Architecture & Evaluation Principles

### 1.1 Dual-Engine Access Control: RBAC + ReBAC
1. **Role-Based Access Control (RBAC):** Dictates high-level module access, allowed HTTP methods, and coarse functional actions (e.g. "Can this role create invoices?").
2. **Relationship-Based Access Control (ReBAC):** Enforces ownership, team hierarchy, and contextual relationships on individual records (e.g. "Can this employee update this specific lead? Yes, only if assigned to them or if they lead the assigned team").

### 1.2 Multi-Role Evaluation Architecture
When an employee is assigned multiple responsibilities (for example, a Senior Lead who acts as both `PROJECT_MANAGER` and `EMPLOYEE`, or an Executive who has both `HR` and `FINANCE` duties):
- **Additive Union Principle:** Permissions are evaluated additively (`Effective Permissions = Role_A ∪ Role_B`). If any assigned role grants a specific privilege, the action is permitted.
- **Explicit Domain Isolation:** High-security boundaries (`employee_confidential`, `candidate_documents`) cannot be inherited transitively. Access requires explicit membership in the authorized role (`HR` or `SUPER_ADMIN`).
- **Zero Ambiguity:** If a user possesses multiple roles, the backend checks authorization against the union of allowed roles.

### 1.3 Non-Negotiable Private Chat Principle
> **Universal Chat Rule:**  
> **No role—including `SUPER_ADMIN`—has implicit authorization to view private 1-on-1 direct conversations or closed team channels.** Access to messages requires active, validated membership in `conversation_members`.

---

## 2. Comprehensive 13-Module Permission Matrix

### Legend
- **Scope Definitions:**
  - `[All]`: Organization-wide access across all records.
  - `[Dept]`: Records belonging to user's department.
  - `[Team]`: Records assigned to user's immediate team or squad.
  - `[Assigned]`: Records explicitly assigned to the user as owner or collaborator.
  - `[Own]`: Records authored/created by the user.
  - `[-]`: No Access / Forbidden (`HTTP 403`).
- **Action Capabilities:**
  - `V`: View / Read
  - `C`: Create
  - `E`: Edit / Update
  - `D`: Delete / Soft-Delete
  - `A`: Assign / Delegate
  - `P`: Approve / Sign-off
  - `X`: Export (CSV / PDF)
  - `Conf`: Access Confidential Metadata

---

| CRM Module | SUPER_ADMIN | SALES_MANAGER | PROJECT_MANAGER | EMPLOYEE | HR | FINANCE |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **1. Dashboard** | V [All] | V [Dept/Team] | V [Dept/Team] | V [Assigned/Own] | V [HR Scope] | V [Finance Scope] |
| **2. Lead Management** | V C E D A P X [All] | V C E A P X [Team] | V [Linked Projects] | V C E [Assigned/Own] | - | - |
| **3. Client Management** | V C E D A X [All] | V C E X [Team/Clients] | V E [Assigned Projects] | V [Assigned Clients] | - | V E X [All Billing] |
| **4. Sales Pipeline** | V C E D A P X [All] | V C E A P X [Team] | V [Linked Deals] | - | - | V [All Commercial] |
| **5. Employee Management (Public)**| V C E D A X [All] | V [All Directory] | V [All Directory] | V [All Directory] | V C E D A X [All] | V [All Directory] |
| **6. Project Management** | V C E D A P X [All] | V [Linked Deals] | V C E D A P X [Team] | V E [Assigned Deliverables] | - | V [Budget Views] |
| **7. Tasks & Scheduling** | V C E D A X [All] | V C E A X [Team] | V C E A X [Team] | V C E [Assigned/Own] | V C E [Own/HR] | V C E [Own/Finance] |
| **8. Quotations & Invoices** | V C E D A P X [All] | V C E [Own Deals Quotes] | - | - | - | V C E D P X [All] |
| **9. Reports & Analytics** | V C E D X [All] | V X [Sales Reports] | V X [Project Reports] | - | V X [HR Reports] | V X [Finance Reports] |
| **10. Super Admin Governance** | Full System Control | - | - | - | - | - |
| **11. Internal Chat** | Member Only [V C E D] | Member Only [V C E D] | Member Only [V C E D] | Member Only [V C E D] | Member Only [V C E D] | Member Only [V C E D] |
| **12. Data Collection (Core)** | V C E D A X [All] | V C E A X [Team] | - | V C [Own Intake] | - | - |
| **13. Resume Database (Core)** | V C E D A P X Conf [All] | - | - | - | V C E D A P X Conf [All] | - |
| **Confidential HR / Salaries** | V C E D Conf [All] | - | - | V [Own Career Profile] | V C E D Conf [All] | - |

---

## 3. Investigation & Resolution of `/admin/quotations` Access

### 3.1 Background & Risk Analysis
In Phase 1 Step 1.2, `/admin/quotations` was placed under the Super Admin workspace navigation with `allowedRoles: ['SUPER_ADMIN', 'FINANCE', 'SALES_MANAGER']`.
- **Potential Risk:** A non-administrator (Sales Manager) accessing an `/admin/*` URL path could create employee confusion or fear of unauthorized administrative access leakage.
- **Backend Reality:** Security is enforced by API permissions, **not by URL strings**. Even though the URL has an `/admin` prefix, the backend endpoint `GET /api/quotations` inspects the user's role and strictly scopes returned quotations:
  - `SUPER_ADMIN` and `FINANCE` see all company quotations.
  - `SALES_MANAGER` queries are automatically scoped by ReBAC to `{ dealOwnerId: req.user.employeeId }` or quotes tied to their squad.
  - All other `/admin/*` endpoints (`/admin/permissions`, `/admin/settings`, `/admin/documents`, `/admin/employees`) reject `SALES_MANAGER` sessions with `HTTP 403 Forbidden`.

### 3.2 Proposed Route-Group Refinement (Phase 2 Recommendation)
To eliminate UI ambiguity while keeping the approved interface fully intact for Step 1.4:
1. **Preserve Current Working Navigation:** Keep `/admin/quotations` fully operational with role guards for Step 1.4.
2. **Phase 2 Usability Alias:** In Phase 2, introduce a workspace contextual route alias (e.g. `/deals/[id]/quotations` and `/quotations`) within the Main Workspace navigation for sales staff, while retaining `/admin/quotations` under the administrative finance cockpit. This ensures sales reps have an intuitive sales-centric workflow with zero exposure to administrative chrome.

---

## 4. ReBAC Contextual Verification Rules

Every backend API controller executes relationship checks prior to data mutations:

### 4.1 Lead ReBAC
```typescript
async function canModifyLead(user: UserContext, lead: LeadDocument): Promise<boolean> {
  if (['SUPER_ADMIN'].includes(user.role)) return true;
  if (user.role === 'SALES_MANAGER') {
    // Permitted if lead is assigned to their team
    return lead.assignedTeamId?.equals(user.teamId) || lead.assignedTo.equals(user.employeeId);
  }
  if (user.role === 'EMPLOYEE') {
    // Permitted only if lead is directly assigned to them
    return lead.assignedTo.equals(user.employeeId);
  }
  return false;
}
```

### 4.2 Project ReBAC
```typescript
async function canModifyProject(user: UserContext, project: ProjectDocument): Promise<boolean> {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.role === 'PROJECT_MANAGER') {
    return project.projectManagerId.equals(user.employeeId);
  }
  // Employees cannot modify project settings, only their assigned tasks within the project
  return false;
}
```

### 4.3 Chat ReBAC
```typescript
async function canAccessConversation(userId: ObjectId, conversationId: ObjectId): Promise<boolean> {
  // Pure relationship check - no role bypass allowed!
  const membership = await db.conversation_members.findOne({ conversationId, userId });
  return !!membership;
}
```
