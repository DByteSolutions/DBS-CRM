# Production readiness

**Decision — Withhold deployment sign-off.**

1. **P1** Fix duplicate payment-reference conflict handling and sanitize the error response. Reverify the first payment, same-key replay, reference collision with a different key, and concurrent submissions. The unique index successfully prevented the duplicate record.
2. **P1** Restore Finance Overview invoice and quotation rendering from populated paginated responses. Retest both tabs against their successful API results.
3. **P2** Make connectivity tests seed their own settings and make database targeting configurable for all test files. A clean isolated run still depends on an explicit canonical seed today.
4. **P2** Configure the frontend lint gate so it runs in CI without setup prompts.
5. Complete browser journeys before release for Team & People write actions, candidate and document attachments, role scopes, request and inquiry variants, notifications, invoice and quotation PDFs, finance browser reconciliation, and menu coverage beyond the sampled views.
6. Complete an authorized staging test for the actual proxy, network allowlist, office Wi-Fi and attendance timer/checkout. Simulated signed-assertion passes do not certify the deployed chain.
7. Verify environment-appropriate database credentials and a stubbed mail system before external integration coverage.

[Bug report](QA_BUG_REPORT.md) · [Coverage summary](QA_EXECUTIVE_SUMMARY.md) · [Page matrix](QA_PAGE_BY_PAGE_MATRIX.md)
