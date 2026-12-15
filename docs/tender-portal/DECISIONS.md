# Decision log and approval boundaries

D01, D02, D05 and D07 have explicit practice-only user decisions recorded below. Other entries remain open unless expressly marked as an existing constraint. The owner/reviewer column identifies a decision-maker category, not a new application role.

## Approved practice-only decisions

- **D01 (latest, binding):** L1 Identified → Award Approved → LOA Issued → Work Order Issued → Agreement Executed → Site Engineer Assignment → Work Commencement. This overrides the earlier agreement-before-order reply. Internal/historical behavior stays compatible. No additional contract permission grants.
- **D02:** Existing Tender Officer alone may receive `contractor.review` in the isolated practice environment. Mandatory decision remarks, organization scope, audit and no self-review. Registration approval is separate from technical qualification. No grant has been applied to the existing WMS database.
- **D05:** Two sealed envelopes. Technical access follows authorized technical opening. Financial access requires deadline expiry, finalized technical qualification, the financial opening stage and existing permissions/scope. Disqualified offers remain financially sealed; contractors access their own submissions only. No new financial grants.
- **D07:** New practice schedules use IST and TIMESTAMPTZ. Acquire locks, then use PostgreSQL `clock_timestamp()`; acceptance must be strictly before closing. Receipt follows successful commit. Existing internal DATE behavior stays unchanged. Revision/withdrawal policy D06 remains unresolved and those actions are unavailable.

The table below preserves discovery questions and evidence; its D01/D02/D05/D07 questions are superseded by these explicit decisions.

| ID | Decision needed | Evidence / proposed boundary | Required owner and blocked work |
|---|---|---|---|
| D01 | Canonical award, agreement and work-order sequence for the new channel | Current UI/capabilities use order then agreement; APIs accept both orders; specification illustrates the former. Preserve existing compatibility; do not silently choose official policy | Department workflow owner; new-channel contract sequence and acceptance |
| D02 | Registration reviewer and required fictional eligibility/profile fields | No reviewer account/permission exists; new review keys are proposed but unassigned. Registration approval is not tender qualification | Product/security owner; registration review enablement and any grant expansion |
| D03 | Contractor account cardinality, correction and rejected-registration resubmission | Proposed one account per fictional contractor and Changes requested correction. Multi-user firms, rejection appeal/resubmission and suspension rules not defined | Product/business owner; expanded account lifecycle |
| D04 | Tie, no-bid, no-qualified-bid and unsupported tender-methodology policy | Current code orders equal bids by BidID, rejects zero qualified; no approved procedural resolution verified | Procurement owner; simulation of those exception paths |
| D05 | Financial/identity/EMD disclosure authority and opening quorum/schedule | List masking and API projections disagree; opening completes with at least one bid opened; official reference has stronger confidentiality concepts | Procurement/security owner; external bidding release and confidential document access |
| D06 | Revision, withdrawal, cancellation, corrigenda and re-tender policy | Not authorized by the specification; official FAQ descriptions do not grant local permission | Procurement owner; all corresponding action endpoints/buttons |
| D07 | Precise deadline timezone, early-close authority, admission linearization and timeout/retry semantics | DATE fields cannot encode official-style instants. Recommend explicit TIMESTAMPTZ and DB time check after shared locks; request-arrival versus admission versus commit rule remains to approve | Business/security owner; precise new-channel submission/closing contract |
| D08 | TS explicit-user authority and missing geographic-assignment routing | Explicit user branch broader than role selector; active-user fallback exists; no value thresholds verified | Department workflow owner; any authority/routing changes |
| D09 | Future official manual handoff authority and API availability | Official channel stays disabled. Need official documents, authorized operations, sandbox, security/data-sharing terms and result-review rule | Authorized procurement/integration owner; manual official writes and every official API operation |
| D10 | Synthetic document types, size, validation/scanning, retention, storage and backup policy | No real identity documents; owned private storage and hashes proposed. No claim an absent scanner has approved a file | Product/security/operations owners; upload acceptance and shared lab release |
| D11 | Lab session transport and hosting boundary | Dedicated external identity/audiences mandatory; cookie/CSRF versus bearer storage and same/separate origin need explicit design acceptance | Security/operations owner; external session rollout |
| D12 | Payment settlement, RA during execution, final closure and reopening rules | Current bills require WorkCompleted; cheque issuance marks Paid; archive independent. Do not substitute common industry practice for current rules | Finance/workflow owner; changes to financial business semantics |
| D13 | Public result contents and external notification/clarification scope | Existing internal ranking/notification payloads are not public DTOs; clarification/appeal workflows are not implemented | Product/procurement/security owner; new public result/detail disclosures |

## Existing project constraints carried forward

Training only; separate practice environment/database with fictional data; no official branding deception; no real identity documents, money or legally valid DSC claims; no guessed official API; no role expansion, historical backfill, destructive migration, deployment or push without explicit approval. Preserve all current functionality, original uncommitted work, creator historical access and deliberate DOP board-wide scope.

## Design approval requested after discovery

Approve or amend the architecture, AS-IS compatibility baseline, channel separation, proposed data/API design, security-first phase order and test gates. Assign owners for open decisions. Design approval alone does not assign a new permission, settle an unresolved procurement rule or authorize official integration/deployment. Implementation of each affected path must wait for its blocking decision.
