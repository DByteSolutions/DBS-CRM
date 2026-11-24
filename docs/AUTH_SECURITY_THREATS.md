# Security Threat Model & Defense Architecture

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.4)

---

## 1. Threat Modeling Methodology

The threat model evaluates the CRM against the **STRIDE** methodology (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, and Elevation of Privilege) and the **OWASP Top 10 Enterprise API Security Risks**.

---

## 2. Fifteen Major Security Threats & Defense Controls

---

### Threat 1: Brute-Force Login Attacks
- **Attack Vector:** Automated dictionary or dictionary-spray attacks cycling common passwords against employee accounts.
- **Prevention:** IP and user-level rate limiting (max 5 failed attempts per 15-minute sliding window). Progressive exponential sleep delays injected into password evaluation endpoints. Temporary account lockout for 15 minutes after 5 consecutive failures.
- **Detection & Audit:** Triggers high-severity alert when an IP fails 10+ logins across distinct usernames. Every failed attempt is committed to `audit_logs` with `action: "LOGIN_FAILURE"`, `ipAddress`, and `userAgent`.

---

### Threat 2: Credential Stuffing
- **Attack Vector:** Exploiting dumped credentials from external third-party breaches against corporate emails.
- **Prevention:** Password complexity requirements; automated checking against known compromised password lists; optional MFA for privileged staff (`SUPER_ADMIN`, `FINANCE`).
- **Detection & Audit:** Anomalous login geography detection (e.g. login from unexpected ASN or foreign IP range).

---

### Threat 3: Session Hijacking (Man-in-the-Middle & Network Sniffing)
- **Attack Vector:** Intercepting session cookies in transit across untrusted local networks or proxies.
- **Prevention:** Strict TLS 1.3 encryption with HTTP Strict Transport Security (`HSTS: max-age=31536000; includeSubDomains`). Cookie marked `Secure: true` so browsers never send it over unencrypted HTTP.
- **Detection & Audit:** Session binds to initial user-agent fingerprint; sudden user-agent shifts trigger session re-verification.

---

### Threat 4: Session Fixation
- **Attack Vector:** Attacker forces a known session identifier onto a victim before login, then hijacks the authenticated session once the victim authenticates.
- **Prevention:** Immediate session regeneration upon successful login. The pre-login session is permanently destroyed, and a completely fresh random 256-bit token is issued.

---

### Threat 5: Cross-Site Request Forgery (CSRF)
- **Attack Vector:** Malicious external website induces an authenticated victim's browser to execute unwanted actions (e.g. transferring leads, issuing invoices).
- **Prevention:** `SameSite=Lax` cookie configuration blocks cookie transmission on cross-origin POST requests. Double-layer defense: backend verifies `Origin` / `Referer` headers and requires custom client headers (`X-Requested-With`) on all mutating endpoints.

---

### Threat 6: Cross-Site Scripting (XSS)
- **Attack Vector:** Injection of malicious scripts into prospect notes, lead updates, or chat messages.
- **Prevention:** Session tokens are stored strictly in `HttpOnly` cookies, making them completely unreadable by client JavaScript. HTML output encoding and strict React JSX rendering; Content Security Policy (CSP) headers disallow inline scripts.

---

### Threat 7: Broken Object-Level Authorization (BOLA / IDOR)
- **Attack Vector:** An employee alters URL parameters (e.g. requesting `GET /api/leads/LEAD-0099`) to read or update leads assigned to another team or confidential HR files.
- **Prevention:** Rigorous backend ReBAC enforcement. Every data query injects contextual ownership filters (e.g. `assignedTo: req.user.employeeId` or team checks). Database records are never fetched solely by `_id` without ownership verification.
- **Detection & Audit:** Rejected object lookups log `UNAUTHORIZED_RESOURCE_ACCESS` with requesting `actorId` and target `resourceId`.

---

