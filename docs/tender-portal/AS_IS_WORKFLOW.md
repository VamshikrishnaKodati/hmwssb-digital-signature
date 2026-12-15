# AS-IS WMS workflows

Discovery date: 7 December 2026. Status: observed implementation, not an approval of departmental procurement policy. Baseline is commit `b9e34ac` **plus the preserved working tree**, including the uncommitted Reports & Analytics changes. Evidence references use repository-relative `file:line` positions from this discovery.

## Evidence hierarchy

The supplied engineering specification defines the intended project. Its current-state statements were explicitly provisional. Actual source, applied schema and isolated execution determine AS-IS facts; older README/review claims do not override them. Proposed changes are in [TO_BE_WORKFLOW.md](TO_BE_WORKFLOW.md). Public portal descriptions are reference material, not departmental policy or API authorization.

The root README still describes ProcurementOfficer and a shorter approval chain. Migration 038 removed that designation; 041 establishes TenderOfficer opening and Director award duties. An older production review claims MongoDB/Mongoose patterns or 29–34 tables in places; the current application uses PostgreSQL and has 64 local public tables. These documents remain preserved as history.

## 1. Organization, SoR and estimates

```mermaid
flowchart TD
  O[Corporation / Region] --> Z[Zone] --> D[Division] --> C[Circle] --> W[Ward]
  U[Active staff and assignments] --> E[Prepare estimate and item dimensions]
  W --> E
  S[SoR items / rates / units] --> E
  E --> A[Server quantities / item amounts / general abstract]
  A --> V[Draft with version and creator / current owner]
  V --> OTP[Submission OTP and persisted ATR when reverted]
  OTP --> R[Find next authority above current owner's designation]
  R --> Q[Conditional state update / workflow / audit]
  Q --> N[Next desk / SLA / notification]
```

The selected ward determines the organization chain on the server. Circle/division/zone/corporation assignment scopes apply to Manager/DGM/GM/CGM respectively. Creators retain access to their historical estimates after reassignment. DOP assignment is stored, but DOP estimate access is deliberately board-wide. Other roles retain their existing board-wide treatment; this is not permission for a future contractor account.

Quantity formulas are N, L, L×B, L×B×D, N×L and N×L×B×D. Abstract logic separates Civil and material totals; GST applies to estimate cost, excluding LS provisions and additional items. Grand total adds GST, additional items and LS. Estimate authoring/controller inputs and rounding must remain compatible; no rate-policy or tax-policy change is proposed here. Sources: `server/controllers/estimateController.js:184`, `server/utils/calc.js:1`, `server/services/locationScope.js:3`.

## 2. Approval and exception state machine

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted: usual Manager submit / OTP
  Submitted --> DGM_Approved: DGM verification / OTP
  DGM_Approved --> GM_Recommended: GM sign and recommend / OTP
  GM_Recommended --> CGM_Submitted: CGM / OTP
  CGM_Submitted --> DOP_Approved: DOP / OTP
  DOP_Approved --> ED_Approved: ED / OTP
  ED_Approved --> FinalApproved: MD / OTP
  Submitted --> Reverted: current owner and required remarks
  DGM_Approved --> Reverted
  GM_Recommended --> Reverted
  CGM_Submitted --> Reverted
  DOP_Approved --> Reverted
  ED_Approved --> Reverted
  Reverted --> Submitted: usual creator resubmission / saved ATR / OTP
  FinalApproved --> FCNGenerated: Director generates FCN
  FCNGenerated --> AdminSanctionGenerated: Director generates AS
  AdminSanctionGenerated --> TSPending: Director assigns a different authority user
  TSPending --> TSApproved: assigned authority approves
  TSPending --> AdminSanctionGenerated: TS return
  TSApproved --> TenderPublished: legacy estimate-side publish
