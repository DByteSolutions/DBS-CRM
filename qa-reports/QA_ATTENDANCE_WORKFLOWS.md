# Attendance workflows

The backend office-network test suite used controlled assertions and checked withholding unauthorized WFO attendance. No actual office network or production attendance was modified.

| Check | Status | Evidence | Scope |
| --- | --- | --- | --- |
| Daily register | PARTIAL | [B19](evidence/browser-live.jsonl) | Populated rows and HTTP response. UI filters and corrections were not exercised. |
| Monthly register and calendar | NOT TESTED | — | No browser calendar reconciliation. |
| WFO automatic check-in and no duplicates | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Simulated backend checks. |
| Approved and disabled office policy | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Simulated allow/deny checks. |
| Signed assertion validity, expiry and invalid signature | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend verification only. |
| WFH, Field Work and WFO override | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Simulated arrangement checks. |
| Hybrid office day | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend check only. |
| Header timer, checkout and reload | NOT TESTED | — | No complete browser checkout workflow. |
| Correction validation | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend validation checked. |
| Attendance calculations | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) | Backend hours and late-classification assertions. |
| Physical office Wi-Fi and deployed proxy | BLOCKED | — | Physical office network and deployed QA access unavailable. |