### Threat 8: Privilege Escalation (Horizontal & Vertical)
- **Attack Vector:** An employee alters request payloads (e.g. posting `{ "role": "SUPER_ADMIN" }` or accessing `/api/admin/*` endpoints).
- **Prevention:** Strong typed Zod schema sanitization drops unpermitted fields on input parsing. RBAC middleware evaluates role claims against server-side session state, never accepting client-submitted role headers.

---

### Threat 9: Unauthorized Internal Chat Access
- **Attack Vector:** An employee tries to eavesdrop on confidential executive channels or private direct messages between other staff.
- **Prevention:** Universal Chat Rule: No user—including Super Admin—can query messages without an explicit, active record in `conversation_members`. Socket.IO handshake validates cookie session and verifies channel membership before joining rooms.

---

### Threat 10: Confidential Document Leakage (Resumes & Salary Records)
- **Attack Vector:** Public web scrapers or unauthorized staff guessing static document URLs.
- **Prevention:** Storage buckets configured with zero public access. Files are accessed strictly via pre-signed, time-bound (15-minute) URLs issued exclusively to authorized `HR` and `SUPER_ADMIN` sessions. Permanent URLs are never exposed.

---

### Threat 11: Malicious File Uploads (Web Shells / Malware)
- **Attack Vector:** Uploading executable scripts disguised as candidate resumes (e.g. `resume.pdf.exe` or `.php`).
- **Prevention:** Pre-signed upload policies enforce strict MIME-type whitelists (`application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`). Files are stored with randomized UUID keys, stripping original executable extensions. S3 bucket execution permissions are disabled.

---

### Threat 12: Abuse of Password Reset Flows
- **Attack Vector:** Triggering mass reset emails to spam employees or attempting to guess reset tokens.
- **Prevention:** Reset tokens are high-entropy 32-byte values, hashed with SHA-256 before storage. Reset endpoints implement anti-enumeration neutral responses and a 30-minute expiration limit.

---

### Threat 13: Sensitive Information in Server Logs
- **Attack Vector:** Passwords, tokens, or bank accounts leaking into log aggregation platforms (e.g. Datadog, CloudWatch).
- **Prevention:** Centralized logger automatically sanitizes and redacts designated fields: `password`, `token`, `bankAccountDetails`, `panOrTaxId`, `cookie`.

---

### Threat 14: Employee Offboarding & Stale Session Access
- **Attack Vector:** A terminated employee retains access through valid browser cookies after leaving the company.
- **Prevention:** Setting an employee to `Terminated` or setting `user.isActive = false` immediately executes `sessions.deleteMany({ userId })` and disconnects all live Socket.IO connections.

---

### Threat 15: Concurrency Race Conditions on Critical Business Records
- **Attack Vector:** Simultaneous requests to convert a prospect to a lead or a quote to an invoice, resulting in duplicate billing or double records.
- **Prevention:** MongoDB unique partial indexes on `{ originatingQuotationId: 1 }` and atomic conditional updates (`findOneAndUpdate({ _id, status: 'Approved', convertedInvoiceId: null })`).

---

## 3. Security Verification & Penetration Testing Scenarios

| Test Scenario | Verification Procedure | Expected Outcome |
|---|---|---|
| **BOLA / IDOR Verification** | Employee A calls `PUT /api/leads/:leadIdOfEmployeeB` | `HTTP 403 Forbidden` with zero record mutation. |
| **Session Fixation Test** | Inspect cookie token before and after login | Token value changes completely; old token is invalid. |
| **XSS Cookie Protection** | Execute `console.log(document.cookie)` in browser DevTools | `dbs_session` cookie is completely hidden. |
| **Lockout Verification** | Submit 5 consecutive incorrect passwords for an email | 6th attempt returns `HTTP 423 Locked`. |
| **Chat Isolation Test** | Super Admin queries direct message between two employees | Server returns `HTTP 403 Forbidden: Not a conversation participant`. |
| **Quotation Idempotency** | Dispatch 2 concurrent conversion requests for same quotation | 1 succeeds (`HTTP 200`); 2nd fails safely (`HTTP 409 Conflict`). |
