# MongoDB Indexing Strategy & Query Optimization

## Dream Byte Solutions — CRM Management System
**Document Version:** 1.0.0 (Phase 1 — Step 1.3)

---

## 1. Indexing Principles & Soft-Deletion Handling

### 1.1 Partial Unique Indexes for Soft-Deleted Records
When an entity is soft-deleted (`isDeleted: true`), its unique business fields (such as email, phone, company code, or invoice numbers) should not conflict with newly created active records.
- **Rule:** Every unique business index uses a **MongoDB Partial Filter Expression**:
  ```javascript
  { partialFilterExpression: { isDeleted: false } }
  ```
  This ensures strict uniqueness among active records while preserving historical soft-deleted records for auditing.

### 1.2 Strict Separation of Partial and Sparse Indexes (MongoDB Syntax Rule)
- **Critical Rule:** In MongoDB, **never combine `sparse: true` with `partialFilterExpression`** on a single index definition. Attempting to combine them triggers a database index build failure (`Cannot use sparse and partialFilterExpression in the same index`).
- **Best Practice:** Partial filter expressions supersede sparse indexes. To index only documents where an optional field exists, use `{ fieldName: { $exists: true } }` inside `partialFilterExpression` with `sparse: false` (or omitted).

### 1.2 Equality, Sort, Range (ESR) Rule
Compound indexes are ordered according to standard MongoDB performance best practices:
1. **Equality fields** first (e.g. `status: "Active"`, `assignedTo: employeeId`).
2. **Sort fields** second (e.g. `dueDate: 1`, `createdAt: -1`).
3. **Range fields** last (e.g. `dealValueMinor: { $gt: 100000 }`).

---

## 2. Comprehensive Index Inventory by Collection

---

### 2.1 Users & Authentication (`users`)

| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_users_email_uniq` | `{ email: 1 }` | Unique | User login lookup by email | `{ isDeleted: false }` |
| `idx_users_role_active` | `{ role: 1, isActive: 1 }` | Compound | Filter staff by role for permission evaluations | None |

---

### 2.2 Employees & Organization (`employees`)

| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_emp_id_uniq` | `{ employeeId: 1 }` | Unique | Employee code resolution | `{ isDeleted: false }` |
| `idx_emp_user_id_uniq` | `{ userId: 1 }` | Unique | 1-to-1 mapping from user account to employee profile | `{ isDeleted: false }` |
| `idx_emp_dept_status` | `{ department: 1, employmentStatus: 1 }` | Compound | Department rosters & public employee directory | `{ isDeleted: false }` |
| `idx_emp_manager` | `{ reportingManagerId: 1 }` | Single | Org hierarchy and manager team queries | None |

---

### 2.3 Data Collection (`prospects`)

| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_prsp_code_uniq` | `{ prospectCode: 1 }` | Unique | Human-readable code lookup | `{ isDeleted: false }` |
| `idx_prsp_email_key_uniq` | `{ "deduplication.emailKey": 1 }` | Unique Partial | Prevents duplicate prospect intake by email | `{ "deduplication.emailKey": { $exists: true }, isDeleted: false }` |
| `idx_prsp_phone_key_uniq` | `{ "deduplication.phoneKey": 1 }` | Unique Partial | Prevents duplicate prospect intake by phone | `{ "deduplication.phoneKey": { $exists: true }, isDeleted: false }` |
| `idx_prsp_domain_match` | `{ "deduplication.domainKey": 1, companyNormalized: 1 }` | Compound | Fast domain and company name duplicate matching | `{ isDeleted: false }` |
| `idx_prsp_status_date` | `{ verificationStatus: 1, collectionDate: -1 }` | Compound | Staging pipeline table and review queue | `{ isDeleted: false }` |
| `idx_prsp_collector` | `{ collectedBy: 1, collectionDate: -1 }` | Compound | Employee prospect intake quota reports | `{ isDeleted: false }` |

---

### 2.4 Lead Management (`leads` & `lead_activities`)

#### `leads`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_leads_code_uniq` | `{ leadCode: 1 }` | Unique | Lead code lookup | `{ isDeleted: false }` |
| `idx_leads_assigned_status` | `{ assignedTo: 1, status: 1, nextFollowUpDate: 1 }` | Compound | "My Leads" table, active follow-up calendar | `{ isDeleted: false }` |
| `idx_leads_team_status` | `{ assignedTeamId: 1, status: 1 }` | Compound | Team lead overview across squad leads | `{ isDeleted: false }` |
| `idx_leads_update_pending` | `{ assignedTo: 1, hasPendingDailyUpdate: 1 }` | Compound | Identifies reps needing to log daily updates | `{ isDeleted: false }` |

