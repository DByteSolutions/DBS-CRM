# Finance QA bug fix phase 1

## Defects addressed

The audit’s three failed Finance checks reduce to two distinct defects. QA-004 is one response-shape defect shared by the Finance Overview invoice and quotation tabs. QA-001 is a duplicate payment-reference conflict defect. The fresh database fixture and interactive ESLint findings are tracked separately in the enterprise QA report and were not changed here.

### Finance Overview list loading

`GET /finance/invoices` and `GET /finance/quotations` use the paginated API envelope: records are in `data` and pagination is in `meta.pagination`. The Finance Overview client expected `data.items`, then silently converted the missing property to an empty list. The two API helpers now use the existing `apiRequestPaginated` adapter, which reads both supported paginated response forms. Finance Overview no longer converts invoice or quotation request failures into empty arrays. The tabs display loading and error states separately from a valid empty result.

### Duplicate payment references and retries

The payment collection already has a unique partial index on active `paymentReference` values. The service did not translate MongoDB duplicate-key errors, so a concurrent or repeated reference collision reached the generic 500 handler. The service now returns a sanitized 409 `CONFLICT` when that constraint rejects a payment. If a request with the same idempotency key wins concurrently, the losing request reads and returns the persisted payment as an idempotent replay. A unique partial index on `idempotencyKey` enforces that contract under concurrent requests. No payment balance update runs for a rejected duplicate.

## Files changed for the fixes

- `frontend/src/lib/financeApi.ts`
- `frontend/src/app/(workspace)/admin/finance/page.tsx`
- `backend/src/modules/finance/finance.service.ts`
- `backend/src/models/finance/index.ts`
- `backend/src/database/indexes/indexManifest.ts`
- `qa-reports/api-audit.mjs` — duplicate, concurrency, filter and pagination regression cases
- `qa-reports/browser-audit.mjs` — Finance tab loading, search and API error-state browser cases

The QA evidence files are listed below. Existing invoice and quotation action callbacks and permission checks were left unchanged.

## Verification

- Finance, invoice and quotation backend tests: 3 files, 8 passed.
- Frontend TypeScript and backend TypeScript: passed.
- Backend production build: passed.
- Frontend production build: passed. Next emitted a lockfile repair warning, then completed compilation and static generation; no package or configuration changes were made.
- Authenticated Finance Overview browser: invoices displayed 5 API records and quotations displayed 1 API record.
- Authenticated search: invoice and quotation number searches each returned the matching row.
- Browser error states: when each list endpoint was blocked, its tab showed an error state and did not show a false empty state.
- API pagination and search: invoice page 1 and page 2 returned distinct persisted records with correct page metadata; invoice and quotation search each returned the matching record.
- Duplicate reference: the second request with a different key returned HTTP 409 `CONFLICT`; one payment remained and the response contained no database error details.
- Concurrent idempotency: two same-key requests both returned the same persisted payment; MongoDB contained one payment and the invoice balance changed once after authorized verification.
- Concurrent reference collision: requests with different keys yielded one HTTP 201 and one HTTP 409; one payment persisted and the invoice balance changed once after authorized verification.
- Existing invoice and quotation workflow: the isolated API suite created an INR invoice, issued it, recorded partial and full collections, and persisted a quotation linked to the client and won deal.
- Original audit record: the first request persisted as payment `DBS-PAY-2026-004` (`6b17bb70852cab47778cf15a`) on invoice `DBS-INV-2026-004`. It was pending verification, so the invoice paid amount remained zero. A read-only query confirmed exactly one payment on that invoice. See [original payment record](evidence/finance-original-payment.json).

## Evidence

- [Concurrent duplicate and idempotency cases](evidence/finance-phase1-api-regression.jsonl)
- [Invoice and quotation workflow persistence](evidence/finance-phase1-workflows.jsonl)
- [API search and pagination](evidence/finance-phase1-pagination.jsonl)
- [Populated Finance Overview browser checks](evidence/finance-phase1-browser-populated.jsonl)
- [Browser search and invoice error state](evidence/finance-phase1-browser-regression.jsonl)
- [Quotation error state](evidence/finance-phase1-browser-errors.jsonl)
- [Original persisted payment](evidence/finance-original-payment.json)

## Deployment constraint

The production database was not modified or inspected. Production disables automatic index creation, so the new `uniq_payment_idempotency_key` index must be created through the approved production index migration after checking for pre-existing duplicate non-empty idempotency keys. Until that index exists, the database-backed concurrent idempotency guarantee is not ready for deployment. No deployment or production financial writes were performed.
