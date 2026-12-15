# API contracts

The [complete current route catalog](EXISTING_API_CATALOG.md) records 187 concrete method/path registrations, including health, and their middleware/handler evidence. The contracts below preserve the existing staff boundary and propose a **new, disabled-by-default practice API**. They are design artifacts, not implemented routes. No external Telangana API endpoint or payload is specified.

## Existing contract conventions

`server/app.js:43` wraps JSON success as `{ "success": true, "data": ... }` and failures as `{ "success": false, "error": { "code": "...", "message": "..." } }`. Additional controller details may be nested in error. PDF/Excel/CSV are binary/text downloads and bypass that JSON shape. Authentication uses `Authorization: Bearer <staff session>`; the client unwraps success and handles 401 in `client/src/utils/api.js:1`.

Existing errors vary by command: validation/state failures commonly 400, role/owner 403, missing record 404, duplicate/state race 409, publication readiness 422, OTP cooldown 429, generic legacy failure 500 and report/export unavailable 503. Do not normalize old codes or response fields in a portal change without compatibility tests.

## Critical existing staff contracts

| Route | Request / preconditions | Successful result and important denials |
|---|---|---|
| `POST /api/estimates` | NameOfWork, WardID, WorkCategory, Items (ItemID, FormulaType, dimensions, Unit, Rate), optional FY/GST/LS/additional rows; estimate.create and ward scope | 201 created estimate/details/abstract; server resolves hierarchy/number; validation 400, scope 403 |
| `POST /api/workflow/:id/submit/request-otp` then `/submit` | Draft/Reverted, current owner and estimate.submit; OTP purpose submission; submit body otpCode/remarks; saved ATR on reverted header | OTP metadata then state/owner handoff; 400 invalid OTP/ATR/items/state, 403 owner/grant, 409 consumed/racing OTP/state |
| `POST /api/workflow/:id/{approve,sign,cgm-submit,dop-approve,ed-approve,md-final}` | Corresponding `/request-otp`; current role/owner/status; purpose-specific OTP; signature certificate identifier where applicable | Usual ladder in AS_IS; no assumed monetary threshold; history/audit and next desk |
| `POST /api/workflow/:id/revert` | Current owner, supported current state, nonempty remarks | Reverted, creator ownership/version history; saved ATR required before subsequent submit |
| `POST /api/workflow/:id/generate-fcn` and `/generate-admin-sanction` | Director/current owner, proper predecessor; sanctionNo retained for legacy inputs, server numbering in current handlers | Generated linked FCN/AS and state; duplicate/invalid authority denied |
| `POST /api/workflow/:id/assign-ts-authority` | AuthorityRole or AuthorityUserID; Director/current owner; AdminSanctionGenerated; cannot self-assign | TSPending and TSID; current explicit-user behavior needs D08; 400/403/409 gates |
| `POST /api/workflow/:id/approve-ts` or `/return-ts` | Assigned user/role/current owner and Pending TS; remarks | TSApproved with generated TS number and TO handoff, or return; no fabricated historical approval |
| `GET /api/tender/ready` | tender.view and TO-owned eligibility | Array with FCN/AS/TS readiness and approved estimate value; not public |
| `POST /api/tender` | EstimateID plus cleaned draft fields; tender.create; actual readiness and owner | 201 TenderDraft/readiness; approved value derived server-side; 400 ineligible, 409 developed tender exists |
| `PUT /api/tender/:id` | Draft field updates; tender.update; current draft owner; valid date ordering | Updated draft/version/readiness; 400 locked or invalid, 403 wrong owner |
| `POST /api/tender/:id/publish` | tender.publish; TenderDraft/ReadyForPublication and readiness/document/date requirements | Published row, version snapshot/readiness; 422 unmet requirements, 409 race/state |
| `POST /api/tender/:id/close` | tender.publish route gate; open published state | BidsClosed and timestamps; 409 repeated/invalid state |
| `POST /api/bids/tender/:id` | Staff TO plus bid.submit; ContractorID or contractor fields; TechnicalBid, FinancialBidAmount, Documents, EMD, Declarations; server open window | 201 saved bid/reference; duplicate 409; current transaction/serialization gaps must be fixed before external reuse |
| `GET /api/bids/tender/:id` | TO/Director canManage; FinancialBidAmount masked without bid.financial.view | Array of current staff Bid DTOs; legacy Documents remains a gap; not an external list |
| `POST /api/tender/:id/bid-opening/start`, `POST /api/bids/:bidId/open`, `POST /api/tender/:id/bid-opening/complete` | bid.open; correct Tender.Status; complete requires opened count > 0 | Opening metadata/state; direct opening response currently leaks amount; proposed DTO correction must retain meaningful staff behavior |
| `POST /api/bids/tender/:id/evaluate/technical` | Assigned evaluation authority and tender.evaluate; results[{BidID,Qualified,Remarks,Checklist}] | updated rows, pending count and next state; failed criterion disqualifies; raw updated rows are confidentiality gap |
| `POST /api/bids/tender/:id/evaluate/financial` | Assigned evaluator; technical complete; optional remarks by bid | Ranked qualified bids/percentage and FinancialEvaluation; 400 no qualified, 409 state, 403 authority |
| `POST /api/bids/tender/:id/l1` | FinancialEvaluation, assigned evaluator, persisted ranking; optional methodology | evaluation/l1/TenderStatus; does not award; current only lowest-qualified implementation |
| `POST /api/bids/tender/:id/award` | Director and tender.award; persisted L1; optional BidID must match L1 | winner/agency/WorkAwarded; 400 different bidder, 409 missing L1 or state |
| `POST /api/loa/tender/:id/generate` | Director plus tender.workOrder; WorkAwarded | LOA record; subsequent print route/UI retained; no automatic Tender.Status transition |
| `POST /api/bids/tender/:id/work-order`, `/agreement` | Director and respective grants, WorkOrderNo or AgreementNo, supported current state | Contract stamps; agreement reconciles estimate to AgencySelected; both orderings currently supported; duplicate conflict |
| `POST /api/workflow/:id/start-work`, `/complete-work` | Current owner and work.start/complete; correct state; start needs complete agency/contract evidence | WorkStarted/WorkCompleted with stamps/SLA/handoff; missing prerequisites 400, owner/grant 403, duplicate transition 409 |
| `POST /api/progress`, `POST /api/measurement` | Permission/current owner, active work; allowed percentage or nonnegative quantities/detail relationship | 201 new / 200 identical replay; limits/invalid parent 400; measurement verification separate |
| `POST /api/billing/prepare`, `/:id/submit`, `/:id/check`, `/:id/return` | WorkCompleted for prepare; existing bill role/owner/status; submit/check OTP; return remarks | Draft/reused draft; Manager/DGM/GM ladder or return; quantity and stale-state checks retained |
| `POST /api/finance/inward`, `/:id/{verify,recommend,approve,cheque}` | Existing finance role/grant/state; BillID/inward metadata; ChequeNumber required at final step | Finance progression; current cheque evidence inserts payment and marks Bill Paid; not bank-clearance API |
| `GET /api/reports/*`, `/api/reports/analytics{,/records,/options}` | Fresh active reports.view, authorized cohort and validated filters | Eight report projections, analytics and drill-down/CSV; 403 grant/scope; 503 service unavailable; null/unavailable distinct from zero |
| `GET /api/exports/:id/{pdf,excel}` | Fresh active estimate.view plus entity scope | Existing complete attachment; positive ID validation; out-of-scope 403; unchanged generators |