#### `lead_activities`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_lead_act_lead_time` | `{ leadId: 1, timestamp: -1 }` | Compound | Append-only chronological lead timeline | None |
| `idx_lead_act_author_time` | `{ authorId: 1, timestamp: -1 }` | Compound | Daily productivity logs per sales rep | None |

#### `daily_update_tracking`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_daily_update_emp_date` | `{ employeeId: 1, businessDate: 1 }` | Unique | Enforces 1 tracking record per employee per business day | None |
| `idx_daily_update_date_status` | `{ businessDate: 1, hasSubmittedUpdate: 1 }` | Compound | Manager dashboard alert for unsubmitted daily updates | None |

---

### 2.5 Client Management (`clients`)

| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_cli_code_uniq` | `{ clientCode: 1 }` | Unique | Client code lookup | `{ isDeleted: false }` |
| `idx_cli_name` | `{ companyName: 1 }` | Non-unique | Client directory search & alphabetical sorting | `{ isDeleted: false }` |
| `idx_cli_status_mgr` | `{ accountStatus: 1, accountManagerId: 1 }` | Compound | Account manager client portfolio | `{ isDeleted: false }` |

---

### 2.6 Sales Pipeline & Dealing Timeline (`deals` & `deal_activities`)

#### `deals`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_deals_code_uniq` | `{ dealCode: 1 }` | Unique | Deal code resolution | `{ isDeleted: false }` |
| `idx_deals_stage_close` | `{ stage: 1, expectedCloseDate: 1 }` | Compound | Kanban stage columns and revenue close forecasting | `{ isDeleted: false }` |
| `idx_deals_owner_stage` | `{ dealOwnerId: 1, stage: 1 }` | Compound | Sales rep quota and active deals | `{ isDeleted: false }` |
| `idx_deals_client` | `{ clientId: 1 }` | Single | Client profile deal history | `{ isDeleted: false }` |

#### `deal_activities`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_deal_act_timeline` | `{ dealId: 1, timestamp: -1 }` | Compound | Chronological Dealing Timeline feed | None |

---

### 2.7 Tasks & Scheduling (`tasks` & `calendar_events`)

#### `tasks`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_tasks_code_uniq` | `{ taskCode: 1 }` | Unique | Task code resolution | `{ isDeleted: false }` |
| `idx_tasks_assigned_due` | `{ assignedToId: 1, status: 1, dueDate: 1 }` | Compound | Employee "My Tasks" board & urgent deadline alerts | `{ isDeleted: false }` |
| `idx_tasks_entity` | `{ entityType: 1, entityId: 1 }` | Compound | Tasks linked to specific Lead, Project, or Client | `{ isDeleted: false }` |

#### `calendar_events`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_cal_part_time` | `{ participantIds: 1, startTime: 1, endTime: 1 }` | Multikey | Participant schedule conflicts & calendar view | None |
| `idx_cal_entity` | `{ entityType: 1, entityId: 1 }` | Compound | Linked calendar events | None |

---

### 2.8 Project Management (`projects` & `project_members`)

| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_prj_code_uniq` | `{ projectCode: 1 }` | Unique | Project code resolution | `{ isDeleted: false }` |
| `idx_prj_client` | `{ clientId: 1, status: 1 }` | Compound | Client active projects | `{ isDeleted: false }` |
| `idx_prj_pm_status` | `{ projectManagerId: 1, status: 1 }` | Compound | Project Manager portfolio dashboard | `{ isDeleted: false }` |
| `idx_prj_member_emp` | `{ employeeId: 1, projectId: 1 }` | Compound | Staff allocated project assignments | None |

---

### 2.9 Internal Chat (`conversations`, `conversation_members`, `messages`)

#### `conversation_members`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_chat_member_uniq` | `{ conversationId: 1, userId: 1 }` | Unique | Prevents duplicate channel membership | None |
| `idx_chat_user_conversations` | `{ userId: 1, unreadCount: -1 }` | Compound | User's active inbox and unread badges | None |

