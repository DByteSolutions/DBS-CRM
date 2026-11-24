# Frontend Design System & Tokens Specification

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.5)

---

## 1. Visual Identity & Brand Foundations

The Dream Byte Solutions CRM visual style reflects an enterprise-grade SaaS experience:
- **Left Sidebar:** Dark navy (`#070B19` to `#0F172A`) with high-contrast text and luminous active badges.
- **Main Workspace:** Clean, airy surfaces (`#F8FAFC` background with pure `#FFFFFF` cards).
- **Brand Accents:** Smooth blue-purple gradients (`linear-gradient(135deg, #2563EB 0%, #4F46E5 50%, #7C3AED 100%)`).
- **Cards & Elevation:** Subtle borders (`#E2E8F0`) with soft shadows (`0 1px 3px 0 rgb(0 0 0 / 0.05)`).

---

## 2. Centralized Design Tokens

### 2.1 Color Palette

#### A. Brand & Accent Colors
| Token Name | Hex Code | Tailwind Utility | Visual Application |
|---|:---:|---|---|
| `brand-blue` | `#2563EB` | `bg-blue-600` / `text-blue-600` | Primary brand blue, action anchors |
| `brand-indigo` | `#4F46E5` | `bg-indigo-600` / `text-indigo-600` | Core accent, focus rings, interactive tabs |
| `brand-purple` | `#7C3AED` | `bg-purple-600` / `text-purple-600` | Secondary gradient anchor, Super Admin tags |
| `brand-gradient` | `linear-gradient` | `bg-brand-gradient` | Primary CTA buttons, active sidebar pill, brand avatars |

#### B. Sidebar Navy Palette
| Token Name | Hex Code | Tailwind Utility | Visual Application |
|---|:---:|---|---|
| `navy-950` | `#070B19` | `bg-navy-950` | Primary sidebar background, backdrop overlays |
| `navy-900` | `#0F172A` | `bg-navy-900` / `text-navy-900` | Sidebar headers, primary text on light surfaces |
| `navy-800` | `#1E293B` | `bg-navy-800` | Sidebar card containers, border dividers |
| `navy-700` | `#334155` | `text-slate-400` | Sidebar muted navigation icons & labels |

#### C. Surface & Background Colors
| Token Name | Hex Code | Tailwind Utility | Visual Application |
|---|:---:|---|---|
| `surface-light` | `#F8FAFC` | `bg-surface-light` | Global application workspace background |
| `surface-card` | `#FFFFFF` | `bg-white` | Content cards, modals, table bodies |
| `surface-subtle`| `#F1F5F9` | `bg-slate-100` | Table headers, secondary buttons, tags |
| `surface-border`| `#E2E8F0` | `border-surface-border` | Standard card and table borders |

#### D. Semantic Status Colors
| Semantic State | Base Text / Icon | Light Background | Border Accent |
|---|:---:|:---:|:---:|
| **Success** (`Won`, `Paid`, `Completed`) | `#059669` (`emerald-600`) | `#ECFDF5` (`emerald-50`) | `#A7F3D0` (`emerald-200`) |
| **Warning** (`Pending`, `In Review`, `Overdue Follow-up`) | `#D97706` (`amber-600`) | `#FFFBEB` (`amber-50`) | `#FDE68A` (`amber-200`) |
| **Danger / Error** (`Lost`, `Voided`, `Rejected`, `Locked`) | `#DC2626` (`red-600`) | `#FEF2F2` (`red-50`) | `#FECACA` (`red-200`) |
| **Info / Progress** (`In Progress`, `Contacted`, `Draft`) | `#2563EB` (`blue-600`) | `#EFF6FF` (`blue-50`) | `#BFDBFE` (`blue-200`) |
| **Privileged / Admin** (`Super Admin`, `HR`, `Confidential`) | `#7C3AED` (`purple-600`) | `#FAF5FF` (`purple-50`) | `#E9D5FF` (`purple-200`) |

---

### 2.2 Typography Scale
Standard system font stack utilizing Inter / modern sans-serif:
- **Display Heading:** `text-2xl` (`1.5rem` / `24px`), font-bold (`700`), leading-tight (`1.25`).
- **Section Heading:** `text-xl` (`1.25rem` / `20px`), font-bold (`700`), leading-snug.
- **Card / Modal Title:** `text-lg` (`1.125rem` / `18px`), font-bold (`700`), leading-normal.
- **Body Text:** `text-sm` (`0.875rem` / `14px`), font-normal (`400`) or font-semibold (`600`), leading-relaxed (`1.5`).
- **Helper / Meta Text:** `text-xs` (`0.75rem` / `12px`), font-medium (`500`), leading-normal.
- **Micro Badge / Monospace Code:** `text-[10px]` or `text-[11px]`, font-mono / font-bold (`700`), tracking-wider.

---

