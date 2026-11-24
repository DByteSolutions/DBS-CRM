# Frontend Usability Standards & Accessibility Guidelines

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.5)

---

## 1. Golden Usability Rules (Highest UX Priority)

The Dream Byte Solutions CRM is engineered for immediate employee productivity. Employees with limited technical background must feel confident operating every module without specialized training.

### Rule 1: Clear, Plain-English Navigation
- Use recognizable, natural labels: **"My Leads"**, **"Add Prospect"**, **"My Tasks"**, **"Team Chat"**, **"Clients"**, **"Projects"**, **"Resume Search"**.
- Ambiguous single icons without labels are forbidden in primary navigation.
- Active pages are clearly highlighted with high-contrast gradient pills so employees always know where they are.

### Rule 2: Minimum Steps (The 2-Click Principle)
- Common daily actions must be reachable within **2 to 3 clicks** from anywhere in the CRM:
  - *Logging a Lead Update:* Sidebar → Leads → Click Lead → Enter Note (3 interactions).
  - *Changing Task Status:* Sidebar → Tasks → 1-click status badge on row (2 interactions).
  - *Direct Message a Colleague:* Sidebar → Chat → Select Name (2 interactions).
- Eliminate deep nested modals and redundant confirmation steps for low-risk actions.

### Rule 3: Consistent Form Ergonomics
- **Order of Importance:** Critical fields first (Contact Name, Phone, Email, Status); optional metadata below.
- **Explicit Requirement:** Mandatory fields marked with red asterisk (`*`); optional fields clearly denoted.
- **Helpful Placeholders:** Provide realistic examples (e.g. `e.g. Acme Corp`, `e.g. +1 415 555 2671`).
- **Inline Validation:** Errors appear immediately below the affected field with clear guidance, never as a generic top-of-page alert.
- **Draft Preservation:** In-memory drafts are preserved during session expiration modals to prevent work loss.

### Rule 4: Predictable Page Layout Pattern
Every major module follows an identical visual rhythm:
```
+-----------------------------------------------------------------------------------+
| Page Title & Subtitle                                         [ Primary Action ]  |
| Breadcrumb Navigation                                                             |
+-----------------------------------------------------------------------------------+
| [ Search Input ]      [ Filter Dropdown ]   [ Filter Dropdown ]    [ Clear All ]  |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                                Main Content Area                                  |
|                      (Table, Kanban Board, or Card Grid)                          |
|                                                                                   |
+-----------------------------------------------------------------------------------+
| Showing 1 - 25 of 142 records                                [ < Prev ] [ Next > ]|
+-----------------------------------------------------------------------------------+
```

### Rule 5: Zero Confusing Actions & Silent Failures
- Disabled controls must include a descriptive tooltip or subtitle explaining why they are unavailable.
- Every state-modifying action (Save, Update, Delete, Convert) triggers an immediate, visible confirmation banner.

---

## 2. Accessibility Standards (WCAG 2.2 Level AA Compliance)

1. **Color Contrast:**
   - Normal text ($<18\text{pt}$): Contrast ratio of at least **4.5:1** against its background.
   - Large text ($\ge 18\text{pt}$ or bold $\ge 14\text{pt}$): Contrast ratio of at least **3:1**.
   - Interactive borders & icons: Minimum **3:1** against adjacent surfaces.
   - Status indicators pair color with text or icons (e.g. Green dot + *"Active"* label) so information is never conveyed by color alone.
2. **Keyboard Accessibility:**
   - Every interactive element (Buttons, Links, Inputs, Tabs, Modals) is reachable and operable via standard `Tab`, `Shift+Tab`, `Enter`, and `Space`.
   - Modals trap focus while open and close reliably on `Escape` key press.
   - Visible focus indicator: High-contrast focus ring (`focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2`).
3. **Screen Reader Optimization:**
   - Semantic HTML elements (`<header>`, `<nav>`, `<main>`, `<aside>`, `<table`, `<th>`).
   - Accessible ARIA labels (`aria-label`, `aria-expanded`, `aria-haspopup`, `aria-current="page"`).
   - Form inputs tied directly to `<label>` elements via matching `htmlFor` and `id`.
4. **Touch & Mobile Targets:**
   - Interactive controls provide a minimum touch target size of **$44 \times 44\text{px}$** on touchscreens to prevent accidental mis-taps.
5. **Reduced Motion:**
   - Respects `prefers-reduced-motion: reduce` by disabling non-essential transitions and pulsing animations.

---

## 3. Responsive Breakpoint Standards

| Breakpoint | Pixel Width | Layout Adaptation |
|---|:---:|---|
| **Desktop** | $\ge 1024\text{px}$ (1440px target) | Persistent sidebar (`w-64` expanded, `w-20` collapsed), full multi-column tables, top header with global search bar. |
| **Tablet** | $768\text{px} - 1023\text{px}$ | Adaptive sidebar, responsive table containers with horizontal scroll, stacked page headers. |
| **Mobile** | $< 768\text{px}$ (375px target) | Off-canvas drawer sidebar with backdrop blur, single-column stacked forms, card-based table representations, full-width touch buttons. |

---

## 4. Financial Inputs & Currency UX Standards

1. **Standard Currency Indicator:**
   - Every financial input field must feature a leading `₹` prefix or clearly state `(in ₹ / INR)` in the field label or description.
   - Ambiguous currency symbols (like `$` or bare numbers without currency context) are strictly prohibited.
2. **Indian Number Formatting Feedback:**
   - Display fields and summaries must format numeric amounts with `Intl.NumberFormat('en-IN')` to display Lakhs (`L`) and Crores (`Cr`) notation familiar to Indian employees and clients.
3. **Explicit Rupee vs. Paise Boundary:**
   - Users always interact in Rupees (₹); the system handles internal paise conversions at API boundaries without user friction.
4. **Monetary Value Integrity:**
   - Under no circumstances may monetary values be accidentally multiplied or divided by 100 during frontend display passes. Minor unit conversions are performed solely at designated API mapping boundaries.

