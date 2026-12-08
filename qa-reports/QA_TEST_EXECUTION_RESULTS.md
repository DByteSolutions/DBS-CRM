# Test execution results

| Verification | Result | Evidence |
|---|---|---|
| Full backend suite on fresh disposable MongoDB | 322 passed, 1 failed, 0 skipped across 47 files. QA-002. | [Log](evidence/backend-suite.log) · [Test assertions](evidence/backend-suite.json) |
| Connectivity suite after seeding required settings | 20 passed | [Log](evidence/connectivity-seeded.log) |
| Full backend suite with canonical settings | 323 passed, 0 failed, 0 skipped across 47 files | [Log](evidence/backend-suite-seeded.log) · [Test assertions](evidence/backend-suite-seeded.json) |
| Backend production compilation and test TypeScript | Both commands exited 0 | [Build](evidence/backend-build.log) · [TypeScript](evidence/backend-types.log) |
| Frontend production build and TypeScript | Both commands exited 0 | [Build](evidence/frontend-build.log) · [TypeScript](evidence/frontend-types.log) |
| Team & People pagination regressions | 2 passed | [Node test log](evidence/frontend-pagination-tests.log) |
| Frontend lint | BLOCKED by interactive ESLint setup prompt | [Lint log](evidence/frontend-lint.log) |
| Genuine browser auth and feature checks | Full run and targeted retries recorded per check. Prior timeouts are retained. | [First run](evidence/browser-live.jsonl) · [Retry](evidence/browser-live-rerun.jsonl) · [Targeted retry](evidence/browser-targeted-retry.jsonl) |
| Finance Overview populated-tab browser test | FAIL, both tabs reported empty on populated HTTP 200 responses. QA-004. | [Browser log](evidence/browser-finance.jsonl) |
| Existing dropdown browser regression | PASS with mock API. Narrow viewport, dark styling, positioning and dismissal. | [Mock test log](evidence/dropdown-mock.log) |
| Live API, roles and persisted workflows | Six-role HTTP sample, approvals, relationships, tasks, chat, and payments. Duplicate finance reference failed. | [API checks](evidence/api-live.jsonl) · [RBAC and chat rerun](evidence/api-live-rerun.jsonl) · [Finance collision and Mongo confirmation](evidence/api-finance-persistence.jsonl) · [Approved payments](evidence/api-payment-approved.jsonl) · [Cross-module workflow](evidence/api-cross-module.jsonl) |

The temporary checkout was made from the actual working tree, including existing uncommitted changes. Existing test files with a literal local Mongo URI were redirected to port 20437 **only in the temporary copy**. This kept tests that delete or reseed their collections away from the regular MongoDB. Test source in the repository was neither rewritten nor fixed. Frontend build verification used the installed Next.js toolchain and the isolated API URL. No dependency installation took place.

[Environment identity and health](evidence/environment.json) records the regular application separately from the disposable stack. The regular localhost backend had established remote MongoDB connections and configured a development database. The audit stack had an independent loopback MongoDB process, a separate database and a separate synthetic app account for each system role plus a second employee. The disposable loopback MongoDB did not use scoped database credentials. This does not validate the production database credential model. The audit did not exercise the deployed frontend/backend or live SMTP.

## Reusable audit programs

- [Inventory extraction](inventory.cjs) parses the current TS and TSX source.
- [Isolated API fixture](isolated-service.cjs) refuses any database URI outside the explicit disposable target. It provisions synthetic app users and the repository's QA data. Passwords and TOTP seeds are generated at runtime and staged in a private temporary file.
- [Headless Chromium audit](browser-audit.mjs) uses Chrome DevTools, authenticates with the real login endpoint, and records HTTP and browser evidence. Screenshots of failed non-login checks are stored in the evidence folder.
- [Live API and Mongo audit](api-audit.mjs) exercises the authenticated HTTP endpoints and checks stored changes. It only points at the isolated runtimes. Set QA_CASES to choose specific tests after initial provisioning.
- [Report aggregation](summarize.py) reconciles declarations and live case identifiers with explicit coverage boundaries.
