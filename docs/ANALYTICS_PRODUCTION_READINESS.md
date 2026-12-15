# Reports and analytics readiness

## Implemented

- [x] Phase 1 authorization preserved: reports.view, estimate.view, current active accounts/roles, geographic scope, creator history and DOP board-wide scope.
- [x] Canonical status/date/episode definitions and no historical SLA writes.
- [x] Core SQL aggregates, matching drill-down/CSV, authorized options and explicit coverage.
- [x] Permission-gated tender, agency, progress, billing, finance and current SLA analytics.
- [x] Three-tab responsive UI, all eight reports, sortable/paginated tables, keyboard controls and exact-value chart alternatives.
- [x] Complete PDF/Excel generators and correct filenames preserved.
- [x] No new application dependencies or destructive migrations.
- [x] Existing uncommitted work preserved. No deployment or push performed.

## Verification

- Focused server checks: 81 passed, covering metrics, scope, all 16 roles, current permission checks, stale sessions, dates, money, payment fan-out, missing dates/targets, documents and OTP delivery. The focused suite is also run with `TZ=UTC` to verify explicit India reporting time semantics.
- Focused browser checks: 21 passed, covering all tabs, eight reports, CSV/PDF/Excel, filters, drill-downs, revocation, keyboard use, empty/error states and six viewport/theme combinations. Six added cases reproduce the full-width register schema and verify readable rows, local keyboard scrolling and complete CSV output. Frontend production build passed.
- The 16 existing role dashboards passed against isolated services. The latest 21 reports checks were verified separately.
- Complete backend regression: 478 passed across all 33 files, with zero failures, cancellations or skips.
- Read-only current-database counts and amounts reconcile; see ANALYTICS_RECONCILIATION.md and its JSON evidence.
- The application has no separate frontend unit-test script. Frontend validation uses the build and Playwright.
- Before/after images use explicit browser fixtures; they are layout evidence, not claimed production metrics.
- Tender browser journeys: 40 passed against isolated services, including draft creation/edit/preview, publication, bid opening, evaluation, award, work order, agreement and negative permission/state gates. No cases were skipped.

## Production gate remains open

The final full isolated backend run completed: **478 tests, 478 passed, zero failed, cancelled or skipped**. Legacy journey fixtures now provide the required agreement/work-order data, update the authoritative agency created by award, and publish before agency creation. The damaged-record test first asserts that missing agencies cannot be finalized, then deliberately removes its isolated fixture after a valid transition. The tender test uses an assigned loopback port and tests the current agreement requirements. No production prerequisite, permission or workflow transition was changed to make these tests pass.

The missing generated browser fixture is resolved. The isolated runner creates real estimates and tenders through the authorized workflow APIs, stores returned IDs in a temporary directory, and supplies an independent tender to the negative journey. No fictitious ID or direct workflow-state rewrite is used. Browser collection now discovers all 132 cases. Complete execution of all 132 cases remains unverified; reports, role dashboards and the affected tender journeys have been checked separately.

Evidence is in `artifacts/reports-analytics/backend-full.log`, `full-regression-results.json`, `dashboard-regression-results.json`, `browser-full.log` and `browser-discovery-failure.log`. Regression uses a separate temporary database and server copy, intercepted mail and isolated uploads. Temporary databases/files are removed afterward.

Current tender evidence is in `tender-regression-results.json` and `browser-full.log`; `browser-collection.log` confirms collection. `browser-discovery-failure.log` is retained as the earlier failure record.

Historical SLA compliance, unavailable publication-to-award timestamps, historical role identity, and a portfolio physical progress percentage remain deliberately unavailable where evidence or an approved weighting rule is absent. New operational analytics access for report-only roles requires explicit permission approval.

**Complete execution of the 132-case browser suite remains a release gate.** The reported layout problem and affected regression/fixture failures are resolved; that does not establish a full application release approval or authorize changes to business rules, historical data or role grants.

## Changed implementation areas

Server: reportAccess middleware; shared report filters and canonical metric helpers; report, analytics and document controllers/routes; current account activity in auth profile payloads. Client: report permission gate/navigation, refreshed permission reads, Reports workspace, chart/table components and scoped styles. Tests: focused server suites, reconciliation script, isolated regression runner and reports Playwright coverage. Skill installation adds Unslop, Ponytail and skills-lock.json; existing UI UX Pro Max was retained.
