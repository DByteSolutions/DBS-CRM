# Authentication Architecture & Protocol Specification

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.4)

---

## 1. Architectural Principles & Security Objectives

The Dream Byte Solutions CRM implements a **server-side session authentication model** engineered for high security, employee usability, and strict zero-trust resource boundaries.

### 1.1 Core Tenets
- **Server-Side Session State:** Authentication credentials (passwords, tokens) are never persisted in browser storage (`localStorage` or `sessionStorage`). Sessions are authenticated via cryptographically random tokens stored in database hashes and conveyed solely via `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- **Zero Leakage:** Password hashes, salt rounds, and raw session tokens are strictly excluded from API responses, logging infrastructure, and error traces.
- **Decoupled Identity vs. Employee Data:** System authentication resides in `users`, while organizational profiling resides in `employees`, and confidential HR attributes reside in `employee_confidential`.
- **Progressive Defense:** Integrates IP and account-level rate limiting, progressive delays, account lockout thresholds, session regeneration on privilege changes, and mandatory audit logging.

---

## 2. Authentication Workflows & Protocols

### 2.1 Standard Email & Password Login Flow
1. **Client Submission:** Client submits `email` (normalized lowercase) and `password` via HTTPS POST to `/api/auth/login`.
2. **Rate-Limit & Anti-DoS Pre-Check:**
   - **IP-Level Enforcement:** Middleware tracks failed attempts per originating IP address. If an IP exceeds 10 failed attempts within 15 minutes, requests from that IP are blocked with `HTTP 429 Too Many Requests`. This prevents an attacker from locking out legitimate employees by targeting their emails.
   - **Account-Level Progressive Delays:** If an account receives 3+ failed attempts, the backend injects progressive exponential response delays (1s, 2s, 4s, 8s) to neutralize automated brute-force scripts while avoiding hard denial-of-service against the employee.
3. **Account Existence & Status Inspection:** Backend queries `users.findOne({ email, isDeleted: false })`.
   - If user is inactive (`isActive === false`), returns `HTTP 403 Forbidden` with a generic disabled message.
4. **Password Verification:** Computes verification using **Argon2id** against `user.passwordHash`.
   - *On Failure:* Increments `failedLoginAttempts`. After 5 consecutive failures, marks `isSuspiciousActivity: true` and dispatches an automated security notification to the employee's registered work email containing a 1-click **Instant Account Unlock** token, allowing the legitimate employee to authenticate without waiting. Returns generic `HTTP 401 Unauthorized` ("Invalid email or password").
   - *On Success:* Resets `failedLoginAttempts = 0`, clears temporary flags, sets `lastLoginAt = new Date()`, and updates `lastLoginIp`.
5. **Session Regeneration:** Destroys any pre-existing session token to defeat session fixation attacks, issues a new cryptographically random 256-bit session token, stores its SHA-256 hash in `sessions`, and issues the cookie.
6. **Response:** Returns `HTTP 200 OK` with non-sensitive user identity (`id`, `email`, `role`, `firstName`, `lastName`).

---

### 2.2 Employee Onboarding & Account Invitation Protocol
New employees are provisioned by an administrator or HR lead rather than open public registration:
1. **Invite Creation:** Admin initiates invitation in `/admin/employees`.
2. **Token Generation:** System creates a cryptographically secure 32-byte invitation token (`crypto.randomBytes(32)`), hashes it with SHA-256, and stores `inviteTokenHash` in `users` with an expiration window of **48 hours**.
3. **Invitation Email:** Dispatches email with unique activation URL: `https://crm.dreambytesolutions.com/setup-account?token=...`.
4. **Account Activation:** Employee opens link, inputs new password conforming to security policy.
5. **Atomic Finalization:** System validates token expiration, hashes new password with Argon2id, marks `isEmailVerified = true`, `isActive = true`, unsets `inviteTokenHash`, and initiates an initial authenticated session.

---

### 2.3 Password Reset & Recovery Workflow
1. **Request Reset:** User submits work email at `/forgot-password`.
2. **Spam Prevention & Resend Limiting:** A strict rate limit of **max 1 reset request per 2 minutes per email address** is enforced to eliminate email flooding and mailbox denial-of-service.
3. **Anti-Enumeration Neutral Response:** Regardless of whether the email exists in `users`, the API responds with identical HTTP 200 text: *"If an active account exists for this email, password reset instructions have been sent."*
4. **Token Issuance:** If user exists and is active, a 32-byte reset token is generated, hashed with SHA-256, and stored in `users.resetPasswordTokenHash` with a strict **30-minute expiration** (`resetPasswordExpiresAt`).
5. **Email Delivery:** Link sent: `https://crm.dreambytesolutions.com/reset-password?token=...`.
5. **Execution & Session Revocation:** Upon submitting the new password:
   - Verifies token validity and expiration.
   - Hashes new password with Argon2id.
   - Clears reset token fields.
   - **Crucial Security Step:** Invalidates **all active sessions** across all devices for this user (`sessions.deleteMany({ userId })`) to terminate any compromised sessions.
   - Commits `AUDIT_PASSWORD_RESET` to `audit_logs`.

