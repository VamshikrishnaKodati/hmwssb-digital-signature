# System and data design

Status: proposed extension, awaiting approval. Preserve the existing application; add a small, isolated practice surface and reuse verified domain behavior after its security boundaries are corrected.

## Current architecture

```mermaid
flowchart LR
  S[Staff browser / React 18 / Router / Tailwind] --> V[Vite dev proxy or nginx]
  V --> A[Express staff routes / response envelope]
  A --> G[JWT middleware / mixed permission and owner checks]
  G --> C[Controllers: estimates, workflow, tender, bids, execution, finance, reports]
  C --> P[(PostgreSQL / 64 tables)]
  C --> F[Local document and photo storage]
  C --> X[PDFKit / ExcelJS / QR]
  C --> M[OTP mail / notifications / audit / versions]
  J[SLA interval job] --> P
  P --> J
```

The existing server is an Express application with SQL in controllers and some shared helpers/services. It is **not already a service-oriented procurement engine**. Domain extraction should be confined to the new reuse boundaries; no general rewrite, new database technology or microservice fleet is justified. Staff tokens are currently stored in localStorage, and generic authentication does not declare a contractor audience. Reports use a newer current-identity permission guard, while older module checks vary.

Source: `client/src/App.jsx:1`, `client/src/utils/api.js:1`, `client/src/contexts/AuthContext.jsx:1`, `client/vite.config.js:1`, `server/app.js:1`, `server/server.js:1`, `server/config/db.js:1`, `server/jobs/sla-checker.js:1`, `docker-compose.yml:1`.

## Target practice deployment

```mermaid
flowchart TB
  subgraph LAB[Separate practice environment - synthetic data only]
    P[Public / contractor React surface - explicit Lab identity]
    W[Existing internal WMS surface]
    P --> PUB[Public allowlist API]
    P --> EXT[Contractor identity API / audience and ownership guard]
    W --> INT[Existing staff API / current role and scope guards]
    PUB --> D[Tender publication / bid / document domain functions]
    EXT --> D
    INT --> D
    D --> DB[(Dedicated PostgreSQL)]
    D --> FS[Private file store / owned opaque keys / no public directory]
    D --> OUT[Transactional notification intent / test mailbox]
    D --> AUD[Append-only audit and receipts]
    INT --> OLD[Existing execution / reports / exports]
    OLD --> DB
  end
  PROD[Existing WMS deployment and database] -. no data or credential sharing .- LAB
  OFF[Future authorized official adapter - disabled] -. no guessed operations .- D
```

One deployment can host distinct route namespaces/build entry points while keeping one modular Express codebase. Separate contractor identity, token keys/audiences, cookie names or storage namespaces, rate-limit policy and document authorization are mandatory even if the process is shared. Separate origins can be selected at implementation review; do not let that detail replace server ownership checks. No cloud infrastructure choice or paid service is implied.

## Physical AS-IS ERD and data dictionary

[ER_DIAGRAM.md](ER_DIAGRAM.md) contains the complete 64-table/139-FK graph. [AS_IS_ERD.mmd](AS_IS_ERD.mmd) is its reusable Mermaid source. [database-schema.json](../../artifacts/tender-discovery/database-schema.json) holds all 660 columns, 241 constraints, 142 indexes, three trigger declarations and current grants. Migration inventory covers all 56 applied files; tracking checksums are currently unpopulated, so matching names alone is not proof of byte-for-byte migration integrity.

Important actual cardinalities: unique Tender.EstimateID enforces at most one Tender per estimate; TenderEvaluation and BidOpening are each unique per Tender; `(TenderID, ContractorID)` is unique on Bid; TenderVersion stores JSON snapshots; Agency stores agreement/order attributes and is not a login account. FinanceWorkflow's one-per-bill check must be distinguished from a DB-enforced unique constraint. Contractor is a staff-managed business identity and has no account/verification/review link today. UploadedBy on BidDocument points to **Users**, so external actors cannot be written into it as if they were staff.

## Proposed extension ERD

```mermaid
erDiagram
  Contractor ||--o| ContractorAccount : linked_identity
  ContractorAccount ||--o{ ContractorProfileVersion : submits
  ContractorProfileVersion ||--o{ RegistrationReview : reviewed
  Users ||--o{ RegistrationReview : approved_staff_actor
  ContractorAccount ||--o{ VerificationChallenge : verifies
  ContractorAccount ||--o{ ContractorDocument : owns
  ContractorAccount ||--o{ SavedTender : saves
  ContractorAccount ||--o{ ContractorNotification : receives
  Tender ||--o{ TenderVersion : snapshots
  TenderVersion ||--o| PracticePublication : public_projection
  PracticePublication ||--o{ PublicationDocument : immutable_manifest
  Tender ||--o| ProcurementReference : channel_reference
  Contractor ||--o{ Bid : existing_business_bidder
  Tender ||--o{ Bid : receives
  ContractorAccount ||--o{ BidSubmission : authenticated_submitter
  Bid ||--o| BidSubmission : external_origin
  PracticePublication ||--o{ BidSubmission : acknowledged_version
  BidSubmission ||--|| BidReceipt : committed_receipt
  BidSubmission ||--o{ SubmissionDocument : frozen_attachments
  ContractorDocument ||--o{ SubmissionDocument : owned_source
  BidSubmission ||--o{ NotificationIntent : queued_after_commit
  BidSubmission ||--o{ LabAuditEvent : account_or_staff_actor
```

