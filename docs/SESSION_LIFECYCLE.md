# Session Lifecycle & Token Management Architecture

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.4)

---

## 1. Session Storage & Cryptographic Token Design

To protect against database breach token harvesting and session compromise, sessions use a **hashed-token pattern**:

```
[ Client Browser ]
        │
        │ Cookie: dbs_session = <raw_token_256bit>
        ▼
[ Express API Gateway ]
        │
        │ SHA-256 Hash of raw_token
        ▼
[ MongoDB: sessions collection ]
        │ Matches: { sessionTokenHash: "<hash>", isRevoked: false }
        ▼
[ Validated User Context Attached to Request ]
```

### 1.1 Token Generation & Hashing
1. **Raw Token:** Generated using high-entropy CSPRNG:
   ```typescript
   const rawSessionToken = crypto.randomBytes(32).toString('base64url'); // 256 bits of entropy
   ```
2. **Database Persistence:** The database stores **only** the SHA-256 digest of the raw token:
   ```typescript
   const sessionTokenHash = crypto.createHash('sha256').update(rawSessionToken).digest('hex');
   ```
   *Benefit:* If a database backup or read replica is ever compromised, an attacker cannot forge valid session cookies because the raw tokens cannot be reverse-engineered from SHA-256 hashes.

---

## 2. Cookie Security Configuration

The session identifier is dispatched in an HTTP response header with strict attributes:
- **`HttpOnly`:** `true` — Inaccessible to JavaScript (`document.cookie`), neutralizing Cross-Site Scripting (XSS) token theft.
- **`Secure`:** `true` (enforced in production) — Conveyed exclusively over encrypted TLS connections.
- **`SameSite`:** `Lax` — Shields against Cross-Site Request Forgery (CSRF) for cross-origin navigation while enabling smooth browser links.
- **`Path`:** `/` — Scoped across all CRM API endpoints.

---

## 3. Session Expiration Policies (Configurable Recommendations)

> **Important Architecture Notice:**  
> Session timeout parameters are business policy decisions that must be explicitly reviewed and calibrated by Dream Byte Solutions management. The durations below represent **recommended engineering defaults** pending executive sign-off.

| Parameter | Recommended Default | Config Key / Environment Variable | Business Justification |
|---|:---:|---|---|
| **Idle Inactivity Timeout** | **60 Minutes** | `SESSION_IDLE_TIMEOUT_MINUTES=60` | Terminates sessions left unattended on office workstations or laptops. Reset on user activity. |
| **Absolute Session Lifetime** | **12 Hours** | `SESSION_ABSOLUTE_LIFETIME_HOURS=12` | Aligned with a single extended workday. Requires daily re-authentication regardless of activity. |
| **"Remember Me" Absolute Lifetime** | **7 Days** | `SESSION_REMEMBER_ME_DAYS=7` | Extended duration for non-privileged staff on designated trusted personal devices. |
| **Super Admin Idle Timeout** | **30 Minutes** | `SESSION_ADMIN_IDLE_TIMEOUT_MINUTES=30` | Tighter policy for privileged accounts with system-wide governance access. |

---

## 4. Multi-Layer Server-Side Validation on Every Request

The application never relies on MongoDB TTL index deletion as the sole security boundary. Every request executes an active validation pipeline:

```typescript
// Architectural verification pseudo-logic in session middleware
async function validateSession(req: Request, res: Response, next: NextFunction) {
  const rawToken = req.cookies.dbs_session;
  if (!rawToken) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED' } });

  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const session = await db.sessions.findOne({ sessionTokenHash: hash, isRevoked: false });

  if (!session) {
    res.clearCookie('dbs_session');
    return res.status(401).json({ success: false, error: { code: 'SESSION_INVALID' } });
  }

  const now = new Date();

  // 1. Absolute Lifetime Check
  if (now > session.absoluteExpiresAt) {
    await db.sessions.deleteOne({ _id: session._id });
    res.clearCookie('dbs_session');
    return res.status(401).json({ success: false, error: { code: 'SESSION_EXPIRED', message: 'Session expired. Please log in again.' } });
  }

  // 2. Idle Inactivity Check
  const idleThreshold = session.lastActivityAt.getTime() + (IDLE_TIMEOUT_MINUTES * 60 * 1000);
  if (now.getTime() > idleThreshold) {
    await db.sessions.deleteOne({ _id: session._id });
    res.clearCookie('dbs_session');
    return res.status(401).json({ success: false, error: { code: 'SESSION_IDLE_TIMEOUT', message: 'Session timed out due to inactivity.' } });
  }

  // 3. User & Employee Account Status Check
  const user = await db.users.findOne({ _id: session.userId, isActive: true, isDeleted: false });
  if (!user) {
    await db.sessions.deleteMany({ userId: session.userId });
    res.clearCookie('dbs_session');
    return res.status(403).json({ success: false, error: { code: 'ACCOUNT_DISABLED', message: 'Account is inactive.' } });
  }

  // 4. Update Inactivity Sliding Window (Throttled to once every 2 minutes to minimize DB writes)
  if (now.getTime() - session.lastActivityAt.getTime() > 2 * 60 * 1000) {
    await db.sessions.updateOne({ _id: session._id }, { $set: { lastActivityAt: now } });
  }

  req.user = user;
  req.session = session;
  next();
}
```

---

## 5. Session Rotation & Revocation Events

| Trigger Event | Session Handling Action | Security Objective |
|---|---|---|
| **User Sign-In** | **Regenerate Session:** Create brand new token; destroy any pre-authentication session. | Defeats session fixation attacks. |
| **Password Reset / Change** | **Global Revocation:** Delete all existing sessions for `userId` (`sessions.deleteMany({ userId })`). | Kills compromised attacker sessions upon credential change. |
| **Employee Deactivation** | **Instant Revocation:** Invalidate all active sessions immediately upon setting `employmentStatus: 'Terminated'` or `isActive: false`. | Prevents terminated staff from retaining access. |
| **Role / Privilege Escalation** | **Session Re-issuance:** Re-evaluate and issue updated session claims; force re-authentication for elevated administrative tiers. | Eliminates stale authorization caches. |
| **User Explicit Sign-Out** | **Single Session Deletion:** Deletes active session from database; clears client cookie. | Standard clean logout. |
| **Remote Session Termination** | **Selective Revocation:** User or Super Admin revokes specific session ID via `/api/auth/sessions/:id`. | Remotely disconnects stolen or untrusted devices. |

---

## 6. CSRF Mitigation Strategy

Although `SameSite=Lax` cookies provide strong default cross-site defense for top-level navigation, the CRM applies **defense-in-depth CSRF verification** on all state-modifying requests (`POST`, `PUT`, `PATCH`, `DELETE`):
1. **Origin & Referer Header Inspection:** Verifies that incoming requests match the authorized `FRONTEND_ORIGIN` (e.g. `https://crm.dreambytesolutions.com` or `http://localhost:3000` in dev).
2. **Custom Header Check:** Requests dispatched from Next.js client components include standard headers (e.g. `X-Requested-With: XMLHttpRequest` or `X-DBS-Client: CRM`), which cannot be forged across origins without triggering a CORS preflight failure.