---

## 3. Cryptographic Standards

### 3.1 Password Hashing Configuration
Passwords are hashed using **Argon2id** (RFC 9106 recommended profile for state-of-the-art resistance against GPU/ASIC cracking and side-channel attacks):
- **Algorithm Variant:** Argon2id
- **Memory Cost (`m`):** 65,536 KiB (64 MiB)
- **Time Cost / Iterations (`t`):** 3 passes
- **Parallelism (`p`):** 4 threads
- **Salt Length:** 16 cryptographically random bytes (`crypto.randomBytes(16)`)
- **Key/Hash Length:** 32 bytes

*Fallback Standard:* If native Argon2 compilation is constrained by platform dependencies, **bcrypt with minimum cost factor 12** serves as the approved secondary standard.

### 3.2 Password Complexity Policy
- Minimum length: **10 characters** (maximum 128 characters to prevent DoS).
- Mandatory composition: At least one uppercase letter, one lowercase letter, one digit, and one special character (`!@#$%^&*()_+-=[]{}|;:,.<>?`).
- Common password denial: Evaluated against a blacklist of common weak passwords (e.g. *Password123!*, *DreamByte2026!*).

---

## 4. Multi-Factor Authentication (MFA) Strategy

- **Recommendation for Privileged Roles:** MFA is strongly recommended for `SUPER_ADMIN` and `FINANCE` roles to safeguard administrative governance and billing integrity.
- **Protocol:** Time-Based One-Time Password (TOTP - RFC 6238) compatible with standard authenticators (Google Authenticator, Microsoft Authenticator, 1Password).
- **Storage:** TOTP secret is encrypted at rest using AES-256-GCM in `users.totpSecretEncrypted`.
- **Recovery:** 8 single-use emergency backup codes generated at setup, hashed with SHA-256 before database persistence.

---

## 5. Proposed Authentication API Contracts

All endpoints return unified `@dream-byte/shared` `ApiResponse<T>` contracts.

### 5.1 `POST /api/auth/login`
- **Request Body:**
  ```json
  {
    "email": "priya.verma@dreambytesolutions.com",
    "password": "SecurePassword#2026",
    "rememberMe": false
  }
  ```
- **Success Response (`HTTP 200 OK`):**
  Sets `Set-Cookie: dbs_session=...; HttpOnly; Secure; SameSite=Lax; Path=/`
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "user": {
        "id": "664fa1e2b83c4d1290a11201",
        "email": "priya.verma@dreambytesolutions.com",
        "firstName": "Priya",
        "lastName": "Verma",
        "role": "SALES_MANAGER",
        "department": "Sales"
      }
    },
    "meta": { "timestamp": "2026-11-23T16:30:00.000Z" }
  }
  ```
- **Error Responses:**
  - `HTTP 400 Bad Request`: Validation failure on email or password structure.
  - `HTTP 401 Unauthorized`: `"Invalid email or password"`.
  - `HTTP 423 Locked`: `"Account temporarily locked due to excessive failed attempts. Try again in 15 minutes."`
  - `HTTP 429 Too Many Requests`: `"Too many login attempts. Please wait before retrying."`

### 5.2 `POST /api/auth/logout`
- **Headers:** Includes valid session cookie.
- **Action:** Deletes session hash from `sessions`, expires the client cookie (`Max-Age=0`).
- **Success Response (`HTTP 200 OK`):**
  ```json
  { "success": true, "message": "Successfully logged out" }
  ```

### 5.3 `GET /api/auth/me`
- **Headers:** Session cookie.
- **Success Response (`HTTP 200 OK`):** Returns current user summary and active permissions for the authenticated session.
- **Error Response:** `HTTP 401 Unauthorized` if session is missing, expired, or invalidated.

### 5.4 `POST /api/auth/forgot-password`
- **Request Body:** `{ "email": "employee@dreambytesolutions.com" }`
- **Success Response (`HTTP 200 OK`):** Anti-enumeration neutral acknowledgement.

### 5.5 `POST /api/auth/reset-password`
- **Request Body:**
  ```json
  {
    "token": "a1b2c3d4e5f6...",
    "newPassword": "NewSecurePassword#2026"
  }
  ```
- **Success Response (`HTTP 200 OK`):** Password updated, all prior sessions revoked.

### 5.6 `GET /api/auth/sessions` & `DELETE /api/auth/sessions/:sessionId`
- **Purpose:** Allows employees to review active sessions (device type, IP, last active) and revoke unrecognized sessions remotely.
