# Workflow verification evidence

Discovery/design only. Commands below were executed against the preserved current working tree. No application controller, route, migration, permission grant or business record in the original database was changed for discovery.

## Baseline and isolation

- Repository HEAD: `b9e34ac`; pre-existing uncommitted application/test/skill/report changes are part of AS-IS, not discarded.
- Specification source: supplied Downloads DOCX, copied to `docs/WMS_Codex_Master_Engineering_Specification.docx` because that requested repository path did not exist. SHA-256: `6c64d14bb3c30db418caa329396e80e2c00313adc2333310351f754581e06f66`. All 13 sections, table paragraphs, header and footer were extracted/read. No comment/footnote parts were present in the package listing.
- Initial structural inventory: 394 first-party text files / 65,369 lines; 56 migration files, 33 documentation files, 189 route declarations including middleware; mounted concrete API catalog has 187 method/path registrations including health.
- Original DB inspection used a read-only repeatable-read transaction. Evidence: [database-schema.json](../../artifacts/tender-discovery/database-schema.json). It records 64 tables, 660 columns, 241 constraints, 139 foreign keys, 142 indexes, three trigger declarations, 56 applied migration names, 16 roles, 60 permissions and 128 role-permission links. Stored migration checksums are absent, so names are not a checksum guarantee.
- Local business counts at inspection: 5 estimates/abstracts, 3 tenders, 6 bids, 5 contractors, 1 agency, 59 workflow events, 19 estimate version snapshots, 4 tender snapshots; zero current Billing/FinanceWorkflow/BillingPayments/MeasurementBook/WorkProgress rows. These counts describe the local database, not a fabricated analytics dataset or production-load sample.

Discovery wrappers were copied into `artifacts/tender-discovery/` and adjusted only to place evidence in a separate discovery directory. They reuse the existing isolated runner: temporary PostgreSQL copies, temporary server/uploads/OTP files, intercepted mail, separate 5002/5175 browser services and guarded database cleanup. Test-only setup may directly insert labelled synthetic states for specific security probes; real lifecycle tests use actual API commands and existing database logic. Such probes are not claimed as complete business approval histories.

## Executed checks

| Command | Result | Meaning / evidence |
|---|---|---|
| `node artifacts/tender-discovery/inspect-database.cjs` | PASS; read-only catalog/count snapshot | Actual keys/types/grants/migration evidence, not a migration execution |
| `node artifacts/tender-discovery/run-isolated-backend.cjs --backend-only` | **478 passed; 0 failed/cancelled/skipped**, 33 files | [backend log](../../artifacts/tender-discovery/runtime/backend/backend-full.log), [result](../../artifacts/tender-discovery/runtime/backend/full-regression-results.json) |
| `node artifacts/tender-discovery/run-isolated-probes.cjs --backend-only --test-file=discovery-probes.test.js` | **1 behavioral probe test passed**, five finding groups reproduced | [finding data](../../artifacts/tender-discovery/security-probes.json); tests assert observed gaps, not secure acceptance |
| `npm.cmd run build` in `client` | PASS | [fresh production build log](../../artifacts/tender-discovery/build.log); no frontend unit-test script is defined |
| `node artifacts/tender-discovery/research-public.cjs` | Initial sandbox denial; authorized network rerun read all eight public references successfully | [public capture index](../../artifacts/tender-discovery/references/index.json); no official login/submission |
| `node artifacts/tender-discovery/run-isolated-browser.cjs --browser-all` | **100 passed, 32 failed, 0 skipped**, all 132 cases executed; 25.7 minutes | [full browser log](../../artifacts/tender-discovery/runtime/browser/browser-full.log), [result](../../artifacts/tender-discovery/runtime/browser/full-regression-results.json); failures retained, source not altered |

## Lifecycle coverage from actual backend suites

| Workflow | Executed source evidence | Verified boundary |
|---|---|---|
| Estimate → routed approvals → FCN/AS/TS | `golden.test.js`, `workflow-transitions.test.js`, `mdfinal.test.js`, `ts.test.js`, `dgm-forward.test.js`, `estimate-edit-permission.test.js` | Real state/owner/OTP/version/authority checks; normal and above-owner maker-checker paths |
| Geography and permission edits | `locationscope.test.js`, `permissions.test.js`, `reports-security.test.js` | Current role matrices, location scopes, creator history, deliberate DOP board-wide behavior, report/export revocation |
| Draft/publication and date gates | `tenderdraft.test.js`, `t3.test.js` | Ready predicate, versioning, publication validation, early/late/duplicate bids and opening roles |
| Technical → financial → L1 → award | `tenderpipeline.test.js`, `evalauthority.test.js`, `golden.test.js` | Configured authority, checklist disqualification, qualified ranking, persisted L1 and Director award |
| Agreement/order and SiteEngineer handoff | `agreement-reconcile.test.js`, `loa.test.js`, `workexecution.test.js` | Both accepted contract sequences, duplicate/negative gates, agreement reconciliation and work-start prerequisites |
| Progress, measurement and bills | `measurement.test.js`, `progress-photos.test.js`, `billingdashboard.test.js`, `golden.test.js` | Quantity/percentage/idempotency behavior, WorkCompleted gating, bill checks/returns and OTP |
| Finance, reports and exports | `golden.test.js`, `phase4.test.js`, `pdfparity.test.js`, `reports-security.test.js`, `analytics-metrics.test.js` | Existing recorded-payment semantics, financial aggregation and source coverage, PDF/Excel/CSV and geographic access |
| OTP delivery | `otp-delivery.test.js` and real request-OTP journeys under mail interception | Current registered recipient resolution and delivery failure semantics; no real mailbox delivery was attempted |

