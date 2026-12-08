# Page-by-page matrix

A partial result means some browser behaviors were exercised. It is not a sign-off for every control on the page. For API-only evidence, the browser page stays NOT TESTED.

| Route | Status | Actual coverage | Evidence |
| --- | --- | --- | --- |
| /admin/accounts/create | NOT TESTED | No page workflow executed. | — |
| /admin/accounts/deactivated | NOT TESTED | No page workflow executed. | — |
| /admin/accounts | PARTIAL | Account list smoke. Lifecycle and account variants unverified. | [B30](evidence/browser-admin-team.jsonl) |
| /admin/accounts/requests | NOT TESTED | No page workflow executed. | — |
| /admin/accounts/roles | NOT TESTED | No page workflow executed. | — |
| /admin/attendance | PARTIAL | Populated daily register and simulated office-network test suite. | [B19](evidence/browser-live.jsonl) · [Backend suite](evidence/backend-suite-seeded.json) |
| /admin/audit | NOT TESTED | No page workflow executed. | — |
| /admin/documents | PARTIAL | List response confirmed. No populated document workflow. | [B21](evidence/browser-live.jsonl) · [Backend suite](evidence/backend-suite-seeded.json) |
| /admin/employees/[id]/deactivate | NOT TESTED | No page workflow executed. | — |
| /admin/employees/[id]/edit | NOT TESTED | No page workflow executed. | — |
| /admin/employees/[id] | NOT TESTED | No page workflow executed. | — |
| /admin/employees/[id]/permissions | NOT TESTED | No page workflow executed. | — |
| /admin/employees/[id]/reset-password | NOT TESTED | No page workflow executed. | — |
| /admin/employees | PARTIAL | Populated records on load and refresh. | [B08](evidence/browser-live.jsonl) |
| /admin/finance | FAIL | Finance Overview tabs showed empty results for populated invoice and quotation API responses. QA-004. | [B32](evidence/browser-finance.jsonl) · [B33](evidence/browser-finance.jsonl) · [A06](evidence/api-payment-approved.jsonl) · [A07](evidence/api-finance-persistence.jsonl) |
| /admin/invoices/[id] | NOT TESTED | No page workflow executed. | — |
| /admin/invoices | PARTIAL | Browser list and persisted payment lifecycle via API. Duplicate payment handling failed. | [B25](evidence/browser-live.jsonl) · [A06](evidence/api-payment-approved.jsonl) · [A07](evidence/api-finance-persistence.jsonl) |
| /admin | NOT TESTED | No page workflow executed. | — |
| /admin/permissions | PARTIAL | Employee was redirected when visiting this admin route directly. Authorized control coverage remains open. | [B04](evidence/browser-live.jsonl) |
| /admin/profile/activity | NOT TESTED | No page workflow executed. | — |
| /admin/profile | NOT TESTED | No page workflow executed. | — |
| /admin/profile/portal-settings | NOT TESTED | No page workflow executed. | — |
| /admin/profile/preferences | NOT TESTED | No page workflow executed. | — |
| /admin/profile/security | NOT TESTED | No page workflow executed. | — |
| /admin/quotations/[id] | NOT TESTED | No page workflow executed. | — |
| /admin/quotations | PARTIAL | List response and Mongo quotation references. Approval/PDF browser workflows untested. | [B24](evidence/browser-live.jsonl) · [A09](evidence/api-cross-module.jsonl) |
| /admin/requests | PARTIAL | Named request displayed. Approval and history were verified via API and MongoDB. | [B09](evidence/browser-live.jsonl) · [A03](evidence/api-live.jsonl) |
| /admin/resumes/[id] | NOT TESTED | No page workflow executed. | — |
| /admin/resumes | PARTIAL | List response confirmed on retry. No populated candidate workflow. | [B20](evidence/browser-targeted-retry.jsonl) · [Backend suite](evidence/backend-suite-seeded.json) |
| /admin/settings | PARTIAL | Settings API smoke. Browser edits and audit history unverified. | [B31](evidence/browser-admin-team.jsonl) |
| /calendar | PARTIAL | Calendar events HTTP smoke. Editing and date-boundary browser flows unverified. | [B22](evidence/browser-live-rerun.jsonl) · [Backend suite](evidence/backend-suite-seeded.json) |
| /chat/[conversationId] | NOT TESTED | No page workflow executed. | — |
| /chat | PARTIAL | Browser list and real two-party API messaging. Browser realtime and unread behavior unverified. | [B23](evidence/browser-live.jsonl) · [A05](evidence/api-live-rerun.jsonl) |
| /clients/[id] | NOT TESTED | No page workflow executed. | — |
| /clients | PARTIAL | Populated browser rows and linked API workflow. | [B14](evidence/browser-live-rerun.jsonl) · [A09](evidence/api-cross-module.jsonl) |
| /dashboard | PARTIAL | Workspace load and HTTP response. Not a KPI reconciliation. | [B12](evidence/browser-live-rerun.jsonl) |
| /data-collection/[id] | NOT TESTED | No page workflow executed. | — |
| /data-collection | PARTIAL | Browser placement and persisted Verify. Other lifecycle steps were tested via API. | [B10](evidence/browser-live-rerun.jsonl) · [B11](evidence/browser-live-rerun.jsonl) · [A02](evidence/api-live.jsonl) · [A08](evidence/api-finance-persistence.jsonl) |
| /deals/[id] | NOT TESTED | No page workflow executed. | — |
| /deals | PARTIAL | Route response plus real Won and client-link API workflow. | [B15](evidence/browser-live.jsonl) · [A09](evidence/api-cross-module.jsonl) |
| /inquiries | PARTIAL | Browser list response and real API create/detail/ownership checks. Populated browser rendering remains unverified. | [B18](evidence/browser-targeted-retry.jsonl) · [A04](evidence/api-live.jsonl) |
| /leads/[id] | NOT TESTED | No page workflow executed. | — |
| /leads | PARTIAL | Populated lead rows. Converted lead persisted via API. | [B13](evidence/browser-live-rerun.jsonl) · [A02](evidence/api-live.jsonl) |
| /my-attendance | MOCK ONLY | Mock browser styling and attendance backend evidence. No live personal attendance browser workflow. | [Backend suite](evidence/backend-suite-seeded.json) |
| /projects/[id] | NOT TESTED | No page workflow executed. | — |
| /projects | PARTIAL | Populated browser rows and persisted link checks. | [B16](evidence/browser-live.jsonl) · [A09](evidence/api-cross-module.jsonl) |
| /reports/[reportId] | NOT TESTED | No page workflow executed. | — |
| /reports | PARTIAL | Reports Overview read smoke. Report calculation and export workflows remain open. | [B29](evidence/browser-admin-team.jsonl) |
| /requests | PARTIAL | Approved request appeared in the signed-in employee browser after refresh. Own-list, approval and history APIs were also verified. | [B34](evidence/browser-employee-request.jsonl) · [A03](evidence/api-live.jsonl) |
| /tasks/[id] | NOT TESTED | No page workflow executed. | — |
| /tasks | PARTIAL | Route smoke and API assignment, reschedule, complete, and reopen. | [B17](evidence/browser-live-rerun.jsonl) · [A10](evidence/api-cross-module.jsonl) |
| /team/[id] | NOT TESTED | No page workflow executed. | — |
| /team/configuration | PARTIAL | Team configuration list API smoke. | [B27](evidence/browser-admin-team.jsonl) |
| /team/hierarchy | PARTIAL | Reporting hierarchy API smoke. | [B26](evidence/browser-admin-team.jsonl) |
| /team/new | NOT TESTED | No page workflow executed. | — |
| /team | PARTIAL | Populated team table and a search that produced the expected empty result. | [B07](evidence/browser-live.jsonl) |
| /team/work-schedules | PARTIAL | Workday templates API smoke. | [B28](evidence/browser-admin-team.jsonl) |
| /forgot-password | NOT TESTED | No page workflow executed. | — |
| /forms/[slug] | NOT TESTED | No page workflow executed. | — |
| /login | PARTIAL | Browser login, invalid password, MFA and redirect. The full recovery flow has separate routes. | [B01](evidence/browser-live.jsonl) · [B02](evidence/browser-live.jsonl) · [B03](evidence/browser-live.jsonl) · [B06](evidence/browser-live.jsonl) |
| /mfa-setup | NOT TESTED | No page workflow executed. | — |
| / | NOT TESTED | No page workflow executed. | — |
| /reset-password | NOT TESTED | No page workflow executed. | — |
| /setup-account | NOT TESTED | No page workflow executed. | — |
