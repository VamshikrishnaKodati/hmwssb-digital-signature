# Gap analysis and risk register

Status: discovery findings and proposed corrections. **No corrections have been implemented in this discovery.** Passing an existing suite does not negate a separately reproduced control gap.

Evidence classes: **R** = reproduced in disposable local database with real Express/API/SQL; **S** = static source and schema finding; **P** = proposed requirement absent today; **D** = business decision required. The probe's deliberately seeded states test authorization/serialization/rollback, not a fictional claim that those fixtures traversed real approvals.

## Reproduced gaps

| ID / priority | Current evidence | Impact | Proposed change / release gate |
|---|---|---|---|
| AUTH-01 / P0 | **R** SoRAdmin receives 403 from tender detail but 200 from the same tender's preview. `server/routes/tender.js:11,17`; preview controller `:410` has no equivalent entity permission check | A staff role without tender.view can read internal tender/estimate projection; copying this endpoint to public would expose more | Apply current identity, permission and entity scope consistently to protected projections; create an independent public allowlist over practice publication snapshots |
| CONF-01 / P0 | **R** Bid list masks FinancialBidAmount, but preserves a synthetic legacy Documents marker; open-bid response returns the amount before financial evaluation. `bidController.js:94`, `:688` | Per-field list masking is not bid confidentiality; data already reaches the browser in another action response | One phase/actor projection for all bid reads and action responses; separately protect document bytes and metadata; no blanket grant of financial visibility |
| CONF-02 / P0 | **R** Technical-evaluation `updated` contains full Bid rows and a synthetic financial amount. `bidController.js:266`, `:295` | Technical evaluator receives the price before the financial phase | Return a technical DTO only; gate financial opening, amounts, documents, logs, exports and replay responses by the approved disclosure policy |
| IMM-01 / P0 | **R** DELETE of published TenderDocuments metadata returns 200. `tenderController.js:481`; route has tender.update but controller has no publication/owner gate | Published header immutability does not freeze the document package | Published manifest/object versions immutable; deny draft mutation after publication; validate document owner and current state in transaction |
| TX-01 / P0 | **R** Invalid BidDocument category yields 500 while one Bid persists. `bidController.js:167` onwards inserts without a shared transaction | User sees failed submission but duplicate retry can be blocked by a saved partial bid; no complete receipt/audit guarantee | Validate before writes; transactionally insert bid, document references, receipt, audit and notification intent; failed request leaves no accepted bid |

Probe command: `node artifacts/tender-discovery/run-isolated-probes.cjs --backend-only --test-file=discovery-probes.test.js`. One behavioral probe test with five finding groups passed; it asserts the **observed vulnerabilities**, not desired secure behavior. [security-probes.json](../../artifacts/tender-discovery/security-probes.json) and [probe log](../../artifacts/tender-discovery/runtime/probes/backend-targeted.log) contain evidence. An initial run used the wrong seeded login spelling (`sor_admin`); after resolving the actual `soradmin` seed, the final run completed and the test database was removed.

## Architecture, workflow and data gaps