Other exact method/path registrations, including users/roles/audit, notifications, master data, measurements, photos, document routes, deleted estimates and legacy workflow commands, remain specified by the catalog and referenced handlers. Existing document/report contracts are not reused as public endpoints.

## Proposed external conventions

- Base namespaces `/api/public`, `/api/contractor`, `/api/lab`; only enabled in the approved practice environment. Public and contractor resources use opaque external IDs rather than leaked internal EstimateID/UserID values.
- Preserve the familiar JSON success/error envelope. Use closed, allowlisted DTOs. Public list: `{items, page, pageSize, total}`; page defaults 1/20 with maximum 100 as a proposed technical bound. Filter allowlists: search, category, published/open/upcoming/closed public state and deadline range, with semantics stated explicitly.
- Store new instants as TIMESTAMPTZ; serialize ISO 8601 UTC; display Asia/Kolkata. Proposed money DTO is a validated positive decimal string with currency INR. Precision/amount limits and exact admission boundary require D07 approval.
- Contractor sessions are a separate security scheme. Staff sessions cannot identify an external contractor and contractor sessions cannot authorize staff routes. Session transport remains D11.
- Wrong ownership returns a generic 404; role/approval failures 403; invalid fields 400; state/version/idempotency/deadline conflict 409; invalid package 422; rate limit 429; unavailable/disabled service 503. Exact codes are proposed for new routes only.

