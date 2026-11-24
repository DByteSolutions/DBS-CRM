# Authentication & Access Control UX Flows

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.4)

---

## 1. UX Design Philosophy for Non-Technical Employees

> **Core Principle:** Authentication and security mechanisms must feel **approachable, fast, and completely friction-free**. Error messages must be reassuring and plain-spoken, never displaying cryptographic stack traces, cryptic error codes, or disorienting redirects.

---

## 2. Six Planned Authentication Screens & Workflows

---

### 2.1 Screen A: Login Page (`/login`)

#### User Journey
1. Employee navigates to the CRM root URL or opens an email notification link.
2. If unauthenticated, the user is presented with the branded Dream Byte Solutions login screen.
3. Enters their corporate email and password.
4. Clicks **Sign In**.
5. The system validates credentials and transitions them directly to their role-tailored dashboard.

#### Fields & Real-Time Validation
- **Work Email:** Type `email`. Trimmed, lowercase. Inline check verifies `@dreambytesolutions.com` or corporate domain format.
- **Password:** Type `password`. Includes accessible Show/Hide toggle button with eye icon.
- **Remember Me Checkbox:** Optional checkbox for trusted personal devices (sets 7-day session).
- **Forgot Password Link:** Prominent text link positioned immediately below or adjacent to the password input.

#### States & Micro-Interactions
- **Primary Action:** Large high-contrast button styled with blue-purple brand gradient (`bg-gradient-to-r from-blue-600 to-indigo-600`).
- **Loading State:** Button disables, displays an inline spinning loader with text: *"Signing in..."*. Input fields disable to prevent double submissions.
- **Error State:** High-contrast alert banner above fields with clear guidance: *"Invalid email or password. Please verify your credentials and try again."*
- **Lockout State:** Amber alert banner: *"Account temporarily locked due to 5 consecutive failed attempts. Please wait 15 minutes before retrying, or contact IT support."*

#### Accessibility & Responsiveness
- High contrast compliant with WCAG 2.1 AA (minimum 4.5:1 ratio).
- Form inputs have explicit `<label>` tags with `id` associations.
- Error announcements use `aria-live="polite"` for screen readers.
- Fully centered single-column layout on mobile (375px) with comfortable 48px tap targets.

---

### 2.2 Screen B: Forgot Password (`/forgot-password`)

#### User Journey
1. Employee clicks **Forgot Password?** on the login page.
2. Screen prompts: *"Enter your work email address, and we'll send you instructions to reset your password."*
3. Employee inputs email and clicks **Send Reset Instructions**.
4. System displays an anti-enumeration neutral confirmation screen.

#### States & Micro-Interactions
- **Neutral Success State:** Green success banner: *"If an active account exists for this email, we've dispatched a password reset link. Please check your inbox and spam folder."*
- **Return Shortcut:** Clear secondary link: *“← Back to Sign In”*.
- **Expired Token Screen:** If the reset link in the email is opened after 30 minutes, an intuitive screen displays: *"This password reset link has expired. For your security, reset links are valid for 30 minutes. Request a new link below."* with a 1-click **Request New Link** button.

---

### 2.3 Screen C: Role-Based Landing Page (Smart Redirect)

#### User Journey
Upon successful authentication, the backend supplies the user's role, and the router directs the employee to their highest-priority operational view:
- **`SUPER_ADMIN`:** Lands on `/dashboard` with executive overview & administrative quick shortcuts.
- **`SALES_MANAGER`:** Lands on `/dashboard` filtered to sales pipeline velocity & team lead quota gauges.
- **`PROJECT_MANAGER`:** Lands on `/projects` or `/dashboard` prioritizing active project milestone deadlines.
- **`EMPLOYEE` (Sales Rep / Dev):** Lands on `/dashboard` filtered strictly to **"My Action Items Today"** (assigned leads, tasks due today).
- **`HR`:** Lands on `/admin/resumes` or `/team` with recruitment and onboarding highlights.
- **`FINANCE`:** Lands on `/admin/finance` highlighting overdue invoices and pending quote approvals.

---

### 2.4 Screen D: Unauthorized Access (`/unauthorized` or 403 Fallback)

#### User Journey
An employee clicks a link shared by a colleague for a module outside their authorized scope (e.g. an Employee clicking an `/admin/settings` link).

#### Visual Design & Content
- Clean, reassuring card layout with an informational shield icon (never an alarming red error screen).
- **Headline:** *"Access Restricted"*
- **Suggested Wording:**  
  > *"You don't have permission to view this page. Contact your administrator if you need access."*
- **Context Details:** Clean subtext indicating the current logged-in role: *"Logged in as Ananya Gupta (Employee)"*.
- **Primary Action Button:** *"Return to My Dashboard"* (links cleanly to `/dashboard`).
- **Secondary Action Button:** *"Back to Previous Page"*.

---

### 2.5 Screen E: Session Expired (In-Memory Draft Preservation)

#### User Journey
An employee leaves their laptop idle for over 60 minutes while drafting a lead update or task description. Upon returning and interacting with the page, the session timeout is triggered.

#### UX Prevention of Work Loss & Storage Security
- Instead of wiping the page content and kicking the employee out abruptly:
  1. A focused **Session Expired Modal Dialog** appears over the dimmed active workspace.
  2. In-flight form draft content is retained strictly **in-memory within the active React component state tree** (it is explicitly **NOT** written to unencrypted `localStorage` or `sessionStorage`, eliminating confidential client data leakage on shared or unattended office workstations).
  3. Modal displays:  
     > *"Your session timed out due to 60 minutes of inactivity. Please enter your password (and MFA token if enabled) to resume your current work."*
  4. Employee types password and clicks **Unlock & Continue**.
  5. The API re-establishes a fresh authenticated session cookie via `/api/auth/login` without reloading the page, seamlessly preserving in-memory draft inputs.
  6. *Security Fallback:* If the user navigates away, explicitly logs out, or reloads the browser, volatile in-memory form state is securely discarded as expected. Complete recovery is never falsely promised if the browser context is terminated.

---

### 2.6 Screen F: Account Disabled

#### User Journey
A former employee or temporarily suspended account attempts to sign in.

#### Visual Design & Content
- Professional, neutral alert message:
  > *"This account is currently inactive. Please contact Dream Byte Solutions HR or your system administrator for assistance."*
- Neutral tone avoids revealing internal security flags, disciplinary notes, or administrative reasons.
- Action button: *"Return to Sign In"*.
