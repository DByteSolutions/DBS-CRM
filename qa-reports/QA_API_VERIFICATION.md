# API verification

PASS applies to the specific live HTTP case linked in the evidence column. Guard and handler details are in the inventory JSON. NOT TESTED means not individually reconciled to live assertions in this endpoint matrix. The separate backend JSON includes additional executed API assertions.

| Method | Declared path | Status | Source | Evidence |
| --- | --- | --- | --- | --- |
| GET | /api/v1/admin/access-requests | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:27 | — |
| GET | /api/v1/admin/access-requests/summary | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:35 | — |
| POST | /api/v1/admin/access-requests/:id/approve | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:42 | — |
| POST | /api/v1/admin/access-requests/:id/reject | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:54 | — |
| POST | /api/v1/admin/access-requests/:id/request-changes | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:66 | — |
| POST | /api/v1/access-requests | NOT TESTED | backend/src/modules/access-requests/accessRequests.routes.ts:81 | — |
| GET | /api/v1/admin/accounts | PASS | backend/src/modules/accounts/accounts.routes.ts:36 | [B30](evidence/browser-admin-team.jsonl) |
| GET | /api/v1/admin/accounts/summary | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:44 | — |
| POST | /api/v1/admin/accounts/:id/resend-invite | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:51 | — |
| GET | /api/v1/admin/accounts/:id | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:60 | — |
| GET | /api/v1/admin/accounts/:id/effective-permissions | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:68 | — |
| POST | /api/v1/admin/accounts/provision | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:76 | — |
| PATCH | /api/v1/admin/accounts/:id/status | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:85 | — |
| POST | /api/v1/admin/accounts/:id/revoke-sessions | NOT TESTED | backend/src/modules/accounts/accounts.routes.ts:97 | — |
| GET | /api/v1/admin/profile | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:50 | — |
| PATCH | /api/v1/admin/profile | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:51 | — |
| POST | /api/v1/admin/profile/avatar | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:57 | — |
| DELETE | /api/v1/admin/profile/avatar | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:63 | — |
| GET | /api/v1/admin/profile/security | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:66 | — |
| POST | /api/v1/admin/profile/change-password | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:67 | — |
| POST | /api/v1/admin/profile/mfa/enroll | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:74 | — |
| POST | /api/v1/admin/profile/mfa/verify | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:75 | — |
| POST | /api/v1/admin/profile/mfa/disable | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:82 | — |
| PATCH | /api/v1/admin/profile/security-preferences | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:89 | — |
| GET | /api/v1/admin/profile/preferences | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:97 | — |
| PATCH | /api/v1/admin/profile/preferences | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:98 | — |
| GET | /api/v1/admin/profile/portal-settings | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:106 | — |
| PATCH | /api/v1/admin/profile/portal-settings | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:111 | — |
| GET | /api/v1/admin/profile/portal-settings/logo | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:118 | — |
| POST | /api/v1/admin/profile/portal-settings/logo | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:119 | — |
| DELETE | /api/v1/admin/profile/portal-settings/logo | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:126 | — |
| POST | /api/v1/admin/profile/sessions/:id/revoke | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:134 | — |
| POST | /api/v1/admin/profile/sessions/revoke-others | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:140 | — |
| GET | /api/v1/admin/profile/login-history | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:141 | — |
| GET | /api/v1/admin/profile/activity | NOT TESTED | backend/src/modules/admin-profile/adminProfile.routes.ts:146 | — |
| GET | /api/v1/users/me/preferences | NOT TESTED | backend/src/modules/admin-profile/userPreferences.routes.ts:23 | — |
| PATCH | /api/v1/users/me/preferences | NOT TESTED | backend/src/modules/admin-profile/userPreferences.routes.ts:35 | — |
| GET | /api/v1/attendance/me | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:48 | — |
| GET | /api/v1/attendance/me/today | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:51 | — |
| GET | /api/v1/attendance/network-status | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:54 | — |
| POST | /api/v1/attendance/verify-office-network | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:55 | — |
| POST | /api/v1/attendance/me/checkout | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:63 | — |
| GET | /api/v1/attendance/me/history | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:66 | — |
| GET | /api/v1/attendance/daily | PASS | backend/src/modules/attendance/attendance.routes.ts:68 | [B19](evidence/browser-live.jsonl) |
| GET | /api/v1/attendance/monthly | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:75 | — |
| GET | /api/v1/attendance/corrections | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:82 | — |
| POST | /api/v1/attendance/mark | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:89 | — |
| POST | /api/v1/attendance/bulk-mark | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:97 | — |
| POST | /api/v1/attendance/correct | NOT TESTED | backend/src/modules/attendance/attendance.routes.ts:105 | — |
| GET | /api/v1/admin/audit | NOT TESTED | backend/src/modules/audit/audit.routes.ts:14 | — |
| GET | /api/v1/admin/audit/export | NOT TESTED | backend/src/modules/audit/audit.routes.ts:15 | — |
| GET | /api/v1/admin/audit/:id | NOT TESTED | backend/src/modules/audit/audit.routes.ts:16 | — |
| GET | /api/v1/auth/csrf | NOT TESTED | backend/src/modules/auth/auth.routes.ts:37 | — |
| POST | /api/v1/auth/login | PASS | backend/src/modules/auth/auth.routes.ts:39 | [B02](evidence/browser-live.jsonl) · [B03](evidence/browser-live.jsonl) · [B06](evidence/browser-live.jsonl) |
| POST | /api/v1/auth/setup-account/validate | NOT TESTED | backend/src/modules/auth/auth.routes.ts:47 | — |
| POST | /api/v1/auth/setup-account | NOT TESTED | backend/src/modules/auth/auth.routes.ts:55 | — |
| POST | /api/v1/auth/logout | PASS | backend/src/modules/auth/auth.routes.ts:63 | [B05](evidence/browser-live.jsonl) |
| POST | /api/v1/auth/logout-all | NOT TESTED | backend/src/modules/auth/auth.routes.ts:64 | — |
| GET | /api/v1/auth/me | PASS | backend/src/modules/auth/auth.routes.ts:65 | [B03](evidence/browser-live.jsonl) · [B06](evidence/browser-live.jsonl) · [R-EMPLOYEE](evidence/api-live-rerun.jsonl) |
| GET | /api/v1/auth/sessions | NOT TESTED | backend/src/modules/auth/auth.routes.ts:66 | — |
| POST | /api/v1/auth/mfa/enroll | NOT TESTED | backend/src/modules/auth/auth.routes.ts:70 | — |
| POST | /api/v1/auth/mfa/verify-enrollment | NOT TESTED | backend/src/modules/auth/auth.routes.ts:78 | — |
| GET | /api/v1/calendar/events | PASS | backend/src/modules/calendar/calendar.routes.ts:19 | [B22](evidence/browser-live-rerun.jsonl) |
| GET | /api/v1/calendar/related-records | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:20 | — |
| GET | /api/v1/calendar/my-attendance | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:21 | — |
| POST | /api/v1/calendar/activities | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:23 | — |
| POST | /api/v1/calendar/events/:id/reschedule | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:30 | — |
| POST | /api/v1/calendar/events/:id/complete | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:37 | — |
| POST | /api/v1/calendar/events/:id/cancel | NOT TESTED | backend/src/modules/calendar/calendar.routes.ts:44 | — |
| GET | /api/v1/candidates/overview | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:47 | — |
| GET | /api/v1/candidates/imports | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:53 | — |
| POST | /api/v1/candidates/imports | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:59 | — |
| GET | /api/v1/candidates/activity | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:67 | — |
| POST | /api/v1/candidates/bulk | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:73 | — |
| GET | /api/v1/candidates/talent-pools | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:81 | — |
| POST | /api/v1/candidates/talent-pools | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:87 | — |
| POST | /api/v1/candidates/talent-pools/:poolId/members | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:95 | — |
| DELETE | /api/v1/candidates/talent-pools/:poolId/members/:candidateId | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:103 | — |
| GET | /api/v1/candidates/saved-views | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:110 | — |
| POST | /api/v1/candidates/saved-views | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:116 | — |
| DELETE | /api/v1/candidates/saved-views/:viewId | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:124 | — |
| GET | /api/v1/candidates | PASS | backend/src/modules/candidates/candidates.routes.ts:131 | [B20](evidence/browser-targeted-retry.jsonl) · [R-HR](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/candidates | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:138 | — |
| GET | /api/v1/candidates/:id | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:146 | — |
| PATCH | /api/v1/candidates/:id | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:153 | — |
| PATCH | /api/v1/candidates/:id/stage | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:161 | — |
| POST | /api/v1/candidates/:id/notes | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:169 | — |
| POST | /api/v1/candidates/:id/resumes | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:177 | — |
| GET | /api/v1/candidates/:id/resumes/:resumeId | NOT TESTED | backend/src/modules/candidates/candidates.routes.ts:185 | — |
| GET | /api/v1/chat/stream | NOT TESTED | backend/src/modules/chat/chat.routes.ts:32 | — |
| GET | /api/v1/chat/search | NOT TESTED | backend/src/modules/chat/chat.routes.ts:33 | — |
| GET | /api/v1/chat/attachments/:messageId/:attachmentId | NOT TESTED | backend/src/modules/chat/chat.routes.ts:34 | — |
| GET | /api/v1/chat/conversations | PASS | backend/src/modules/chat/chat.routes.ts:37 | [B23](evidence/browser-live.jsonl) |
| POST | /api/v1/chat/conversations | PASS | backend/src/modules/chat/chat.routes.ts:38 | [A05](evidence/api-live-rerun.jsonl) |
| GET | /api/v1/chat/conversations/:id | NOT TESTED | backend/src/modules/chat/chat.routes.ts:44 | — |
| PATCH | /api/v1/chat/conversations/:id | NOT TESTED | backend/src/modules/chat/chat.routes.ts:45 | — |
| POST | /api/v1/chat/conversations/:id/members | NOT TESTED | backend/src/modules/chat/chat.routes.ts:53 | — |
| DELETE | /api/v1/chat/conversations/:id/members/:employeeId | NOT TESTED | backend/src/modules/chat/chat.routes.ts:59 | — |
| GET | /api/v1/chat/conversations/:id/messages | PASS | backend/src/modules/chat/chat.routes.ts:67 | [A05](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/chat/conversations/:id/messages | PASS | backend/src/modules/chat/chat.routes.ts:68 | [A05](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/chat/conversations/:id/attachments | NOT TESTED | backend/src/modules/chat/chat.routes.ts:74 | — |
| POST | /api/v1/chat/conversations/:id/read | NOT TESTED | backend/src/modules/chat/chat.routes.ts:80 | — |
| POST | /api/v1/chat/conversations/:id/pin | NOT TESTED | backend/src/modules/chat/chat.routes.ts:85 | — |
| POST | /api/v1/chat/conversations/:id/typing | NOT TESTED | backend/src/modules/chat/chat.routes.ts:91 | — |
| POST | /api/v1/chat/conversations/:id/call-signal | NOT TESTED | backend/src/modules/chat/chat.routes.ts:96 | — |
| POST | /api/v1/chat/messages/:id/reactions | NOT TESTED | backend/src/modules/chat/chat.routes.ts:103 | — |
| PATCH | /api/v1/chat/messages/:id | NOT TESTED | backend/src/modules/chat/chat.routes.ts:108 | — |
| DELETE | /api/v1/chat/messages/:id | NOT TESTED | backend/src/modules/chat/chat.routes.ts:114 | — |
| GET | /api/v1/clients/kpis | NOT TESTED | backend/src/modules/clients/client.routes.ts:12 | — |
| GET | /api/v1/clients/export | NOT TESTED | backend/src/modules/clients/client.routes.ts:13 | — |
| GET | /api/v1/clients | PASS | backend/src/modules/clients/client.routes.ts:16 | [B14](evidence/browser-live-rerun.jsonl) · [A06](evidence/api-payment-approved.jsonl) |
| POST | /api/v1/clients | PASS | backend/src/modules/clients/client.routes.ts:17 | [A09](evidence/api-cross-module.jsonl) |
| GET | /api/v1/clients/:id | NOT TESTED | backend/src/modules/clients/client.routes.ts:18 | — |
| PATCH | /api/v1/clients/:id | NOT TESTED | backend/src/modules/clients/client.routes.ts:19 | — |
| PATCH | /api/v1/clients/:id/status | NOT TESTED | backend/src/modules/clients/client.routes.ts:20 | — |
| POST | /api/v1/clients/:id/contacts | NOT TESTED | backend/src/modules/clients/client.routes.ts:21 | — |
| POST | /api/v1/clients/:id/notes | NOT TESTED | backend/src/modules/clients/client.routes.ts:22 | — |
| POST | /api/v1/clients/:id/tasks | NOT TESTED | backend/src/modules/clients/client.routes.ts:23 | — |
| PATCH | /api/v1/clients/:id/tasks/:taskId/toggle | NOT TESTED | backend/src/modules/clients/client.routes.ts:24 | — |
| GET | /api/v1/dashboard/workspace | PASS | backend/src/modules/dashboard/dashboard.routes.ts:18 | [B12](evidence/browser-live-rerun.jsonl) |
| GET | /api/v1/dashboard/admin-overview | NOT TESTED | backend/src/modules/dashboard/dashboard.routes.ts:19 | — |
| GET | /api/v1/dashboard/search | NOT TESTED | backend/src/modules/dashboard/dashboard.routes.ts:20 | — |
| GET | /api/v1/dashboard/preferences | NOT TESTED | backend/src/modules/dashboard/dashboard.routes.ts:21 | — |
| PATCH | /api/v1/dashboard/preferences | NOT TESTED | backend/src/modules/dashboard/dashboard.routes.ts:22 | — |
| GET | /api/v1/data-collection/public/forms/:slug | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:12 | — |
| POST | /api/v1/data-collection/public/forms/:slug/submit | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:13 | — |
| GET | /api/v1/data-collection/webhooks/meta | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:16 | — |
| POST | /api/v1/data-collection/webhooks/meta | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:17 | — |
| GET | /api/v1/data-collection/webhooks/meta/status | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:25 | — |
| POST | /api/v1/data-collection/webhooks/meta/simulate | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:30 | — |
| GET | /api/v1/data-collection/assignees | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:37 | — |
| GET | /api/v1/data-collection/prospects | PASS | backend/src/modules/data-collection/data-collection.routes.ts:43 | [B10](evidence/browser-live-rerun.jsonl) |
| GET | /api/v1/data-collection/prospects/export | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:48 | — |
| POST | /api/v1/data-collection/prospects | PASS | backend/src/modules/data-collection/data-collection.routes.ts:53 | [A01](evidence/api-live.jsonl) · [A02](evidence/api-live.jsonl) |
| GET | /api/v1/data-collection/prospects/:id | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:59 | — |
| PATCH | /api/v1/data-collection/prospects/:id | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:64 | — |
| POST | /api/v1/data-collection/prospects/:id/verify | PASS | backend/src/modules/data-collection/data-collection.routes.ts:70 | [B11](evidence/browser-live-rerun.jsonl) · [A02](evidence/api-live.jsonl) · [A08](evidence/api-finance-persistence.jsonl) |
| POST | /api/v1/data-collection/prospects/:id/resolve-duplicate | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:76 | — |
| POST | /api/v1/data-collection/prospects/:id/notes | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:82 | — |
| POST | /api/v1/data-collection/prospects/:id/convert | PASS | backend/src/modules/data-collection/data-collection.routes.ts:88 | [A02](evidence/api-live.jsonl) |
| GET | /api/v1/data-collection/forms | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:98 | — |
| POST | /api/v1/data-collection/forms | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:103 | — |
| GET | /api/v1/data-collection/forms/:id | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:109 | — |
| PATCH | /api/v1/data-collection/forms/:id | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:114 | — |
| POST | /api/v1/data-collection/forms/:id/duplicate | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:120 | — |
| DELETE | /api/v1/data-collection/forms/:id | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:126 | — |
| POST | /api/v1/data-collection/import/validate | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:136 | — |
| POST | /api/v1/data-collection/import/execute | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:142 | — |
| GET | /api/v1/data-collection/import/jobs | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:148 | — |
| GET | /api/v1/data-collection/sources | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:157 | — |
| POST | /api/v1/data-collection/sources | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:162 | — |
| PATCH | /api/v1/data-collection/sources/:id/toggle | NOT TESTED | backend/src/modules/data-collection/data-collection.routes.ts:168 | — |
| GET | /api/v1/deals/kpis | NOT TESTED | backend/src/modules/deals/deal.routes.ts:12 | — |
| GET | /api/v1/deals/forecast | NOT TESTED | backend/src/modules/deals/deal.routes.ts:13 | — |
| GET | /api/v1/deals/export | NOT TESTED | backend/src/modules/deals/deal.routes.ts:14 | — |
| GET | /api/v1/deals | PASS | backend/src/modules/deals/deal.routes.ts:17 | [B15](evidence/browser-live.jsonl) |
| POST | /api/v1/deals | PASS | backend/src/modules/deals/deal.routes.ts:18 | [A09](evidence/api-cross-module.jsonl) |
| GET | /api/v1/deals/:id | NOT TESTED | backend/src/modules/deals/deal.routes.ts:19 | — |
| PATCH | /api/v1/deals/:id | NOT TESTED | backend/src/modules/deals/deal.routes.ts:20 | — |
| PATCH | /api/v1/deals/:id/stage | NOT TESTED | backend/src/modules/deals/deal.routes.ts:21 | — |
| POST | /api/v1/deals/:id/won | PASS | backend/src/modules/deals/deal.routes.ts:22 | [A09](evidence/api-cross-module.jsonl) |
| POST | /api/v1/deals/:id/lost | NOT TESTED | backend/src/modules/deals/deal.routes.ts:23 | — |
| POST | /api/v1/deals/:id/link-client | PASS | backend/src/modules/deals/deal.routes.ts:24 | [A09](evidence/api-cross-module.jsonl) |
| POST | /api/v1/deals/:id/create-client | NOT TESTED | backend/src/modules/deals/deal.routes.ts:31 | — |
| POST | /api/v1/deals/:id/notes | NOT TESTED | backend/src/modules/deals/deal.routes.ts:38 | — |
| POST | /api/v1/deals/:id/tasks | NOT TESTED | backend/src/modules/deals/deal.routes.ts:39 | — |
| GET | /api/v1/employee-documents/summary | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:46 | — |
| GET | /api/v1/employee-documents/types | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:52 | — |
| POST | /api/v1/employee-documents/types | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:58 | — |
| PATCH | /api/v1/employee-documents/types/:typeId | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:66 | — |
| GET | /api/v1/employee-documents/activity | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:74 | — |
| GET | /api/v1/employee-documents/export | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:81 | — |
| POST | /api/v1/employee-documents/bulk | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:87 | — |
| GET | /api/v1/employee-documents | PASS | backend/src/modules/employee-documents/employeeDocuments.routes.ts:95 | [B21](evidence/browser-live.jsonl) |
| POST | /api/v1/employee-documents | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:102 | — |
| GET | /api/v1/employee-documents/:id | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:110 | — |
| GET | /api/v1/employee-documents/:id/download | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:117 | — |
| POST | /api/v1/employee-documents/:id/verify | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:124 | — |
| POST | /api/v1/employee-documents/:id/reject | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:132 | — |
| POST | /api/v1/employee-documents/:id/request-replacement | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:140 | — |
| POST | /api/v1/employee-documents/:id/replace | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:148 | — |
| PATCH | /api/v1/employee-documents/:id/expiry | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:156 | — |
| PATCH | /api/v1/employee-documents/:id/category | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:164 | — |
| DELETE | /api/v1/employee-documents/:id | NOT TESTED | backend/src/modules/employee-documents/employeeDocuments.routes.ts:172 | — |
| GET | /api/v1/employee-requests/summary | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:31 | — |
| GET | /api/v1/employee-requests/types | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:37 | — |
| GET | /api/v1/employee-requests | PASS | backend/src/modules/employee-requests/employeeRequests.routes.ts:39 | [B09](evidence/browser-live.jsonl) · [A03](evidence/api-live.jsonl) |
| POST | /api/v1/employee-requests | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:45 | — |
| GET | /api/v1/employee-requests/:id | PASS | backend/src/modules/employee-requests/employeeRequests.routes.ts:53 | [A03](evidence/api-live.jsonl) |
| GET | /api/v1/employee-requests/:id/history | PASS | backend/src/modules/employee-requests/employeeRequests.routes.ts:59 | [A03](evidence/api-live.jsonl) |
| POST | /api/v1/employee-requests/:id/approve | PASS | backend/src/modules/employee-requests/employeeRequests.routes.ts:65 | [A03](evidence/api-live.jsonl) |
| POST | /api/v1/employee-requests/:id/reject | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:72 | — |
| POST | /api/v1/employee-requests/:id/request-info | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:79 | — |
| POST | /api/v1/employee-requests/:id/cancel | NOT TESTED | backend/src/modules/employee-requests/employeeRequests.routes.ts:86 | — |
| GET | /api/v1/employees/summary | NOT TESTED | backend/src/modules/employees/employees.routes.ts:50 | — |
| PATCH | /api/v1/employees/bulk-status | NOT TESTED | backend/src/modules/employees/employees.routes.ts:56 | — |
| POST | /api/v1/employees/bulk-team | NOT TESTED | backend/src/modules/employees/employees.routes.ts:64 | — |
| GET | /api/v1/employees | PASS | backend/src/modules/employees/employees.routes.ts:72 | [B08](evidence/browser-live.jsonl) |
| POST | /api/v1/employees | NOT TESTED | backend/src/modules/employees/employees.routes.ts:79 | — |
| GET | /api/v1/employees/hr-records | PASS | backend/src/modules/employees/employees.routes.ts:87 | [R-HR](evidence/api-live-rerun.jsonl) · [R-EMPLOYEE](evidence/api-live-rerun.jsonl) |
| GET | /api/v1/employees/:id | NOT TESTED | backend/src/modules/employees/employees.routes.ts:93 | — |
| PATCH | /api/v1/employees/:id | NOT TESTED | backend/src/modules/employees/employees.routes.ts:100 | — |
| POST | /api/v1/employees/:id/hr-record | NOT TESTED | backend/src/modules/employees/employees.routes.ts:111 | — |
| PATCH | /api/v1/employees/:id/hr-record | NOT TESTED | backend/src/modules/employees/employees.routes.ts:122 | — |
| GET | /api/v1/employees/:id/admin-profile | NOT TESTED | backend/src/modules/employees/employees.routes.ts:133 | — |
| PATCH | /api/v1/employees/:id/admin-profile | NOT TESTED | backend/src/modules/employees/employees.routes.ts:140 | — |
| GET | /api/v1/employees/:id/avatar | NOT TESTED | backend/src/modules/employees/employees.routes.ts:151 | — |
| POST | /api/v1/employees/:id/avatar | NOT TESTED | backend/src/modules/employees/employees.routes.ts:158 | — |
| DELETE | /api/v1/employees/:id/avatar | NOT TESTED | backend/src/modules/employees/employees.routes.ts:169 | — |
| GET | /api/v1/employees/:id/permissions | NOT TESTED | backend/src/modules/employees/employees.routes.ts:177 | — |
| PATCH | /api/v1/employees/:id/permissions | NOT TESTED | backend/src/modules/employees/employees.routes.ts:184 | — |
| POST | /api/v1/employees/:id/password-reset | NOT TESTED | backend/src/modules/employees/employees.routes.ts:196 | — |
| POST | /api/v1/employees/:id/deactivate | NOT TESTED | backend/src/modules/employees/employees.routes.ts:208 | — |
| POST | /api/v1/employees/:id/reactivate | NOT TESTED | backend/src/modules/employees/employees.routes.ts:220 | — |
| GET | /api/v1/admin/events | NOT TESTED | backend/src/modules/events/events.routes.ts:18 | — |
| GET | /api/v1/admin/events/stats | NOT TESTED | backend/src/modules/events/events.routes.ts:19 | — |
| POST | /api/v1/admin/events/:id/retry | NOT TESTED | backend/src/modules/events/events.routes.ts:20 | — |
| GET | /api/v1/finance/overview | NOT TESTED | backend/src/modules/finance/finance.routes.ts:58 | — |
| GET | /api/v1/finance/reports | NOT TESTED | backend/src/modules/finance/finance.routes.ts:65 | — |
| GET | /api/v1/finance/receivables/export | NOT TESTED | backend/src/modules/finance/finance.routes.ts:72 | — |
| GET | /api/v1/finance/quotations/summary | NOT TESTED | backend/src/modules/finance/finance.routes.ts:78 | — |
| GET | /api/v1/finance/quotations/export | NOT TESTED | backend/src/modules/finance/finance.routes.ts:84 | — |
| POST | /api/v1/finance/quotations/import | NOT TESTED | backend/src/modules/finance/finance.routes.ts:90 | — |
| GET | /api/v1/finance/quotations | PASS | backend/src/modules/finance/finance.routes.ts:98 | [B24](evidence/browser-live.jsonl) |
| POST | /api/v1/finance/quotations | PASS | backend/src/modules/finance/finance.routes.ts:104 | [A09](evidence/api-cross-module.jsonl) |
| GET | /api/v1/finance/quotations/:id | NOT TESTED | backend/src/modules/finance/finance.routes.ts:112 | — |
| PATCH | /api/v1/finance/quotations/:id | NOT TESTED | backend/src/modules/finance/finance.routes.ts:119 | — |
| POST | /api/v1/finance/quotations/:id/duplicate | NOT TESTED | backend/src/modules/finance/finance.routes.ts:127 | — |
| POST | /api/v1/finance/quotations/:id/submit | NOT TESTED | backend/src/modules/finance/finance.routes.ts:135 | — |
| POST | /api/v1/finance/quotations/:id/accept | NOT TESTED | backend/src/modules/finance/finance.routes.ts:143 | — |
| POST | /api/v1/finance/quotations/:id/reject | NOT TESTED | backend/src/modules/finance/finance.routes.ts:151 | — |
| POST | /api/v1/finance/quotations/:id/convert-to-invoice | NOT TESTED | backend/src/modules/finance/finance.routes.ts:159 | — |
| GET | /api/v1/finance/invoices/summary | NOT TESTED | backend/src/modules/finance/finance.routes.ts:167 | — |
| GET | /api/v1/finance/invoices/export | NOT TESTED | backend/src/modules/finance/finance.routes.ts:173 | — |
| POST | /api/v1/finance/invoices/import | NOT TESTED | backend/src/modules/finance/finance.routes.ts:179 | — |
| GET | /api/v1/finance/invoices | PASS | backend/src/modules/finance/finance.routes.ts:187 | [B25](evidence/browser-live.jsonl) · [R-FINANCE](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/finance/invoices | PASS | backend/src/modules/finance/finance.routes.ts:193 | [A06](evidence/api-payment-approved.jsonl) |
| GET | /api/v1/finance/invoices/:id | PASS | backend/src/modules/finance/finance.routes.ts:201 | [A06](evidence/api-payment-approved.jsonl) |
| PATCH | /api/v1/finance/invoices/:id | NOT TESTED | backend/src/modules/finance/finance.routes.ts:208 | — |
| POST | /api/v1/finance/invoices/:id/duplicate | NOT TESTED | backend/src/modules/finance/finance.routes.ts:216 | — |
| POST | /api/v1/finance/invoices/:id/issue | PASS | backend/src/modules/finance/finance.routes.ts:224 | [A06](evidence/api-payment-approved.jsonl) |
| POST | /api/v1/finance/invoices/:id/void | NOT TESTED | backend/src/modules/finance/finance.routes.ts:232 | — |
| GET | /api/v1/finance/payments | NOT TESTED | backend/src/modules/finance/finance.routes.ts:240 | — |
| POST | /api/v1/finance/payments | FAIL | backend/src/modules/finance/finance.routes.ts:246 | [A06](evidence/api-payment-approved.jsonl) · [A07](evidence/api-finance-persistence.jsonl) |
| POST | /api/v1/finance/payments/:id/verify | PASS | backend/src/modules/finance/finance.routes.ts:254 | [A06](evidence/api-payment-approved.jsonl) |
| POST | /api/v1/finance/payments/:id/reject | NOT TESTED | backend/src/modules/finance/finance.routes.ts:262 | — |
| POST | /api/v1/finance/payments/:id/reverse | NOT TESTED | backend/src/modules/finance/finance.routes.ts:270 | — |
| GET | /api/v1/internal-inquiries | PASS | backend/src/modules/internal-inquiries/inquiries.routes.ts:48 | [B18](evidence/browser-targeted-retry.jsonl) |
| POST | /api/v1/internal-inquiries | PASS | backend/src/modules/internal-inquiries/inquiries.routes.ts:54 | [A04](evidence/api-live.jsonl) |
| POST | /api/v1/internal-inquiries/bulk | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:61 | — |
| GET | /api/v1/internal-inquiries/:id | PASS | backend/src/modules/internal-inquiries/inquiries.routes.ts:68 | [A04](evidence/api-live.jsonl) |
| PATCH | /api/v1/internal-inquiries/:id | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:74 | — |
| POST | /api/v1/internal-inquiries/:id/submit | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:81 | — |
| POST | /api/v1/internal-inquiries/:id/cancel | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:88 | — |
| POST | /api/v1/internal-inquiries/:id/assign | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:95 | — |
| POST | /api/v1/internal-inquiries/:id/start | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:102 | — |
| POST | /api/v1/internal-inquiries/:id/updates | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:109 | — |
| POST | /api/v1/internal-inquiries/:id/request-clarification | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:116 | — |
| POST | /api/v1/internal-inquiries/:id/internal-notes | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:123 | — |
| POST | /api/v1/internal-inquiries/:id/escalate | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:130 | — |
| POST | /api/v1/internal-inquiries/:id/request-approval | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:137 | — |
| POST | /api/v1/internal-inquiries/:id/approve | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:144 | — |
| POST | /api/v1/internal-inquiries/:id/reject | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:151 | — |
| POST | /api/v1/internal-inquiries/:id/forward-approval | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:158 | — |
| POST | /api/v1/internal-inquiries/:id/resolve | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:165 | — |
| POST | /api/v1/internal-inquiries/:id/close | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:172 | — |
| POST | /api/v1/internal-inquiries/:id/reopen | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:179 | — |
| POST | /api/v1/internal-inquiries/:id/archive | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:186 | — |
| POST | /api/v1/internal-inquiries/:id/duplicate | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:193 | — |
| POST | /api/v1/internal-inquiries/:id/attachments | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:200 | — |
| GET | /api/v1/internal-inquiries/:id/attachments/:attachmentId/download | NOT TESTED | backend/src/modules/internal-inquiries/inquiries.routes.ts:207 | — |
| GET | /api/v1/leads/kpis | NOT TESTED | backend/src/modules/leads/lead.routes.ts:33 | — |
| GET | /api/v1/leads/export | NOT TESTED | backend/src/modules/leads/lead.routes.ts:36 | — |
| GET | /api/v1/leads/scoring/config | NOT TESTED | backend/src/modules/leads/lead.routes.ts:39 | — |
| PUT | /api/v1/leads/scoring/config | NOT TESTED | backend/src/modules/leads/lead.routes.ts:44 | — |
| POST | /api/v1/leads/scoring/recalculate | NOT TESTED | backend/src/modules/leads/lead.routes.ts:50 | — |
| GET | /api/v1/leads | PASS | backend/src/modules/leads/lead.routes.ts:58 | [B13](evidence/browser-live-rerun.jsonl) · [R-SALES_MANAGER](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/leads | NOT TESTED | backend/src/modules/leads/lead.routes.ts:59 | — |
| PATCH | /api/v1/leads/bulk/stage | NOT TESTED | backend/src/modules/leads/lead.routes.ts:62 | — |
| PATCH | /api/v1/leads/bulk/assign | NOT TESTED | backend/src/modules/leads/lead.routes.ts:68 | — |
| POST | /api/v1/leads/bulk/import | NOT TESTED | backend/src/modules/leads/lead.routes.ts:74 | — |
| GET | /api/v1/leads/:id | NOT TESTED | backend/src/modules/leads/lead.routes.ts:82 | — |
| PATCH | /api/v1/leads/:id | NOT TESTED | backend/src/modules/leads/lead.routes.ts:83 | — |
| PATCH | /api/v1/leads/:id/stage | NOT TESTED | backend/src/modules/leads/lead.routes.ts:84 | — |
| PATCH | /api/v1/leads/:id/assign | NOT TESTED | backend/src/modules/leads/lead.routes.ts:90 | — |
| POST | /api/v1/leads/:id/activities | NOT TESTED | backend/src/modules/leads/lead.routes.ts:98 | — |
| POST | /api/v1/leads/:id/notes | NOT TESTED | backend/src/modules/leads/lead.routes.ts:104 | — |
| POST | /api/v1/leads/:id/tasks | NOT TESTED | backend/src/modules/leads/lead.routes.ts:112 | — |
| PATCH | /api/v1/leads/:id/tasks/:taskId | NOT TESTED | backend/src/modules/leads/lead.routes.ts:118 | — |
| PATCH | /api/v1/leads/:id/follow-up | NOT TESTED | backend/src/modules/leads/lead.routes.ts:124 | — |
| POST | /api/v1/leads/:id/convert | NOT TESTED | backend/src/modules/leads/lead.routes.ts:132 | — |
| GET | /api/v1/admin/office-networks/policy | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:29 | — |
| PATCH | /api/v1/admin/office-networks/policy | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:30 | — |
| GET | /api/v1/admin/office-networks/audit | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:37 | — |
| GET | /api/v1/admin/office-networks | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:39 | — |
| POST | /api/v1/admin/office-networks | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:40 | — |
| GET | /api/v1/admin/office-networks/:id | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:48 | — |
| PATCH | /api/v1/admin/office-networks/:id | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:49 | — |
| POST | /api/v1/admin/office-networks/:id/verify | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:57 | — |
| POST | /api/v1/admin/office-networks/:id/approve | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:63 | — |
| POST | /api/v1/admin/office-networks/:id/disable | NOT TESTED | backend/src/modules/office-networks/officeNetwork.routes.ts:70 | — |
| GET | /api/v1/projects/kpis | NOT TESTED | backend/src/modules/projects/project.routes.ts:12 | — |
| GET | /api/v1/projects/workload | NOT TESTED | backend/src/modules/projects/project.routes.ts:13 | — |
| GET | /api/v1/projects/export | NOT TESTED | backend/src/modules/projects/project.routes.ts:14 | — |
| GET | /api/v1/projects | PASS | backend/src/modules/projects/project.routes.ts:17 | [B16](evidence/browser-live.jsonl) · [R-PROJECT_MANAGER](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/projects | PASS | backend/src/modules/projects/project.routes.ts:18 | [A09](evidence/api-cross-module.jsonl) |
| GET | /api/v1/projects/:id | NOT TESTED | backend/src/modules/projects/project.routes.ts:19 | — |
| PATCH | /api/v1/projects/:id | NOT TESTED | backend/src/modules/projects/project.routes.ts:20 | — |
| GET | /api/v1/projects/:id/kanban | NOT TESTED | backend/src/modules/projects/project.routes.ts:23 | — |
| PATCH | /api/v1/projects/:id/tasks/:taskId/status | NOT TESTED | backend/src/modules/projects/project.routes.ts:24 | — |
| POST | /api/v1/projects/:id/tasks | NOT TESTED | backend/src/modules/projects/project.routes.ts:25 | — |
| POST | /api/v1/projects/:id/activities | NOT TESTED | backend/src/modules/projects/project.routes.ts:26 | — |
| POST | /api/v1/projects/:id/team | NOT TESTED | backend/src/modules/projects/project.routes.ts:27 | — |
| GET | /api/v1/projects/:id/gantt | NOT TESTED | backend/src/modules/projects/project.routes.ts:28 | — |
| GET | /api/v1/reports/overview | PASS | backend/src/modules/reports/report.routes.ts:30 | [B29](evidence/browser-admin-team.jsonl) |
| GET | /api/v1/reports/schema | NOT TESTED | backend/src/modules/reports/report.routes.ts:31 | — |
| GET | /api/v1/reports/dashboards | NOT TESTED | backend/src/modules/reports/report.routes.ts:32 | — |
| POST | /api/v1/reports/dashboards | NOT TESTED | backend/src/modules/reports/report.routes.ts:33 | — |
| DELETE | /api/v1/reports/dashboards/:id | NOT TESTED | backend/src/modules/reports/report.routes.ts:34 | — |
| GET | /api/v1/reports/schedules | NOT TESTED | backend/src/modules/reports/report.routes.ts:36 | — |
| PATCH | /api/v1/reports/schedules/:scheduleId | NOT TESTED | backend/src/modules/reports/report.routes.ts:37 | — |
| DELETE | /api/v1/reports/schedules/:scheduleId | NOT TESTED | backend/src/modules/reports/report.routes.ts:38 | — |
| GET | /api/v1/reports | NOT TESTED | backend/src/modules/reports/report.routes.ts:41 | — |
| POST | /api/v1/reports | NOT TESTED | backend/src/modules/reports/report.routes.ts:42 | — |
| GET | /api/v1/reports/:id | NOT TESTED | backend/src/modules/reports/report.routes.ts:43 | — |
| POST | /api/v1/reports/:id/run | NOT TESTED | backend/src/modules/reports/report.routes.ts:44 | — |
| POST | /api/v1/reports/:id/export | NOT TESTED | backend/src/modules/reports/report.routes.ts:45 | — |
| POST | /api/v1/reports/:id/pin | NOT TESTED | backend/src/modules/reports/report.routes.ts:46 | — |
| DELETE | /api/v1/reports/:id/pin | NOT TESTED | backend/src/modules/reports/report.routes.ts:47 | — |
| POST | /api/v1/reports/:id/schedules | NOT TESTED | backend/src/modules/reports/report.routes.ts:48 | — |
| DELETE | /api/v1/reports/:id | NOT TESTED | backend/src/modules/reports/report.routes.ts:49 | — |
| GET | /api/v1/admin/roles | NOT TESTED | backend/src/modules/roles/roles.routes.ts:37 | — |
| GET | /api/v1/admin/roles/summary | NOT TESTED | backend/src/modules/roles/roles.routes.ts:44 | — |
| POST | /api/v1/admin/roles | NOT TESTED | backend/src/modules/roles/roles.routes.ts:50 | — |
| GET | /api/v1/admin/roles/:id | NOT TESTED | backend/src/modules/roles/roles.routes.ts:59 | — |
| PATCH | /api/v1/admin/roles/:id | NOT TESTED | backend/src/modules/roles/roles.routes.ts:66 | — |
| POST | /api/v1/admin/roles/:id/duplicate | NOT TESTED | backend/src/modules/roles/roles.routes.ts:78 | — |
| PATCH | /api/v1/admin/roles/:id/status | NOT TESTED | backend/src/modules/roles/roles.routes.ts:90 | — |
| GET | /api/v1/admin/roles/:id/history | NOT TESTED | backend/src/modules/roles/roles.routes.ts:102 | — |
| GET | /api/v1/admin/permissions | NOT TESTED | backend/src/modules/roles/roles.routes.ts:112 | — |
| GET | /api/v1/admin/role-assignments | NOT TESTED | backend/src/modules/roles/roles.routes.ts:121 | — |
| POST | /api/v1/admin/role-assignments | NOT TESTED | backend/src/modules/roles/roles.routes.ts:128 | — |
| DELETE | /api/v1/admin/role-assignments/:id | NOT TESTED | backend/src/modules/roles/roles.routes.ts:137 | — |
| GET | /api/v1/settings | PARTIAL | backend/src/modules/settings/settings.routes.ts:25 | [Backend suite](evidence/backend-suite-seeded.json) · [B31](evidence/browser-admin-team.jsonl) |
| GET | /api/v1/settings/organization | NOT TESTED | backend/src/modules/settings/settings.routes.ts:27 | — |
| PATCH | /api/v1/settings/organization | NOT TESTED | backend/src/modules/settings/settings.routes.ts:32 | — |
| GET | /api/v1/settings/branding | NOT TESTED | backend/src/modules/settings/settings.routes.ts:40 | — |
| PATCH | /api/v1/settings/branding | NOT TESTED | backend/src/modules/settings/settings.routes.ts:45 | — |
| GET | /api/v1/settings/preferences | NOT TESTED | backend/src/modules/settings/settings.routes.ts:53 | — |
| PATCH | /api/v1/settings/preferences | NOT TESTED | backend/src/modules/settings/settings.routes.ts:58 | — |
| GET | /api/v1/settings/working-schedule | NOT TESTED | backend/src/modules/settings/settings.routes.ts:66 | — |
| PATCH | /api/v1/settings/working-schedule | NOT TESTED | backend/src/modules/settings/settings.routes.ts:71 | — |
| GET | /api/v1/settings/holidays | NOT TESTED | backend/src/modules/settings/settings.routes.ts:79 | — |
| POST | /api/v1/settings/holidays | NOT TESTED | backend/src/modules/settings/settings.routes.ts:80 | — |
| PATCH | /api/v1/settings/holidays/:id | NOT TESTED | backend/src/modules/settings/settings.routes.ts:87 | — |
| DELETE | /api/v1/settings/holidays/:id | NOT TESTED | backend/src/modules/settings/settings.routes.ts:94 | — |
| GET | /api/v1/settings/history | NOT TESTED | backend/src/modules/settings/settings.routes.ts:102 | — |
| GET | /api/v1/tasks/kpis | NOT TESTED | backend/src/modules/tasks/task.routes.ts:24 | — |
| GET | /api/v1/tasks | PASS | backend/src/modules/tasks/task.routes.ts:27 | [B17](evidence/browser-live-rerun.jsonl) |
| GET | /api/v1/tasks/:id | PASS | backend/src/modules/tasks/task.routes.ts:30 | [A10](evidence/api-cross-module.jsonl) |
| POST | /api/v1/tasks | PASS | backend/src/modules/tasks/task.routes.ts:33 | [A10](evidence/api-cross-module.jsonl) |
| PATCH | /api/v1/tasks/:id | PASS | backend/src/modules/tasks/task.routes.ts:41 | [A10](evidence/api-cross-module.jsonl) |
| POST | /api/v1/tasks/:id/complete | PASS | backend/src/modules/tasks/task.routes.ts:49 | [A10](evidence/api-cross-module.jsonl) |
| POST | /api/v1/tasks/:id/reopen | PASS | backend/src/modules/tasks/task.routes.ts:57 | [A10](evidence/api-cross-module.jsonl) |
| DELETE | /api/v1/tasks/:id | NOT TESTED | backend/src/modules/tasks/task.routes.ts:65 | — |
| POST | /api/v1/tasks/:id/comments | NOT TESTED | backend/src/modules/tasks/task.routes.ts:73 | — |
| GET | /api/v1/tasks/:id/comments | NOT TESTED | backend/src/modules/tasks/task.routes.ts:81 | — |
| GET | /api/v1/teams/summary | NOT TESTED | backend/src/modules/teams/team.routes.ts:14 | — |
| GET | /api/v1/teams/hierarchy | NOT TESTED | backend/src/modules/teams/team.routes.ts:15 | — |
| GET | /api/v1/teams/reporting-hierarchy | PASS | backend/src/modules/teams/team.routes.ts:18 | [B26](evidence/browser-admin-team.jsonl) |
| PATCH | /api/v1/teams/reporting-manager/:id | NOT TESTED | backend/src/modules/teams/team.routes.ts:23 | — |
| GET | /api/v1/teams/workday-templates | PASS | backend/src/modules/teams/team.routes.ts:32 | [B28](evidence/browser-admin-team.jsonl) |
| POST | /api/v1/teams/workday-templates | NOT TESTED | backend/src/modules/teams/team.routes.ts:37 | — |
| PATCH | /api/v1/teams/workday-templates/:id | NOT TESTED | backend/src/modules/teams/team.routes.ts:44 | — |
| GET | /api/v1/teams/holiday-calendars | NOT TESTED | backend/src/modules/teams/team.routes.ts:52 | — |
| POST | /api/v1/teams/holiday-calendars | NOT TESTED | backend/src/modules/teams/team.routes.ts:57 | — |
| PATCH | /api/v1/teams/holiday-calendars/:id | NOT TESTED | backend/src/modules/teams/team.routes.ts:64 | — |
| POST | /api/v1/teams/members/transfer | NOT TESTED | backend/src/modules/teams/team.routes.ts:73 | — |
| GET | /api/v1/teams | PASS | backend/src/modules/teams/team.routes.ts:82 | [B07](evidence/browser-live.jsonl) · [R-EMPLOYEE](evidence/api-live-rerun.jsonl) |
| POST | /api/v1/teams | NOT TESTED | backend/src/modules/teams/team.routes.ts:88 | — |
| GET | /api/v1/teams/:id | NOT TESTED | backend/src/modules/teams/team.routes.ts:95 | — |
| PATCH | /api/v1/teams/:id | NOT TESTED | backend/src/modules/teams/team.routes.ts:101 | — |
| POST | /api/v1/teams/:id/archive | NOT TESTED | backend/src/modules/teams/team.routes.ts:108 | — |
| POST | /api/v1/teams/:id/lead | NOT TESTED | backend/src/modules/teams/team.routes.ts:117 | — |
| GET | /api/v1/teams/:id/members | NOT TESTED | backend/src/modules/teams/team.routes.ts:126 | — |
| POST | /api/v1/teams/:id/members | NOT TESTED | backend/src/modules/teams/team.routes.ts:132 | — |
| DELETE | /api/v1/teams/:id/members/:employeeId | NOT TESTED | backend/src/modules/teams/team.routes.ts:139 | — |
| GET | /api/v1/openapi.json | NOT TESTED | backend/src/routes/docs.ts:8 | — |
| GET | /api/health, /api/v1/health | NOT TESTED | backend/src/routes/health.ts:7 | — |
| GET | /api/v1/ready | NOT TESTED | backend/src/routes/readiness.ts:7 | — |
