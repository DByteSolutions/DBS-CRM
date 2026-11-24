# System Architecture Specification

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.1)

---

## 1. Architectural Principles

The Dream Byte Solutions CRM is engineered around clean modularity, strict data separation, enterprise security, and horizontal scalability.

### 1.1 Multi-Tier Separation
- **Presentation Layer (Frontend):** Next.js with App Router, server and client components, Tailwind CSS styling, responsive layout system.
- **Application & API Layer (Backend):** Node.js and Express.js with TypeScript, structured domain modules, centralized validation via Zod, and middleware-driven request processing.
- **Shared Contracts Layer:** `@dream-byte/shared` monorepo package containing canonical TypeScript interfaces, enums, DTOs, and API response wrappers consumed symmetrically by frontend and backend.
- **Persistence Layer (Planned):** MongoDB with Mongoose ODM, utilizing strict schemas, compound indexes, and ACID transactions for multi-document operations.
- **Real-Time Communication Layer (Planned):** Socket.IO integration for internal team messaging, status sync, and notification dispatching.
- **Secure Object Storage (Planned):** Dedicated private storage bucket for employee contracts, identification documents, and candidate resumes, accessible only through time-bound signed URLs.

---

## 2. Cross-Module Data Lifecycles & Conversions

A core requirement is ensuring zero record duplication while facilitating seamless entity transitions across the operational funnel:

```
[ Data Collection ] ---> [ Lead Management ] ---> [ Sales Deal & Timeline ]
  (Raw Prospects)           (Qualified Lead)             (Active Deal)
                                                               |
                                                               v (Won Deal)
                                                +--------------+--------------+
                                                |                             |
                                                v                             v
                                       [ Client Account ]            [ Project Delivery ]
                                                                              |
                                                +-----------------------------+
                                                |
                                                v
                                  [ Tasks, Scheduling & Chat ]
```

### 2.1 Lifecycle Rules & Transitions
1. **Data Collection to Lead:**
   - Raw prospects harvested or captured via inbound channels exist in `Data Collection`.
   - Upon review and contact qualification, a record is converted to a `Lead` with preserved source attribution and contact history. No duplicate raw record remains active.
2. **Lead to Deal:**
   - Qualified leads entering negotiation trigger the creation of a `Deal` in the Sales Pipeline.
   - Daily team updates, contact logs, and follow-ups are linked to both the Lead and its associated Deal.
3. **Deal to Client & Project:**
   - When a Deal reaches the `Closed-Won` state, an automated transition workflow provisions:
     - A verified `Client Account` under Client Management.
     - An initial `Project` record under Project Management with linked scope and deliverables.
     - Retains full transactional lineage back to the originating Lead and Deal without data recreation.
4. **Projects to Tasks, Scheduling, and Internal Chat:**
   - Projects automatically provision a dedicated project workspace with milestone schedules, task boards, and a contextual internal chat channel for assigned team members.

---

## 3. Unified API Response & Error Conventions

Every backend response adheres strictly to the canonical `ApiResponse<T>` contract:

```typescript
export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
    pagination?: {
      page: number;
      limit: number;
      totalCount: number;
      totalPages: number;
    };
  };
}
```

### Standard Error Categories:
- `VALIDATION_ERROR` (HTTP 400): Request schema validation failures from Zod.
- `UNAUTHORIZED` (HTTP 401): Missing or expired authentication credentials.
- `FORBIDDEN` (HTTP 403): Role or resource-level authorization denial.
- `NOT_FOUND` (HTTP 404): Requested entity does not exist.
- `CONFLICT` (HTTP 409): Duplicate key or constraint violation.
- `INTERNAL_SERVER_ERROR` (HTTP 500): Unhandled operational exception.

---

## 4. Security, Authentication & File Upload Strategy

### 4.1 Authentication & Session Management (Planned)
- Secure, HTTP-only, `SameSite=Lax` cookie-based server sessions.
- CSRF protection on state-modifying requests.
- Rate limiting on authentication and sensitive administrative endpoints.

### 4.2 File Upload & Private Object Storage
- Files (resumes, employee identity papers, contracts, quotations) must never be stored on the local application filesystem or served publicly.
- Uploads are routed via presigned upload URLs with pre-flight file validation (MIME-type enforcement, file extension verification, max size limits).
- Download requests generate time-limited signed URLs (e.g. 15-minute expiration) verified against the requesting user's RBAC role and resource permission.
- Candidate resumes and employee identity documents are stored in segregated namespaces with restricted bucket policies.

### 4.3 Centralized Audit Logging
- Every administrative change, permission escalation, document access, financial document issuance, and candidate export creates an append-only audit log entry:
  - `actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, `ipAddress`, `userAgent`, `timestamp`, `diff`.

---

## 5. Database Indexing & Performance Strategy (Planned)

To ensure sub-100ms query performance at scale:
- **Leads:** Compound indexes on `(status, assignedTo, createdAt)` and unique sparse index on `email`.
- **Clients:** Unique index on `clientCode` and index on `companyName`.
- **Deals:** Compound indexes on `(stage, expectedCloseDate)` and `clientId`.
- **Tasks:** Compound indexes on `(assignedTo, dueDate, status)`.
- **Resumes:** Text index on `(skills, candidateName, experienceKeywords)` and unique index on `email`.
- **Chat:** Compound indexes on `(conversationId, createdAt)` for rapid message history pagination.