| ID / priority | AS-IS | TO-BE / disposition | Class |
|---|---|---|---|
| ID-01 / P0 | Contractor is staff-managed; no account login, email verification, registration review or ownership binding | Separate ContractorAccount and explicit review permission; authenticated account determines ContractorID | P |
| CH-01 / P0 | No explicit INTERNAL/PRACTICE/OFFICIAL domain boundary or public practice database seed | Separate clean lab environment and channel guard; existing rows remain INTERNAL; official actions disabled | P |
| AUTH-02 / P0 | Generic JWT trusts token designation; no external audience segregation. Shared requirePermission catches lookup errors and continues. Reports have stronger fresh active-identity checks | Fail closed at every new boundary; audience/key separation; current active identity and role; retain report-specific checks | S |
| AUTH-03 / P1 | Legacy read endpoints and navigation use different role/permission patterns; e.g. audit menu includes roles the route rejects; some lists have broad authenticated reads | Record compatibility matrix, remove misleading new navigation, audit entity reads before reuse; do not widen grants to fit navigation | S |
| DOC-01 / P0 | Tender/Bid document rows accept FilePath metadata; no external owned upload, MIME/byte validation, immutable digest manifest or safe-download contract | Private owned document store, opaque IDs, validation, manifest and category authorization; synthetic files only | S/P |
| WF-01 / P0 decision | UI/capabilities: work order then agreement. Controller comments and guards: agreement then order preferred, both accepted. Specification's illustrative sequence follows UI | D01 must choose the new channel's intended sequence while preserving old compatibility; neither is declared official policy by this report | R/S/D |
| WF-02 / P1 | Estimate-side legacy procurement transitions coexist with Tender.Status pipeline, and legacy publication bypasses tender package gate | Explicit compatibility adapters; new portal uses only a reviewed tender-domain path; no silent route deletion | S |
| TIME-01 / P0 decision | Bid start/end/opening columns are DATE; code compares parsed server dates. Early close permitted; start-opening does not independently check scheduled technical opening date | Approved TIMESTAMPTZ deadline policy for new practice publications, server admission and opening checks; retain old semantics pending mapping | S/D |
| CON-01 / P0 | Duplicate-bid DB unique index exists, but submit/close share no row lock; evaluation/award use multi-query state checks with mixed transaction coverage | Lock/conditional transition design and concurrency/rollback tests; no claim all races are solved by a single unique index | S |
| RECEIPT-01 / P1 | SubmissionReference/time exist, but no frozen external receipt binding account, published version and document hashes | Receipt and BidSubmission records created only with accepted commit; idempotent same-content replay | S/P |
| EVAL-01 / P0 decision | Equal amounts sorted by BidID; no qualified bids rejected; completion of opening requires at least one opened bid; checklist fields are partly caller supplied | Explicit tie/no-bid/qualification/opening-quorum decisions; do not label incidental order an approved rule | S/D |
| POLICY-01 / P1 decision | No verified contractor revision/withdrawal, published corrigendum, cancellation, appeal or re-tender policy/API | Disabled until approved; preserve legacy internal behavior and history; do not imitate FAQ allowances as local rules | P/D |
| SAN-01 / P1 decision | Role-based TS assignment limited, explicit-user branch broader; no amount thresholds verified | Confirm authority matrix and fallback rules; do not introduce thresholds or new role permissions | S/D |
| FIN-01 / P1 decision | Finance cheque issuance inserts payment evidence and sets bill Paid. Estimate archive is separate, not universally tied to settlement/zero outstanding | Preserve current semantics; distinguish cheque issuance/recorded payment/bank settlement; closure rules require approval | S/D |
| SLA-01 / P1 | Current timer columns and job exist, but historical target episodes absent; startSla generally leaves existing due values unless force-reset | Report reliable coverage; any future target snapshots prospective only. No backfill or timer rewrite during discovery | S |
| DB-01 / P1 | All 56 migration names recorded, no stored checksum coverage; runner not a per-file transaction wrapper | Additive, reviewed migration rehearsal and explicit rollback; do not rerun deduplication/deletion migrations | S |
| OPS-01 / P1 | Docker/CI/build exist; dependency audits continue-on-error; production backup/private upload persistence and restore drill not demonstrated | Deployment gate requires dependency/security review, storage persistence, restore test and observability; no deployment now | S |
| OFF-01 / blocked | Public official UI/manuals available, authorized official API documentation/access absent | Future discovery only; no endpoints, callbacks, signing protocol or publication capability assumed | P/D |
| QA-01 / release gate | Backend suite passes; full Playwright run exposes additional legacy failures | Record exact outcomes and triage separately; no production-ready claim or implementation changes in discovery | R |

## Preserved capability inventory

Retain SoR/rate history and organization masters; all 16 roles and existing DB grants; creator history and DOP board-wide access; owner-routed estimates, ATR and versions; OTP/digital-signature evidence; FCN/AS/TS numbering and returns; both tender compatibility paths; bids, evaluation, Agency and LOA; work-start prerequisites, progress/photos, measurements; bills, finance and payment evidence; eight reports, Analytics and PDF/Excel/CSV; notifications, SLA/escalation, audit, delete/restore and dashboards.

New external access cannot inherit the broad reach of those staff endpoints. Correcting a security gap must be reviewed for existing legitimate readers and creator history; adding permissions to make tests pass is not an acceptable workaround.

## Overall discovery conclusion

The repository supplies substantial lifecycle functionality, so extending it is preferable to replacing it. It is not safe to expose existing staff tender/bid controllers directly as a contractor portal. Security, transactional acceptance, publication manifests and policy decisions precede public access. Existing tests establish important business behavior but do not establish complete confidentiality or official procurement compliance.
