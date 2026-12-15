# Verification and acceptance plan

This file distinguishes executed AS-IS verification from **future tests for unimplemented features**. Executed results and exact commands are in [WORKFLOW_VERIFICATION.md](WORKFLOW_VERIFICATION.md). The external contractor journey has not been run because it does not exist yet.

## Test environments

Use disposable databases and isolated server/uploads/test mail. Existing discovery wrappers copy the current local schema/data solely into temporary local verification databases and create clearly synthetic fixture records. They are not a public lab seed mechanism. The public lab must start with clean synthetic data. No official portal account, real bid, identity document, signing token, payment or government write is used for any test.

Retain deterministic actor fixtures for all 16 current roles and record the exact DB grant snapshot. New reviewer grants require explicit approval, not test setup disguised as authorization. Synthetic identities and files must be obviously fictional. Preserve baseline working-tree hashes and the original database's business counts.

## Coverage matrix

| Area | Required positive coverage | Required negative/concurrent coverage | Evidence |
|---|---|---|---|
| Staff auth and RBAC | All roles, current active grants, legitimate historical creator reads | Missing/revoked permission, disabled role/account, stale designation, DB permission lookup failure | API responses and unchanged grant snapshot |
| Token separation | Staff remains staff; contractor session accesses own portal | Contractor token at every staff namespace; staff token as contractor; wrong issuer/audience/algorithm; expired/revoked session | HTTP 401/403; no DB writes |
| Geography | Circle/division/zone/corporation access; creator history; DOP board-wide | Forged filter/scope IDs, wrong entity, mismatched hierarchy | Authorized query cohort and record-level denials |
| Estimate and calculation regression | All formulas, FY numbering, GST excluding LS/additional, versions/ATR | Invalid dimensions/item ownership, duplicate numbering, in-place edit guard, unauthorized updates | SQL values and existing PDF/Excel parity |
| Approvals and sanctions | Normal chain, above-owner maker-checker, FCN/AS/TS/returns | Self-approval/assignment, wrong owner/authority, OTP purpose/expiry/reuse/races, no mapped authority | State/owner/Workflow/AuditLog and numbering reconciliation |
| Public projection | Published PRACTICE list/detail/NIT/BOQ | Draft/internal/official records, staff IDs, confidential values, private paths, unpublished documents, unknown filters | Response allowlist and browser network capture |
| Registration | Test email verification, fictional versioned profile, Approved/Changes requested | Unverified/disabled accounts, reused token, enumeration, excessive attempts, stale review version, unapproved reviewer | Review/account history and mailbox evidence |
| Document ownership | Own synthetic uploads/downloads and manifest binding | Foreign IDs, traversal/URL payloads, MIME/byte mismatch, oversize, unsafe filename, raw FilePath, premature financial read | Bytes/type/hash plus access audit |
| Publication | Approved data/version/manifests freeze | Publish/edit race, missing required manifest, post-publication delete/replacement, stale expected version | Same published snapshot and document digest after retries |
| Bid admission | Own approved account, open window, validated positive decimal, simulated EMD, acknowledged version | Forged ContractorID/role/status, before start, exactly at close, after close, nonfinite/negative/oversize money, foreign attachments | DB predicate and no rejected-request bid/receipt |
| Idempotency | Same key/content returns original receipt | Same key/different body, new key/duplicate contractor, concurrent submissions | Exactly one accepted bid and receipt; no extra audit/delivery |
| Closing race | Approved time/state and serialized acceptance | Concurrent close/submit, lock wait crossing deadline, commit/response loss | DB-clock decision record and approved D07 semantics |
| Transaction rollback | Bid/doc/receipt/audit/intent commit together | Inject failure after each write and before commit; reproduce TX-01 then prove fix | Zero accepted partial bid and no receipt on rollback |
| Opening / evaluation | Approved authority and configured evaluator; disqualification/checklist; rank qualified; persist L1 | Wrong actor, opening too early under approved policy, unopened/pending bids, tie/no-qualified case, mismatched L1 | State/actor/reason and no automatic award |
| Confidentiality | Only approved phase/actor sees financial contents; owner sees own permitted data | Probe lists, open/replay actions, technical responses, files, exports, logs, notifications, HTML/local browser state | Sentinel prices/document markers absent everywhere unauthorized |
| Award / contract | Director persisted-L1 award, LOA, agreed order/agreement sequence | Non-L1/wrong role, duplicate/racing award, partial Agency creation, missing contract evidence, repeated LOA/order/agreement | Tender/Agency/LOA/estimate reconciliation |
| Execution | Start, five progress increments, photos, verified measurements, completion | Wrong owner, cumulative quantity overrun, duplicate records, incomplete contract chain | Start/end stamps, unique counts, measurement balances |
| Billing / finance | WorkCompleted gating, RA/final quantities, OTP desk checks, finance/cheque evidence | Overbilling, return without remarks, stale owner, duplicate inward/payment, fan-out totals | Net/approved/payment/outstanding amounts independently reconciled |
| Reports / exports | All eight reports, Analytics, scope filters, drill-down and matching CSV/PDF/Excel | No extra grants, cross-scope export, missing data versus zero, unsafe CSV prefix, unverified timestamps/SLA | SQL aggregate equality and export/network assertions |
| Accessibility / session UX | Labels, focus, keyboard, mobile, responsive tables, refresh/retry | Empty/error/disabled/loading, duplicate clicks, session expiry, persisted draft/version | Playwright screenshots, semantic assertions and network evidence |
| Operations | Build, private-file persistence, backup/restore, monitored health, notification retry | Dependency/security/configuration failure, disk exhaustion, restore failure, gate disable/rollback | Commands and concrete restore/rollback evidence |

## Full synthetic future acceptance journey

After implementation approval: create a fictional estimate through real staff API/UI; complete the actual routed approvals and sanctions; publish a PRACTICE snapshot; register/verify/review three fictional contractor accounts; submit owned synthetic packages before the approved deadline; obtain immutable receipts; close/open with approved authority; disqualify one on recorded checklist; rank only qualified offers; record L1; award by Director; generate LOA and the agreed contract sequence; verify SiteEngineer handoff and start-work prerequisites. Continue through supported progress, measurement, bill and finance flows. Reconcile estimate/tender/publication/account/bid/receipt/Agency IDs, versions, amounts, hashes, actors and audit events.

The illustrative three bidders/amounts in the specification are teaching examples, not production fixtures or predetermined metrics. Tests choose explicit synthetic values and compute expected results from them; no live records are invented or rewritten to satisfy a report.

## Evidence and acceptance rules

Record command, environment, source baseline, test names/counts, failures/skips/cancellations, screenshots and independent DB reconciliation. Separate browser-only intercepted fixtures (e.g. Reports layout/RBAC client checks) from real API/database journeys. A pass asserting a vulnerability reproduces a finding; it is not proof that the vulnerability is fixed.

Do not weaken state or role assertions, grant a role additional permissions, fabricate receipts/history or skip a failing legacy journey just to make a gate green. A browser navigation/selector/test-environment failure must be distinguished from a reproduced business defect. Retrying a genuinely nondeterministic scenario is evidence only when the cause and both results are recorded. No performance, legal DSC, bank settlement or official API compliance claim is made without the corresponding executed verification and authorization.