### 2.3 Spacing, Radius & Elevation Scale
- **Spacing Scale:** Standard 4px grid (`p-1` = 4px, `p-2` = 8px, `p-3` = 12px, `p-4` = 16px, `p-6` = 24px, `p-8` = 32px).
- **Border Radius:**
  - Badges & Pills: `rounded-full` (`9999px`)
  - Buttons & Inputs: `rounded-lg` (`8px`)
  - Cards & Tables: `rounded-xl` (`12px`)
  - Modals & Floating Dialogs: `rounded-2xl` (`16px`)
- **Shadow Scale:**
  - `shadow-sm`: Standard content cards (`0 1px 2px 0 rgb(0 0 0 / 0.05)`).
  - `shadow-md`: Interactive hover states and active buttons.
  - `shadow-xl` / `shadow-2xl`: Modals, popovers, and floating drawers.

---

## 3. Foundational UI Component Library

All components reside in `frontend/src/components/ui/` and adhere strictly to TypeScript prop contracts:

1. **`Button` (`Button.tsx`):** Supports `primary` (brand gradient), `secondary`, `outline`, `ghost`, and `danger` variants; `sm`, `md`, and `lg` sizing; integrated loading spinners; accessible keyboard focus rings.
2. **`Input` (`Input.tsx`):** Single-line input with left/right icon slots, error states, and accessible placeholder styling.
3. **`Textarea` (`Textarea.tsx`):** Multiline input for notes, updates, and requirements.
4. **`Badge` (`Badge.tsx`):** Status pills supporting `success`, `warning`, `danger`, `info`, `purple`, and `default`.
5. **`Card` (`Card.tsx`):** Composed container with `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, and `CardFooter`.
6. **`FormField` (`FormField.tsx`):** Form wrapper supplying labels, required asterisks (`*`), descriptions, and inline accessible error messages (`aria-invalid`).
7. **`Modal` (`Modal.tsx`):** Accessible dialog with backdrop blur, Escape key dismissal, scroll lock, and responsive sizing.
8. **`ConfirmDialog` (`ConfirmDialog.tsx`):** Standard confirmation modal for destructive operations (delete, convert, archive).
9. **`Tabs` (`Tabs.tsx`):** Underline tabs with count badges and keyboard navigation.
10. **`Table` (`Table.tsx`):** Composed tabular elements (`TableContainer`, `TableHeader`, `TableRow`, `TableHead`, `TableCell`, `TableBody`).
11. **`SearchInput` (`SearchInput.tsx`):** Search bar with clear button (`X`) and optional keyboard shortcut badge (`⌘K`).
12. **`Pagination` (`Pagination.tsx`):** Accessible pagination bar showing current entries, page numbers, and previous/next buttons.
13. **`Skeleton` (`Skeleton.tsx`):** Pulsing placeholder for asynchronous data loading.
14. **`Avatar` (`Avatar.tsx`):** User avatar rendering initials over gradient background or image with fallback.

---

## 4. Currency & Financial Data Formatting Standards

Dream Byte Solutions CRM operates strictly in Indian Rupees (INR / ₹) across all 13 modules.

### 4.1 Corporate Currency Standard
- **Default Currency:** Indian Rupee (`INR`)
- **Symbol:** `₹`
- **Formatting Locale:** `en-IN`
- **Numbering System:** Indian numbering system (Lakhs and Crores grouping).
  - Groups the rightmost 3 digits, then groups by 2 digits thereafter: `₹10,000`, `₹1,25,000` (1 Lakh 25 Thousand), `₹12,50,000` (12 Lakhs 50 Thousand), `₹1,25,00,000` (1 Crore 25 Lakhs).
- **Decimal Precision:** Whole rupee amounts omit decimal `.00`; fractional values display up to 2 decimal places (e.g. `₹25,500.50`).
- **Internal Storage Boundary:**
  - Minor units (paise) integer storage for backend transactions: `formatINRFromPaise(paise)` / `paiseToRupees(paise)` / `rupeesToPaise(rupees)`.
  - Major units (rupees) for user display and input forms: `formatINR(amount)`.

### 4.2 Application Scope Across Mandatory CRM Modules
1. **Sales Pipeline & Deals:** Expected deal values, weighted forecast, pipeline summaries.
2. **Client Management:** Contract value, total billing to date, overdue balances.
3. **Project Management:** Project budgets, milestone billing amounts, cost tracking.
4. **Quotations & Invoices:** Commercial proposal line items, GST calculations, net total, invoice amounts.
5. **Finance & Accounting:** Bank receipt records, accounts receivable aging, collected revenue.
6. **HR & Team Management:** Employee CTC, monthly salary compensation, payroll records.
7. **Reports & Analytics:** Revenue run-rate, quarterly ARR/MRR trends, financial KPI charts.
8. **Super Admin Dashboard:** Organization-wide financial health metrics.

