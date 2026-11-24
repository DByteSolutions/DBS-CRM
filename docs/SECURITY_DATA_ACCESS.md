# Security, Privacy & Data Access Architecture

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.3)

---

## 1. Multi-Layer Access Control Architecture

The CRM security model couples **Role-Based Access Control (RBAC)** for coarse routing and general feature access with **Resource-Based Access Control (ReBAC)** for fine-grained entity ownership and confidentiality enforcement:

```
[ Incoming Request ]
        │
        ▼
[ Authentication Layer ] ──> Validates Session Token via sessions collection
        │
        ▼
[ RBAC Authorization ]  ──> Validates User Role against Route & Module Permissions
        │
        ▼
[ ReBAC Enforcement ]   ──> Validates Record Ownership, Team Membership & Classification
        │
        ▼
[ Database Query Filter ] ──> Injects Tenant & Scope Filters (e.g. { assignedTo: userId })
```

---

## 2. Resource-Level Access Boundaries

### 2.1 Confidential Employee Data Isolation
- **Collection Isolation:** Sensitive HR attributes (salary, banking coordinates, tax identifiers, performance appraisals) are physically segregated into `employee_confidential`.
- **Query Protection:** Standard employee listing and profile queries on `employees` never join or project `employee_confidential`.
- **Strict Role Enforcement:** API middleware blocks any request to `employee_confidential` unless the session role is strictly `SUPER_ADMIN` or `HR`. An employee querying their own profile only receives non-confidential career data (title, department, work email, skills).

### 2.2 Private Object Storage Architecture (No Public URLs)
- **Zero Public Buckets:** Employee identification files, contracts, and candidate resumes are stored in private S3/MinIO buckets with all public read access explicitly disabled (`blockPublicAcls: true`).
- **Pre-Signed Uploads:** Document uploads generate a temporary pre-signed S3 `PUT` URL (valid for 5 minutes) enforcing MIME-type and maximum file size (e.g. 10MB) before the client uploads directly to object storage.
- **Time-Bound Signed Downloads:** Document previews generate pre-signed `GET` URLs expiring strictly within **15 minutes**. Signed URLs are generated on demand after verifying the user's RBAC role and entity authorization. Permanent file URLs are never stored in database records.

### 2.3 Internal Chat Privacy & Administrative Access Restrictions
- **Mandatory Privacy Principle:** **Super Admin users do NOT have implicit permission to inspect private 1-on-1 direct messages or closed team channels.**
- **Channel Membership Validation:** Chat retrieval queries enforce `conversation_members` membership:
  ```javascript
  // Only return messages if the user is a registered member of the conversation
  const isMember = await conversation_members.findOne({
    conversationId: req.params.conversationId,
    userId: req.user._id
  });
  if (!isMember) {
    throw new ForbiddenError("You are not a participant in this conversation");
  }
  ```
- **Legal Compliance / Audit Override Protocol:** In the event of a formal legal investigation or security compliance audit:
  1. Administrative audit access requires dual-authorization or an explicit audited flag.
  2. Every accessed conversation is permanently logged in `audit_logs` with `actorId`, `justificationReason`, `targetConversationId`, and `timestamp`.
  3. Secret inspection without an audit trail is technically prohibited.

### 2.4 Candidate Resume Privacy & Talent Bank Security
- **Access Scope:** Access to `candidates` and `candidate_documents` is restricted exclusively to `SUPER_ADMIN` and `HR`.
- **Interviewer Delegation (ReBAC):** When an employee or manager conducts a technical interview, they are granted scoped, time-bound access strictly to that specific candidate's scorecard (`recruitment_activities`) without exposing the candidate's salary expectations or external contact details.
- **Data Retention & Right to be Forgotten:** Candidates can request data deletion. An administrative workflow triggers both a database soft-delete and the permanent destruction of the resume object in private storage.

---

## 3. Cryptographic Controls & Data Protection at Rest

1. **In-Transit Encryption:** All communication (browser to Next.js, frontend to Express, Express to MongoDB, Express to Object Storage) is strictly encrypted via TLS 1.3 / HTTPS.
2. **Credential Hashing:** User passwords are encrypted using **Argon2id** (or bcrypt with minimum cost factor 12) with unique cryptographic salts. Raw passwords never touch database persistence or log files.
3. **Sensitive Field Encryption at Rest:** High-value statutory identifiers in `employee_confidential` (such as PAN, Tax ID, and bank account numbers) are encrypted at the application layer using AES-256-GCM before write operations, with encryption keys managed via secure environment secrets.

---

## 4. Immutable Audit Logging Strategy

The `audit_logs` collection serves as the tamper-evident record of all security-sensitive operations:
- **Logged Events:**
  - Authentication: Successful logins, failed login streaks, password modifications, session revocations.
  - Role Modifications: Privilege escalation, permission matrix updates.
  - Financial Operations: Quotation creation, discount approvals exceeding threshold, invoice generation, payment receipts.
  - Confidential Access: Employee confidential record views, candidate resume downloads.
  - Chat Compliance: Administrative conversation audit reviews.
- **Immutability Enforcement:** The Express backend contains no routes or controller methods allowing `DELETE` or `UPDATE` on `audit_logs`. The database user role configured for standard API operations can be restricted from dropping or modifying audit collections.

---

## 5. Unresolved Policy Decisions Requiring Future Business Confirmation

The following governance policies are documented as planned proposals and require final executive confirmation in subsequent phases:
1. **Resume Retention Duration:** Proposed at 24 months before automated anonymization. Confirmation needed from HR on local statutory compliance.
2. **Quotation Approval Thresholds:** Proposed rule: discounts exceeding 15% require `SUPER_ADMIN` or `FINANCE` approval. Confirmation needed from Sales Leadership.
3. **Chat File Retention:** Proposed rule: chat attachment files older than 365 days are archived to lower-cost cold storage. Confirmation needed from Operations.
