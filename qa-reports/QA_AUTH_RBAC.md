# Authentication and RBAC

The browser used real password login and the configured MFA challenge. Partial results include backend-only verification without corresponding browser coverage.

| Authentication check | Status | Evidence |
| --- | --- | --- |
| Correct credentials | PASS | [B03](evidence/browser-live.jsonl) · [B06](evidence/browser-live.jsonl) |
| Wrong password | PASS | [B02](evidence/browser-live.jsonl) |
| Unknown user | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Field validation | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Account deactivation | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Role dashboard redirects | PARTIAL | [B03](evidence/browser-live.jsonl) · [B04](evidence/browser-live.jsonl) · [B06](evidence/browser-live.jsonl) |
| Refresh session persistence | PASS | [B03](evidence/browser-live.jsonl) |
| Idle and absolute expiration | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Logout request | PASS | [B05](evidence/browser-live.jsonl) |
| Access after logout | PASS | [B05](evidence/browser-live.jsonl) |
| Anonymous protected route | PASS | [B01](evidence/browser-live.jsonl) |
| Password reset browser workflow | NOT TESTED | — |
| MFA challenge and correct TOTP | PASS | [B06](evidence/browser-live.jsonl) |
| Account lockout | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Controlled login rate limit | PARTIAL | [Backend suite](evidence/backend-suite-seeded.json) |
| Multiple browser tabs | NOT TESTED | — |

## Role sample

| Role | Status | Evidence | Scope |
|---|---|---|---|
| SUPER_ADMIN | PARTIAL | [R-SUPER_ADMIN](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |
| SALES_MANAGER | PARTIAL | [R-SALES_MANAGER](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |
| PROJECT_MANAGER | PARTIAL | [R-PROJECT_MANAGER](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |
| EMPLOYEE | PARTIAL | [R-EMPLOYEE](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |
| HR | PARTIAL | [R-HR](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |
| FINANCE | PARTIAL | [R-FINANCE](evidence/api-live-rerun.jsonl) | Six authenticated HTTP checks passed. Full UI, write-action and scope matrix outstanding. |

The employee directory is guarded by teams:view. The HR record endpoint requires hr_records:view and was used for the restricted HR checks. Employee request, inquiry and chat non-owner checks used separate synthetic accounts.