```

This diagram shows the usual Manager-origin path, not an invariant fixed ladder. Manager, DGM, GM, CGM, DOP and ED can author when granted. Submission finds the first available authority **strictly above the current owner's role**, preventing that owner from reviewing their own submission. DGM-origin work can therefore start at GM rather than DGM. Authority resolution uses active geographic assignments for DGM/GM/CGM, with a legacy first-active-user fallback where mapping is absent. There is no verified amount-threshold routing rule; do not invent one.

Reversion supports additional downstream states in `revertEstimate`; it returns ownership to `CreatedBy` and increments the version. Resubmission requires a nonempty ATR already saved on the header. Specialized returns also exist: return-to-FCN, return-to-Director, return-to-GM and return-to-DGM. Legacy GM/DGM review routes remain alongside technical-sanction routes. They must be retained until an explicitly approved compatibility decision.

Technical sanction role selection accepts DirectorOfAdministration, GM or DGM by `AuthorityRole`; the `AuthorityUserID` branch accepts an active user and records that user's designation. The assigning Director cannot choose themselves. Approval checks current owner, assigned user and recorded authority designation. This explicit-user branch is broader than the role-selector description and needs policy clarification, not a silent restriction. No verified monetary thresholds were found.

MD final approval creates a **Draft tender placeholder**, which is not a publication and is not independently tender-ready. Readiness requires TSApproved plus linked FCN, AS and approved TS records. Sources: `server/controllers/workflowController.js:191`, `:357`, `:768`, `:1105`, `:1186`, `:1849`, `:1930`, `:2016`, `:2132`, `:2241`, `:2589`; `server/services/locationScope.js:287`; `server/utils/tenderReady.js:24`.

## 3. Tender-domain workflow

```mermaid
stateDiagram-v2
  [*] --> Draft: MD placeholder
  Draft --> TenderDraft: owner TO completes eligible estimate package
  TenderDraft --> TenderDraft: edit / previous-version snapshot
  TenderDraft --> Published: readiness and documents gate / publication snapshot
  Published --> BidSubmissionOpen: effective state at server start time
  Published --> BidsClosed: TO close or write-time expiry
  BidSubmissionOpen --> BidsClosed: TO close or write-time expiry
  BidsClosed --> BidOpeningInProgress: bid.open
  BidOpeningInProgress --> TechnicalEvaluationPending: opened count greater than zero
  TechnicalEvaluationPending --> UnderTechnicalEvaluation: assigned evaluator starts
  UnderTechnicalEvaluation --> FinancialEvaluationPending: no Pending technical decisions remain
  FinancialEvaluationPending --> FinancialEvaluation: rank qualified bids
  FinancialEvaluation --> L1Identified: persist selected L1
  L1Identified --> WorkAwarded: Director award
  WorkAwarded --> WorkOrderIssued: current UI / legacy-compatible API
  WorkOrderIssued --> AgreementExecuted: agreement / estimate handoff
  WorkAwarded --> AgreementExecuted: API also accepts agreement first
  AgreementExecuted --> WorkOrderIssued: API also accepts order after agreement
```

Tender and estimate status are different namespaces. Tender publication does not itself establish every estimate-side legacy transition. The separate `/api/workflow/:id/publish-tender` path updates EstimateHeader and a Tender row without the same tender publication snapshot gate. The estimate-side close/evaluate/L1/award/order/agreement routes remain another compatibility path. Reuse must not equate these routes or expose either to external contractors.

| Step | Actor and preconditions | Persisted behavior / failure paths |
|---|---|---|
| Ready queue | TO-owned TSApproved estimate; FCN/AS/TS records required | Approved estimate value derived from Abstract; Draft placeholder can be completed; ineligible create returns 400 |
| Create/edit | `tender.create/update`; draft edit owner check | TenderDraft, version metadata, snapshots on replacement; locked snapshot-published tender returns 400 |
| Publish | `tender.publish`; TenderDraft/ReadyForPublication; readiness, dates, incomplete required-document rows checked | Guarded transaction updates Published and inserts TenderVersion; missing readiness 422; racing publication 409; audit/notification/SLA follow commit |
| Submit for contractor | Staff TenderOfficer, `bid.submit`, open server window, existing ContractorID or staff-created contractor | One `(TenderID, ContractorID)` unique pair; generated submission reference; 201 or duplicate 409; submission is not currently one transaction with document/audit writes |
| Opening | `bid.open`; TO holds this grant, Director does not | Start/open/complete metadata and audit; completion requires at least one opened bid, **not every bid opened**; scheduled technical opening time is not independently checked in start handler |
| Technical | `tender.evaluate` and per-tender EvaluationAuthorityID; legacy NULL falls back to TO | Failed checklist criterion forces Disqualified; `Qualified`/legacy `Eligible` admitted financially; 403 wrong evaluator; 409 wrong stage |
| Financial | All technical decisions complete; assigned evaluator | Sort amount ascending, BidID ascending; assigns ordinal ranks; no qualified bids gives 400; actual tie handling exists technically but policy approval is absent |
| L1 | FinancialEvaluation and persisted ranks | TenderEvaluation stores ranking and SelectedBidID; L1 notification and award SLA; L1 is not automatic award |
| Award | Director and `tender.award`; persisted L1 | Marks qualified competitors awarded/rejected, changes Tender, creates/updates Agency; several writes are not one transaction |
| LOA | Director and `tender.workOrder`; WorkAwarded | Separate LetterOfAward, download/print UI; LOA does not advance Tender.Status |
| Agreement/order | Director and respective permissions | Both orders supported; agreement transaction reconciles estimate to AgencySelected and SiteEngineer; start-work separately requires complete agreement and order evidence |

Submission boundaries currently use `BidStartDate`/`BidEndDate` **DATE** columns interpreted by application time functions. The server rejects before start and at/after end. An official-style precise deadline timestamp or guaranteed India-day interpretation is **not established** for these old fields. Effective reads do not persist ordinary expiry; write paths can persist it. `getBidOpening` calls the expiry-capable loader even though it is a GET. These details need explicit compatibility tests before extraction into a shared service.

Published tender row snapshots exist, but there is no verified immutable document manifest. Document metadata is a client-supplied FilePath/checklist record, not a validated external upload system. Zero required checklist rows can satisfy the missing-document query. Five runtime probes in [GAP_ANALYSIS.md](GAP_ANALYSIS.md) show why the current staff API cannot simply become a public API.

Sources: `server/routes/tender.js:8`, `server/routes/bids.js:7`, `server/controllers/tenderController.js:82`, `:274`, `:340`, `:444`, `:481`; `server/controllers/bidController.js:107`, `:233`, `:299`, `:364`, `:423`, `:469`, `:511`, `:615`; `server/utils/tenderState.js:31`, `:123`, `:132`; migrations 035–043, 053–054.

## 4. Execution, measurement, bills and finance

```mermaid
flowchart TD
  A[AgencySelected / SiteEngineer] --> G{Agency, agreement, order, value and security evidence complete?}
  G -- no --> X[Reject / list missing prerequisites]
  G -- yes --> S[WorkStarted / Agency StartDate / execution SLA]
  S --> P[Progress: 0 / 25 / 50 / 75 / 100; photos; inspections]
  S --> M[Measurement: current and cumulative quantity]
  M --> MV[BillingOfficer verifies measurement]
  S --> C[SiteEngineer CompleteWork]
  C --> WC[WorkCompleted / BillingOfficer / completion stamps]
  WC --> B[RA or Final Draft bill; quantities and deductions]
  B --> BM[OTP submit to Manager]
  BM --> BD[OTP Manager check to DGM]
  BD --> BG[OTP DGM check to GM]
  BG --> BF[OTP GM check to FinanceClerk]
  BM -- return with remarks --> B
  BD -- return with remarks --> BM
  BG -- return with remarks --> BD
  BF --> F[Inward]
  F --> FV[FinanceClerk verification]
  FV --> FR[FinanceManager recommendation]
  FR --> FA[FinanceHead approval]
  FA --> FC[FinanceHead cheque issuance]
  FC --> PA[BillingPayments row / Billing Paid]
  WC -. separate legacy submit-bill .-> EB[EstimateHeader Billing / Administrator]
  EB --> EC[Archive / Completed]
