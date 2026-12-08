# Finance workflows

| Check | Status | Evidence | Scope |
| --- | --- | --- | --- |
| Quotation linkage to the client and won opportunity | PASS | [A09](evidence/api-cross-module.jsonl) | API and MongoDB references. |
| Quotation edit/approval/download flow | NOT TESTED | — | No full browser sequence. |
| Invoice create, issue and INR amount | PASS | [A06](evidence/api-payment-approved.jsonl) | Persisted INR and amount. |
| Partial and full payments with separate verification | PASS | [A06](evidence/api-payment-approved.jsonl) | Pending payments verified by the authorized approver and reread. |
| Same-key repeat submission | PASS | [A06](evidence/api-payment-approved.jsonl) | No duplicate payment inserted. |
| Reference collision with different idempotency key | FAIL | [A07](evidence/api-finance-persistence.jsonl) | QA-001. |
| Overview, receivables and aging | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend calculations verified. Browser chart and record reconciliation remaining. |
| Finance Overview invoices tab | FAIL | [B32](evidence/browser-finance.jsonl) | API returned records while the screen rendered its empty message. QA-004. |
| Finance Overview quotations tab | FAIL | [B33](evidence/browser-finance.jsonl) | API returned records while the screen rendered its empty message. QA-004. |
| PDF download and invoice changes | NOT TESTED | — | No browser verification. |