These are **proposed** entities, not migrations. The account-to-contractor link is initially at most one account per fictional contractor for simplicity; multi-user company accounts require an explicit decision before loosening it. Composite constraints must prevent a BidSubmission contractor, tender and publication from disagreeing with its Bid/ContractorAccount. Existing internal bids may have no BidSubmission; that must remain valid.

| Proposed data | Minimum fields / constraints | Reason |
|---|---|---|
| Tender channel extension | ProcurementChannel with legacy INTERNAL default; PRACTICE explicit; OFFICIAL disabled | Never silently republish existing records; channel inherited and checked server-side |
| ContractorAccount | AccountID, unique normalized test email, ContractorID unique FK, password hash, verified-at, active flag, session/version metadata | External identity separate from Users; no staff Designation or staff permission inheritance |
| ContractorProfileVersion | AccountID, monotonically unique version, fictional profile JSON, submitted-at | Review a specific frozen submission, not a moving profile |
| RegistrationReview | ProfileVersionID, decision, reason, ReviewerUserID, occurred-at | Append-only history; staff permission assignment remains unapproved |
| VerificationChallenge | AccountID, purpose, token hash, expires-at, consumed-at, attempt/resend metadata | Single use, expiry and test-mail-only verification/recovery |
| ContractorDocument | AccountID, private storage key, safe original name, media type, byte length, SHA-256, purpose, validation state, uploaded-at | Never accept a caller FilePath as trusted storage; no real PII |
| PracticePublication | VersionID unique FK, public projection, channel, precise proposed opening/closing instants, published-at and public ID | Publish an allowlisted snapshot rather than joining mutable internal rows |
| PublicationDocument | PublicationID, immutable object version/key, digest, public document type | Snapshot includes approved NIT/BOQ manifests; later edits do not replace bytes |
| ProcurementReference | TenderID unique, channel, official external ID/URL, evidence document references, review metadata | Future authorized manual evidence only; not proof of official publication; exact lifecycle pending D09 |
| BidSubmission | BidID unique, AccountID, PublicationID, tender/version, idempotency key, canonical request digest, accepted-at | Preserve staff SubmittedBy FK; bind external actor and acknowledged publication separately |
| BidReceipt | SubmissionID unique, opaque receipt ID, accepted-at, version, immutable manifest digest | One receipt per committed accepted submission; no receipt on failure |
| SubmissionDocument | SubmissionID, owned document/object version, category and digest | Freeze technical/financial/EMD/declaration attachments at acceptance |
| SavedTender / ContractorNotification | AccountID, tender/publication or event reference, timestamps/read state; unique saved pair | Existing Notification.ToUserID is a staff FK; do not reuse it for contractors |
| LabAuditEvent / NotificationIntent | Actor kind and validated actor reference, event type, entity/version, correlation key, time; unique delivery key | External actions and transactional notification intent without forging Users records |

No independent Agreement entity is claimed to exist: the present model stores contract fields on Tender/Agency. No unnecessary new Agreement service or payment gateway is proposed. Public result publication and corrigendum entities must wait for approved publication/version policy rather than inventing statuses.

## Time, money and transactions

Store proposed new event/deadline instants in TIMESTAMPTZ; render explicit Asia/Kolkata date and time. Preserve existing DATE/naive TIMESTAMP semantics until an approved compatibility mapping exists. Do not backfill historical instants or SLA targets. Publish counts of missing/ambiguous values.

Money enters as validated decimal strings, is bounded by an approved precision/limit and stored as NUMERIC. Do not use JS floating-point comparisons as the sole money authority. Reject NaN/Infinity, negative/zero offers and excess precision. Existing estimate GST/LS rules are regression invariants.

Bid acceptance and close must share a lock/conditional-update strategy. Check clock_timestamp after lock acquisition, not transaction-start now() before a long lock wait. Policy D07 must choose the acceptance linearization rule. Transaction includes bid, attachment references, receipt, audit and notification intent; delivery itself occurs after commit with safe retries. Use the existing DB and a simple polling delivery worker if needed, not a new message broker by default.

Existing award, evaluation and document paths have mixed transaction guarantees. Harden only the affected functions, keeping their established staff API adapters. Concurrent publish/edit, partial attachment failure, duplicate submission and closing races are explicit tests; no claim of complete atomicity follows merely from a controller having a BEGIN somewhere.

## Migration and rollout compatibility

Additive migrations only after approval, with reviewed rollback and a schema-only/fresh synthetic seed rehearsal. Keep old rows INTERNAL and new fields nullable where needed for legacy compatibility. Proposed new account/submission/document/receipt relationships must not break existing staff inserts. Do not repurpose SubmittedBy/UploadedBy staff FKs, overwrite historical snapshots or narrow DOP/creator access. Use explicit origin metadata rather than counterfeit staff IDs.

The migration runner sorts file names and records applied names; it does not itself wrap every file or verify stored checksums. Each new migration must explicitly define transactional/irreversible behavior. Migration 052 contains deduplication deletes: do not rerun/imitate historical cleanup against existing records without approval. No migration was executed on the original database for this discovery.

Feature gates start disabled: public practice publication, contractor registration, registration review, external submission and any official operation. Rollback disables new entry points and preserves accepted receipts/audit; it does not delete business history. Backup/restore and private-file persistence must be rehearsed before a lab is shared.