```

Progress and measurements accept AgencySelected/WorkStarted/WorkCompleted with current-owner and permission guards. Progress is recorded in five percentage increments, not an approved weighted portfolio completion calculation. Measurement cumulative quantities cannot exceed the linked estimate detail; exact duplicate keys are replayed idempotently, subject to NULL-key caveats in PostgreSQL indexes.

Bills are created/prepared only for WorkCompleted, by BillingOfficer or SiteEngineer. The current bill ladder is Draft/ReturnedToBiller → SubmittedToManager → ManagerChecked → DGMChecked → SubmittedToFinance. Returns target the previous desk with remarks. Bill submission and desk checks require purpose-specific OTPs and conditional state updates. GM check sets approved amount and hands off to finance. No assumption is made that RA billing is allowed before work completion merely because that is common elsewhere.

Finance statuses are Inward → Verification → Recommended → Approved → ChequeIssued. Cheque issuance inserts a BillingPayments row and marks Billing Paid. This is the existing system's **payment recording semantics**, not evidence of bank clearance. It is not a verified bank integration. Archive is a separate estimate-side Billing → Completed route; it has no universal bank-reconciliation or zero-outstanding prerequisite. A new closure/payment policy would require approval.

Sources: `server/controllers/workflowController.js:1518`, `:1634`, `:1724`, `:1774`; `server/controllers/progressController.js:42`; `server/controllers/measurementController.js:43`, `:115`; `server/controllers/billingController.js:12`, `:383`, `:407`, `:540`, `:629`, `:694`; `server/controllers/financeController.js:170`, `:215`, `:252`, `:298`, `:334`.

## 5. Cross-cutting controls and retained functionality

Authentication is staff JWT and bcrypt login, with localStorage token storage in the current browser. Shared middleware verifies JWT without a separate contractor audience. Many legacy module controllers use designation checks, cached DB permissions or current owner rather than the newer entity-aware guard. Reports and PDF/Excel exports additionally reload the current active user/role grant and use authorized geographic scope. This is stronger than a universal claim about every route.

Keep all eight reports: Estimate Register, Pending, Approved, Tender, Agency, Work Progress, Billing and Estimate Movement. Preserve Analytics, authorized filters/drill-down/CSV and existing complete PDF/Excel generators. Preserve notification/audit/version records, role administration, assignment audit, delete/restore snapshots, SoR rate history, progress photos and all 16 role dashboards. The Figma helper and independent `e2e/` runner are existing developer tools, not runtime portal services.

SLA definitions, timer columns and escalation jobs exist for Estimate, Tender, Billing and Finance. Many transitions do not force-reset a prior non-null due time; historical episodes do not store historical target snapshots. Analytics explicitly reports coverage/unavailable values instead of inventing SLA history. No historical data repair is approved.

Unconfirmed policies: cancellation/corrigenda, no bids, equal offers, bidder appeals, revisions/withdrawals, multi-envelope opening controls, decryption quorum, financial disclosure authority, actual signing validity, RA eligibility during execution, payment settlement and automatic closure. Existing technical behavior is recorded above; departmental legitimacy remains a decision.
