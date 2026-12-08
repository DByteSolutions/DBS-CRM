# Database persistence

Mongo assertions used the isolated QA database on loopback. Browser-to-database coverage is explicit where executed.

| Workflow | Status | Evidence | What was checked |
| --- | --- | --- | --- |
| Prospect to lead conversion | PASS | [A02](evidence/api-live.jsonl) | MongoDB reverse references and idempotent conversion verified. |
| Browser Verify prospect | PASS | [B11](evidence/browser-live-rerun.jsonl) · [A08](evidence/api-finance-persistence.jsonl) | Browser click, API response, reload and MongoDB document verified. |
| Client to won deal to project and quotation | PASS | [A09](evidence/api-cross-module.jsonl) | API cross-reference persistence verified. Full browser chain not exercised. |
| Assign, reschedule, complete and reopen task | PASS | [A10](evidence/api-cross-module.jsonl) | API and stored assignment and status verified. |
| Employee request approval and history | PASS | [A03](evidence/api-live.jsonl) | Owner history and persisted approval checked. |
| Inquiry creation and own detail | PASS | [A04](evidence/api-live.jsonl) | API and stored inquiry verified. |
| Direct message and participant isolation | PASS | [A05](evidence/api-live-rerun.jsonl) | Two-party API and Mongo persistence verified. |
| Issue invoice and approve partial/full payments | PASS | [A06](evidence/api-payment-approved.jsonl) | Paise arithmetic and payment persistence verified. |
| Duplicate payment reference | FAIL | [A07](evidence/api-finance-persistence.jsonl) | One payment persisted. API returned HTTP 500 and exposed database details. |
| Populated resume upload lifecycle | NOT TESTED | — | No candidate upload/persistence execution. |
| Employee file upload, replace and archive | NOT TESTED | — | No populated browser file lifecycle executed. |
| Settings mutation and audit workflow | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend integration coverage without browser workflow. |
| Production office and deployed hosting chain | BLOCKED | — | Physical network and authorized deployed test environment unavailable. |
