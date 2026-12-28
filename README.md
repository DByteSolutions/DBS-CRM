# Dream Byte Solutions — CRM Management System
 
A professional, scalable, secure, and production-oriented CRM Management System built for **Dream Byte Solutions**.
  
> **Note:** This is an enterprise CRM system engineered specifically for **Dream Byte Solutions** (not Dream Byte Studio).
  
---    
       
## Technology Stack      
  
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide React
- **Backend:** Node.js, Express.js, TypeScript 
- **Database (Planned):** MongoDB, Mongoose
- **Realtime (Planned):** Socket.IO for internal company communication
- **Validation:** Zod
- **Architecture:** Monorepo workspace with shared type definitions
 
---

## Design System & Theme Direction:-

The CRM follows a modern SaaS dashboard aesthetic:
- **Sidebar:** Dark navy (`#0F172A` / `#1E293B`)
- **Main Workspace:** Clean white/light surfaces (`#FFFFFF` / `#F8FAFC`)
- **Accent Elements:** Blue-purple linear gradients (`#2563EB` to `#7C3AED`)
- **Typography & Layout:** Clean typography, balanced professional spacing, fully responsive across desktop, tablet, and mobile.

---

## 13 Mandatory CRM Functional Modules

1. **Dashboard** — Executive KPIs, activity streams, and operational overview.
2. **Lead Management** — Inbound/outbound pipeline with daily team updates.
3. **Client Management** — Comprehensive client directories, contact history, and accounts.
4. **Sales Pipeline & Dealing Timeline** — Interactive sales stages and milestone tracking.
5. **Employee & Team Management** — Department rosters, roles, and resource allocations.
6. **Project Management** — Delivery timelines, deliverables, budgets, and project teams.
7. **Tasks, Follow-ups & Scheduling** — Task assignment, deadlines, and reminders.
8. **Quotations & Invoices** — Financial proposals, billing schedules, and payment tracking.
9. **Reports & Analytics** — Sales conversion, productivity metrics, and financial intelligence.
10. **Super Admin Management** — Access control, system settings, and audit logs.
11. **Internal Chat** *(Mandatory Core Module)* — Direct and project-linked real-time messaging.
12. **Data Collection** *(Mandatory Core Module)* — Raw contact harvesting and lead qualification intake.
13. **Resume Database** *(Mandatory Core Module)* — Talent repository, skill tagging, and CV management.

---

## Repository Structure

```text
dream-byte-solutions-crm/
│
├── frontend/                 # Next.js App Router Web Application
│   ├── src/
│   │   ├── app/              # Routes and page controllers
│   │   ├── components/       # Layout, shared UI, and module-specific components
│   │   ├── hooks/            # Reusable React hooks
│   │   ├── lib/              # Frontend utilities and API clients
│   │   ├── types/            # Frontend-specific types
│   │   └── mocks/            # Mock dataset definitions
│   └── public/               # Static assets
│
├── backend/                  # Express.js REST API & Realtime Service
│   └── src/
│       ├── config/           # Validated environment configuration
│       ├── modules/          # Domain-driven backend modules
│       ├── middleware/       # Error handling, security, and auth middleware
│       ├── services/         # Shared business logic services
│       ├── realtime/         # Socket.IO gateway and communication handlers
│       ├── jobs/             # Scheduled background tasks
│       └── utils/            # Logging, formatting, and helper utilities
│
├── shared/                   # Shared TypeScript models and contracts
│   └── types/                # Unified enums, interfaces, and API responses
│
├── docs/                     # Comprehensive architectural documentation
│   ├── ARCHITECTURE.md       # System design, data lifecycles, and security
│   ├── MODULES.md            # In-depth specification of all 13 modules
│   ├── ROUTES.md             # Complete CRM routing architecture
│   └── PERMISSIONS.md        # Role-based & resource-based access control matrix
│
├── .gitignore
├── package.json              # Monorepo workspace configuration
└── README.md
```

---

## Development Setup

### 1. Prerequisites
- Node.js >= 20.x
- npm >= 10.x

### 2. Installation
```bash
npm install for backend and frontend 
```

### 3. Environment Configuration
Copy example environment configurations:
```bash
cp frontend/.env.example frontend/.env.local
cp backend/.env.example backend/.env
```

### 4. Running Verification Commands
```bash
npm run type-check            # Run TypeScript checks across all workspaces
npm run build:frontend        # Validate Next.js production build
npm run build:backend         # Validate Express TypeScript compilation
```