## Proposed operation matrix

| Method / route | Audience | Inputs | Output / gate |
|---|---|---|---|
| `GET /api/public/tenders` | Visitor | Allowlisted filters and paging | Published PRACTICE summaries only; never drafts or internal records |
| `GET /api/public/tenders/:publicId` | Visitor | Opaque publication identifier | PublicTender DTO and approved manifest; 404 otherwise |
| `GET /api/public/tenders/:publicId/documents/:documentId` | Visitor | Manifest-scoped document ID | Approved versioned NIT/BOQ bytes; no arbitrary FilePath |
| `POST /api/contractor/register` | Anonymous | Test email, password, consent to training scope | Generic registration acknowledgment; hashed verification challenge/test mail; no role in body |
| `POST /api/contractor/verify-email` | Anonymous challenge holder | Single-use opaque verification token | Verification acknowledgment; invalid/expired/replayed denied |
| `POST /api/contractor/login` | Anonymous | Test email/password | Separate contractor session and AccountSummary; rate limited |
| `POST /api/contractor/logout` | Contractor | Current session | Revocation/clear-session acknowledgment under approved session model |
| `GET /api/contractor/me` | Contractor | Session | Own AccountSummary/profile review state; no password hash/challenge internals |
| `PUT /api/contractor/profile` | Contractor | Fictional profile fields and expected version | Own draft version; required fields/review edit rules D02/D03 |
| `POST /api/contractor/registration/submit` | Verified contractor | Expected profile version and owned synthetic evidence IDs | Submitted profile version/review acknowledgment; approval not implied |
| `GET /api/contractor/documents` | Contractor | Category/paging | Owned document metadata and validation state |
| `POST /api/contractor/documents` | Contractor | Validated binary upload, name/category metadata; bounded bytes | Document ID/type/size/digest/state; types/limits D10; no caller storage key |
| `GET /api/contractor/documents/:documentId` | Owner | Owned ID and session | Authorized owned bytes; submitted immutable version retained |
| `POST /api/contractor/tenders/:publicId/bids` | Verified, registration-approved contractor | BidSubmissionRequest and Idempotency-Key | 201 accepted BidReceipt; 200 same-content replay; 409 key/content/duplicate/version/window conflict; atomic commit |
| `GET /api/contractor/bids` | Contractor | Paging/status | Own submissions only; no other bidders or internal rankings |
| `GET /api/contractor/bids/:submissionId` | Owner | Opaque submission ID | Own bid/submission version and receipt reference |
| `GET /api/contractor/bids/:submissionId/receipt` | Owner | Opaque submission ID | Immutable committed receipt DTO; 404 other account |
| `GET /api/contractor/saved-tenders` | Contractor | Paging | Own saved published references |
| `PUT /api/contractor/saved-tenders/:publicId` | Contractor | Published practice reference | Idempotent save; cannot save an undisclosed draft |
| `DELETE /api/contractor/saved-tenders/:publicId` | Contractor | Own saved pair | Idempotent remove |
| `GET /api/contractor/notifications` | Contractor | Paging/read filter | Own sanitized messages |
| `PATCH /api/contractor/notifications/:id` | Owner | read=true | Own read-state acknowledgment |
| `GET /api/lab/registrations` | Staff with proposed contractor.review | Status/paging | Submitted profile versions; remains unavailable until explicit grant decision |
| `GET /api/lab/registrations/:id` | Same reviewer permission | Submitted registration version | Synthetic profile/evidence/review history |
| `POST /api/lab/registrations/:id/decision` | Same reviewer permission | expectedVersion, Approved/Rejected/ChangesRequested, reason | Append-only decision/current review state; competing decision 409 |
| `POST /api/lab/tenders/:id/publications` | Staff with existing tender.publish and approved lab policy | expectedTenderVersion and approved public document IDs | Atomic frozen publication/manifest; no automatic grant expansion or old-row reclassification |

