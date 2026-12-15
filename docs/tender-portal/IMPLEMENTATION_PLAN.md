# Phased implementation plan

Status: **implementation approved and in progress**. The [practice contract sequence increment](PRACTICE_CONTRACT_IMPLEMENTATION.md) implements the latest D01 decision. Registration, bidding and public-portal work must meet their separate security and acceptance gates; this increment does not declare the complete procurement portal released. No deployment, push, historical repair or official operation is authorized by this plan. Keep current staff workflows and the preserved working tree as the regression baseline.

## Phase 0 - Discovery and reverse engineering

Deliver the engineering-specification provenance, repository/doc/migration inventories, actual schema/grants, complete AS-IS diagrams, route contracts, isolated lifecycle execution, five reproduced control findings, public-reference study and test evidence. Existing internal behavior and proposed lab behavior must be clearly labelled. Completion means a reviewable report with limitations, not a production-ready application claim.

Exit: all report links/evidence checked; original files preserved; temporary verification databases removed. Full test failures and unresolved policies remain visible in WORKFLOW_VERIFICATION and DECISIONS.

## Phase 1 - Design approval

Review AS-IS/TO-BE workflows, target modular architecture, ERD, DTOs, proposed API operations, current/proposed actor matrix, channel boundaries, UX and security/test plans. Resolve D01/D05/D07 for affected bid/contract paths and assign D02 reviewer/eligibility decisions. Design approval must identify which capabilities may proceed; unresolved paths remain disabled.

Exit: explicit user approval of the report/phase scope. Role assignments need separate explicit approval if not included in that decision. No code starts before this exit.

## Phase 2 - Security foundations and safe public practice notices

| Work package | Smallest implementation | Verification / exit |
|---|---|---|
| Existing boundary corrections | Current identity/permission/entity checks for reviewed projections; consistent bid action DTOs; published document mutation guard; atomic submission package; keep valid staff consumers | Negative controls for AUTH/CONF/IMM/TX findings; old staff API behavior and all roles tested without new grants |
| Clean practice environment | Separate DB/test mailbox/storage; explicit INTERNAL/PRACTICE boundary; disabled official operations; additive schema rehearsal | No production data copied; cross-channel/ID/session tests; no reclassification of old rows |
| Publication read model | Immutable published version/public DTO/document manifest; public search/details and approved NIT/BOQ downloads | Draft and private-field nonexposure, version/hash checks, no direct staff preview/export reuse |
| Public UX | Clearly named Lab, persistent training notice, accessible filters/detail/download/help | Keyboard, screen sizes, error states and branding review; no government identity imitation |

Rollback: disable public lab routes/flag, retain publication/audit history, keep staff WMS working. No destructive cleanup or automatic historical SLA repair.

## Phase 3 - Contractor registration and review

Add external account/audience boundary, test email verification, fictional profile versions, owned synthetic evidence, review queue and append-only decisions. Add saved-tender and notification ownership in the appropriate small increment. Keep current Contractor business identity separate from staff Users. No reviewer permission is assigned until D02 explicitly approves it; routes remain unavailable otherwise. Resolve session D11 and upload D10 before enabling those capabilities.

Exit: verification expiry/replay/resend limits, inactive account denial, wrong audience denial, profile optimistic concurrency, reviewer authorization and cross-account document/profile tests. Registration approval is demonstrably distinct from tender qualification. Existing staff login/navigation/grants unchanged.

Rollback: disable registration/review while retaining created profiles/review audit. Do not delete external records or repurpose staff records.

## Phase 4 - External bidding and receipts

Add own draft/review/submission UI, separate technical/financial attachments, simulated EMD declaration and immutable receipt. Derive ContractorID from account. Use a transactional acceptance service with current publication/version, ownership/eligibility checks, approved precise deadlines, shared close/submit locking and unique/idempotency constraints. Record external actor origin without breaking staff foreign keys. Revision/withdrawal remain disabled pending D06.

Exit: simultaneous duplicate and closing races, admission after lock wait, invalid/infinite money, late/early submissions, foreign document IDs, disabled/unapproved accounts, changed publication and failure at each write. Retry returns the same receipt only for the same accepted content. No price/document leak in any pre-financial response or log.

Rollback: stop new submissions; retain accepted bids/receipts/audit and support owner reads. Never erase an accepted bid as a rollback shortcut.

## Phase 5 - Opening, evaluation and downstream interoperability

Adapt the existing staff domain path to consume externally originated practice bids. Preserve TenderOfficer opening, configured evaluator, persisted L1, Director award/LOA/contract steps and SiteEngineer start gates. Use the explicitly approved D01 sequence for new-channel presentation while preserving old compatibility. Hold tie/no-qualified-bid/cancellation cases until their policy is approved; do not auto-award.

Verify progress/measurements, RA/final bill gating, Manager/DGM/GM OTP checks, finance and existing recorded-payment semantics. Reports/exports include only authorized data and distinguish practice channel deliberately. No assumption that a cheque equals bank clearance or that final-bill closure is automatic. Do not change DOP/creator geography or add report grants to expose a new chart.

Exit: full synthetic happy path with three external accounts after those features exist; one disqualification and qualified ranking; DB reconciliation of IDs/versions/hashes/amounts/owners/audit; current staff-on-behalf submissions and legacy routes regress cleanly.

## Phase 6 - Quality and operational gate

Run complete backend and browser suites, production build, 16 role dashboards, report/document parity and current-grant comparisons. Add genuine tests for the new boundaries rather than replacing assertions with permissive status arrays. Triage existing browser failures separately before using the full suite as a release gate.

Rehearse fresh additive migrations and backup/restore, private document persistence, safe secret/configuration handling, rate limits, monitoring/error correlation, notification retries, rollback and incident audit. Review dependency issues; do not treat a CI audit marked continue-on-error as a security pass. No unverified performance claim follows from the current five-estimate dataset; load-test a specified synthetic cohort and targets.

Exit: all agreed acceptance gates pass, open risks accepted by the authorized owner and a concrete deployment change is separately approved. Sharing the lab is a deployment decision, not implied by design approval.

## Phase 7 - Future official integration

Blocked until authorized official API documentation, sandbox/access, supported operations, credentials delivery process, security requirements and data-sharing scope are supplied. Then perform a new discovery/design review. Define only verified operations, mappings, external IDs, idempotency, callback/poll validation if actually supported, reconciliation and result-review authority. Manual official handoff is also approval-bound. Never derive private endpoints from website traffic or simulate an official award.

## Dependencies and scope discipline

Prefer React/Express/PostgreSQL and installed PDF/Excel/Playwright tools. No new procurement framework, Python/CouchDB/Robot stack, message broker or cloud platform is required by this design. Extract only functions needed by both the staff and contractor adapters. Keep each increment independently reviewable and reversible. New migrations and role grants are reviewed as concrete changes after this report is approved.