These tests establish technical behavior, not departmental approval of ties, contract ordering, official signing, deadlines, payment settlement or a public contractor account flow. The latter is absent and remains future work.

## Reproduced uncertainty resolution

Contract order was ambiguous across specification/UI/controller comments. Static guards and executed agreement-reconciliation tests establish that both sequences are accepted. The report keeps both in AS-IS and opens D01 for the new channel. It does not silently settle policy.

Financial confidentiality was uncertain. The isolated probe establishes list masking alongside disclosure through open-bid/technical-evaluation responses and a legacy document field. Published document deletion and partial submission after attachment failure were also reproduced. Their desired-secure regression tests belong to approved implementation; this discovery did not change the source to make the observations disappear.

## Full browser run

The full suite was executed rather than inferred from earlier focused subsets: **100 passed, 32 failed, no skipped cases**. The passing cases include all 16 role dashboard integrity tests, 21 Reports checks and 40 tender draft/bid/award/negative checks. Reports tests explicitly intercept API fixtures; the other lifecycle tests use isolated real services.

| Failing file | Count | Observed failure / limitation |
|---|---|---|
| `01-login.spec.js` | 5 | Login navigation aborts (`net::ERR_ABORTED`) for Manager, GM, TenderOfficer, SiteEngineer and FinanceClerk. This is observed browser navigation failure, not proof those backend logins fail |
| `04-golden-lifecycle.spec.js` | 18 | Initial create form fill times out; later action/OTP waits cascade, eventually leaving undefined tender/bill references. Downstream failures do not independently prove every business transition is broken |
| `07-workflow-progress.spec.js` | 4 | Uses hardcoded estimate IDs such as 2429/2430; expected workflow elements absent in this isolated cohort. Fixture-independent setup is needed before judging the component |
| `08-officer-data-flow.spec.js` | 4 | Old dashboard/list expectations such as Pending Review and filter/detail selectors are not found; requires current UI/API trace and fixture review |
| `09-director-agency-selection.spec.js` | 1 | Expected agency-selection queue/rows absent; test assumes a particular published-owner cohort |

[browser-failures.json](../../artifacts/tender-discovery/browser-failures.json) records all failing names and extracted errors. The text log is retained. Temporary per-failure screenshots/traces referenced by that log were removed with the isolated directory; they are not claimed as retained artifacts. Public-reference screenshots and current Reports screenshots are retained separately under discovery evidence. No failed assertion was skipped or weakened, and no UI/test fixture fix was applied because the request stops at discovery/design.

The next approved implementation/test-maintenance phase should first make those journeys self-contained, use current accessible selectors and trace the login navigation/first golden failure. Retain genuine business-state assertions. The entire application is not release-ready from backend results alone.

## Preservation and remaining boundaries

Pre-existing file hashes were captured in [preexisting-worktree-hashes.json](../../artifacts/tender-discovery/preexisting-worktree-hashes.json). Existing Reports screenshot evidence is backed up before the broader suite can regenerate it and restored when changed. Discovery output is under `docs/tender-portal/` and `artifacts/tender-discovery/`, plus the requested source DOCX copy. Final preservation/cleanup verification is recorded in the report index.

Final checks: all **94 pre-existing working-tree file hashes match**, none are missing. One regenerated Reports screenshot differed and was restored; this run's captures were copied into the new discovery directory first. All temporary test databases were removed. [database-after.json](../../artifacts/tender-discovery/database-after.json) has the same schema, constraints, indexes, triggers, migration metadata and grants as the initial snapshot; business-table counts are unchanged. LoginAudit alone increased by one during the observation window; attribution was not established, so this report does not claim every operational counter was frozen.

Fresh database bootstrap/seed replay, production load/penetration testing, bank settlement, real SMTP delivery, actual DSC hardware, authenticated official workflows and official API behavior are not verified here. No new contractor/account/reviewer/receipt endpoint exists to test yet. These are explicit limits, not implied passes.