Recovery/verification resend, results publication, corrigenda, clarification, revision/withdrawal and manual official references are decision-bound extensions. Do not ship inferred endpoints for them. Their requirements and security tests must be approved before implementation; official remote endpoint contracts are entirely undefined.

## Proposed DTO definitions

**PublicTender**: publicId, title, category, publishedVersion, state, publishedAt, submissionOpensAt, submissionClosesAt, public document descriptors, trainingNotice. Optional estimated value may be exposed only if approved in the public field list. Excludes internal estimate joins, staff identities, draft readiness/SLA internals, bidders, confidential attachments and internal URLs.

**AccountSummary**: accountId, fictional display name, test email, emailVerified, active, profileVersion and registrationDecision. It never carries staff Designation/RolePermission, password/challenge hashes or another contractor's identity.

**BidSubmissionRequest** (illustrative design, not production data):

```json
{
  "publicationVersion": 2,
  "technicalDocumentIds": ["owned-synthetic-technical-id"],
  "financialOffer": { "currency": "INR", "amount": "950000.00" },
  "financialDocumentIds": ["owned-synthetic-financial-id"],
  "emdDeclaration": { "mode": "SIMULATED", "acknowledged": true },
  "declarationDocumentIds": ["owned-synthetic-declaration-id"],
  "acknowledgedPublication": true
}
```

ContractorID, AccountID, TenderID, SubmittedAt, Rank, IsSelected, TechnicalStatus, file paths and staff actor IDs are forbidden caller fields. Server resolves account, contractor, channel, tender, publication version and acceptance time. The exact eligibility/declaration fields remain D02/D05; this example is not an approved tender-policy template.

**BidReceipt**: receiptId, submissionId, publicTenderId, publicationVersion, acceptedAt, category/digest manifest, trainingNotice. Immutable after acceptance; same receipt on valid replay; downloadable representation generated from this record. Only its owner or explicitly approved staff can read it. A receipt hash is not a legal DSC.

**RegistrationDecisionRequest**: expectedVersion, decision in Approved/Rejected/ChangesRequested, mandatory reason. Reviewer identity/time derive from staff session and DB clock. Rejection appeals and automatic expiry are not invented.

## Transaction contract

```mermaid
sequenceDiagram
  participant C as Contractor
  participant A as External guard
  participant D as Submission domain
  participant P as PostgreSQL
  participant N as Test-mail worker
  C->>A: Bid request and idempotency key
  A->>D: Valid account identity, not caller ContractorID
  D->>P: BEGIN; lock tender/publication and eligibility
  D->>P: Recheck channel, state, version, DB time and ownership
  alt Original accepted retry
    P-->>D: Same content and saved receipt
    D-->>C: 200 original receipt
  else New valid bid
    D->>P: Insert Bid, immutable references, receipt, audit, intent
    D->>P: COMMIT
    D-->>C: 201 committed receipt
    N->>P: Claim committed delivery intent
    N-->>C: Test email receipt notification
  else Invalid or any write failure
    D->>P: ROLLBACK
    D-->>C: Error with no accepted partial bid
  end
```

Closing and acceptance use the same serialization boundary. Compare canonical request digest on retry, do not disclose another account's receipt, and recheck time after lock wait under D07. Exact financial disclosure is a separate phase/actor projection, including action responses. API acceptance tests must inspect actual network payloads and database rows, not just a UI success toast.

## Implemented practice portal contracts — 8 December 2026

All routes below require the separate synthetic-only lab environment; they are disabled on the original WMS service. JSON uses the existing `{success,data}` / `{success:false,error:{code,message}}` convention. Public DTOs allowlist published notice fields and generic NIT/BOQ metadata, never internal identities, bidder contents, raw bytes or private paths.