#### `messages`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_msg_conv_time` | `{ conversationId: 1, createdAt: -1 }` | Compound | High-performance reverse-chronological chat scroll | `{ isDeleted: false }` |
| `idx_msg_content_text` | `{ content: "text" }` | Text | Keyword message search inside conversation channels | None |

---

### 2.10 Quotations, Invoices & Payments (`quotations`, `invoices`, `payments`)

#### `quotations`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_quo_number_uniq` | `{ quotationNumber: 1 }` | Unique | Unique quotation number constraint | None |
| `idx_quo_client_status` | `{ clientId: 1, status: 1 }` | Compound | Client quotation history | None |
| `idx_quo_deal` | `{ dealId: 1, version: -1 }` | Compound | Deal active and historical quote revisions | None |

#### `invoices`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_inv_number_uniq` | `{ invoiceNumber: 1 }` | Unique | Sequential tax invoice number constraint | None |
| `idx_inv_quotation_uniq` | `{ originatingQuotationId: 1 }` | Unique Partial | Idempotency guard: enforces max 1 active invoice per quotation | `{ originatingQuotationId: { $type: "objectId" }, isDeleted: false }` |
| `idx_inv_client_status` | `{ clientId: 1, status: 1 }` | Compound | Client billing statement | `{ isDeleted: false }` |
| `idx_inv_status_due` | `{ status: 1, dueDate: 1 }` | Compound | Accounts receivable aging & overdue alerting | `{ isDeleted: false }` |

#### `payments`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_pay_receipt_uniq` | `{ paymentReceiptNumber: 1 }` | Unique | Receipt number uniqueness | None |
| `idx_pay_invoice` | `{ invoiceId: 1, paymentDate: -1 }` | Compound | Payments applied to an invoice | None |

---

### 2.11 Resume Database (`candidates` & `candidate_documents`)

#### `candidates`
| Index Name | Indexed Fields | Type | Purpose & Supported Query | Partial Condition |
|---|---|:---:|---|---|
| `idx_cand_code_uniq` | `{ candidateCode: 1 }` | Unique | Candidate identifier | `{ isDeleted: false }` |
| `idx_cand_email_uniq` | `{ emailNormalized: 1 }` | Unique | Prevents duplicate candidate applications | `{ isDeleted: false }` |
| `idx_cand_title_exp` | `{ targetJobTitle: 1, experienceYears: 1 }` | Compound | Candidate search by job title & experience filter | `{ isDeleted: false }` |
| `idx_cand_skills` | `{ skills: 1 }` | Multikey | Instant candidate search by skill tags (e.g. `React`, `Node.js`) | `{ isDeleted: false }` |
| `idx_cand_status` | `{ status: 1, updatedAt: -1 }` | Compound | Recruitment stage pipeline view | `{ isDeleted: false }` |
| `idx_cand_text_search` | `{ fullName: "text", targetJobTitle: "text", notes: "text" }` | Text | Full-text candidate keyword matching | None |

---

### 2.12 Audit Logs & Session Expiration

| Index Name | Collection | Indexed Fields | Type | Purpose |
|---|---|---|:---:|---|
| `idx_sessions_ttl` | `sessions` | `{ expiresAt: 1 }` | TTL | Automatically deletes expired session records (`expireAfterSeconds: 0`) |
| `idx_audit_res_time` | `audit_logs` | `{ resourceType: 1, resourceId: 1, timestamp: -1 }` | Compound | Entity audit history view |
| `idx_audit_actor_time` | `audit_logs` | `{ actorId: 1, timestamp: -1 }` | Compound | Employee administrative action audit |
| `idx_notif_ttl` | `notifications` | `{ createdAt: 1 }` | TTL | Automatically cleans up notifications older than 30 days (`expireAfterSeconds: 2592000`) |