| Route | Identity / input | Returned data / behavior |
|---|---|---|
| `GET /api/public/organizations` | Anonymous, enabled practice DB | Configured practice organization identifiers/names |
| `GET /api/public/tenders` | Anonymous; `search`, `state=open/upcoming/closed`, positive `page` | Published-only notices; 20/page, total, explicit server-derived window state and IST-compatible timestamps |
| `GET /api/public/tenders/:publicationId` | Anonymous opaque published ID | Reference/title/organization/category/scope/eligibility/simulated EMD/version/schedule/server time; frozen public document ID/kind/digest |
| `GET /api/public/tenders/:id/documents/:documentId` | Anonymous, document belongs to that published notice | Unofficial NIT PDF or BOQ XLSX |
| `POST /api/contractor/register` | Fictional email, password 12–128, company, configured organization, synthetic acknowledgement | Generic 202; local operator verification mail only, token never returned by API |
| `POST /api/contractor/verify-email` | One-use unexpired token | Marks actual verification timestamp, consumes digest and audits |
| `POST /api/contractor/login` | Own fictional email/password | HttpOnly/SameSite cookie, account summary, CSRF value; staff identity is separate |
| `GET /api/contractor/me` | Active unexpired contractor session | Own safe account summary |
| `GET /api/contractor/registration` | Own session | Own registration status/version and decision history/remarks |
| `PUT /api/contractor/profile` | Own cookie + CSRF, company, expected version | Correction in Draft/ChangesRequested only; increments version |
| `POST /api/contractor/registration/submit` | Verified own account + CSRF, expected version, synthetic evidence | Submitted version and actual audit; locks profile/evidence during review |
| `GET/POST /api/contractor/documents` | Own session; mutations CSRF; raw PDF/PNG/JPEG max 5 MB + category | Owned generic metadata; type/size validation; evidence stored privately in PostgreSQL, no scan claim |
| `GET /api/contractor/documents/:id` | Active owner session | Owned bytes with fixed synthetic filename; another owner gets 404 |
| `POST /api/contractor/tenders/:id/bids` | Verified, approved same-organization account + CSRF; idempotency key; current publication version; owned technical/financial/declaration IDs; positive INR string; simulated EMD acknowledgement | Locks tender/publication/account, validates actual DB clock strictly before close, inserts bid/evidence/receipt/audit atomically; 201 after commit or 200 original accepted retry |
| `GET /api/contractor/bids` | Own session | Own accepted receipts and published titles only |
| `GET /api/contractor/bids/:submissionId/receipt` | Own session | Original committed receipt/manifest; other owners get 404 |
| `POST /api/contractor/logout` | Own session + CSRF | Revokes session and expires cookie |

Bid `financialOffer` is `{currency:"INR",amount:"9876.54"}`. The request never accepts caller-controlled ContractorID, actor, acceptance timestamp or receipt ID. A valid original retry retains its original receipt after closing; changed content cannot reuse the same idempotency key. Late new submissions get 409 even if they started before closing. Unknown/cross-owned attachments fail before any partial bid can commit.

Staff `/api/lab` routes use current active account/grants and record scope. Registration decisions require existing Tender Officer plus the explicitly approved practice-only `contractor.review`, configured organization and mandatory remarks/version; same-email self-review is denied. Publication uses existing `tender.publish`, assigned Tender Officer ownership, actual FCN/AS/TS records and a new draft without history. Technical/financial opening uses the existing `bid.open`/`tender.evaluate` authorities, database schedules and finalized qualifications. Financial projections/documents remain sealed for disqualified bidders.

The implemented contract API is described in [PRACTICE_CONTRACT_IMPLEMENTATION](PRACTICE_CONTRACT_IMPLEMENTATION.md). `GET /api/lab/bills/:billId/pdf` additionally requires existing `bill.create`, Billing Officer/authorized assigned engineer identity and record scope. It reads persisted bill/items into a clearly unofficial PDF and introduces no financial calculation or approval transition.

Migration 056 enforces append-only evidence, receipts, manifest links, registration reviews and public documents. Published content/schedules are immutable; only the controlled opening markers can change. Revision, withdrawal, extensions/corrigenda, appeals, tie resolution and official-channel APIs are not inferred from these contracts.
