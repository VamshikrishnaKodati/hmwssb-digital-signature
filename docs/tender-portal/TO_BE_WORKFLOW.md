# TO-BE Procurement Lab workflows

**Proposed design for approval. Nothing in this file describes a shipped contractor portal.** Existing staff functionality and permissions remain the compatibility baseline. The intended product is an independent WMS Procurement Lab using synthetic training data in a separate environment and database.

## 1. Channel boundary

```mermaid
flowchart LR
  W[Existing internal WMS lifecycle] --> P[Approved tender package]
  P --> G{Explicit channel and environment gate}
  G --> I[INTERNAL legacy workflow retained]
  G --> L[PRACTICE / isolated Procurement Lab]
  L --> V[Published allowlisted version and document manifest]
  V --> B[Synthetic contractor participation]
  B --> E[Existing authorized evaluation / Director award]
  E --> X[Isolated execution / billing / finance]
  G -. disabled .-> O[OFFICIAL integration]
  O -. authorized documentation and agreement required .-> T[Official platform performs its supported operations]
  T -. verified result / explicit reconciliation review .-> R[Authorized downstream WMS handoff]
```

No existing internal estimate/tender is automatically labelled PRACTICE or copied into a publicly reachable lab. The production WMS database is not the lab seed source. The discovery test harness's disposable local copies are verification infrastructure, not the proposed public lab dataset. Official API operations remain undefined and disabled. A manual official reference/evidence handoff is also subject to approval and does not make a WMS record officially published.

## 2. Registration

```mermaid
flowchart TD
  A[Fictional email and account registration] --> B[Test mailbox verification]
  B --> C[Fictional company profile / synthetic documents]
  C --> D[Submit registration version]
  D --> E[Authorized reviewer; assignment decision required]
  E --> F[Approved]
  E --> G[Rejected with reason]
  E --> H[Changes requested with reason]
  H --> C
  F --> I[Eligible to attempt tender-specific qualification]
```

Verification proves access to a test mailbox, not contractor eligibility. Registration approval does not qualify the contractor for every tender. Staff must receive an explicitly approved review permission before this path can be enabled; neither Administrator nor TenderOfficer is selected automatically. No real PAN, banking information or identity certificate is collected. Field requirements and synthetic eligibility evidence require decision D02.

Account activation, email verification and registration review are separate data. Approval/rejection/rework events are append-only review history tied to a submitted profile version. Rejected profiles do not gain a resubmission/appeal entitlement unless policy explicitly permits it; the only defined correction route here is Changes requested. Account disabling immediately blocks submission and new sessions. Ownership derives from authenticated account, never a payload ContractorID.

## 3. Public discovery and participation

```mermaid
flowchart TD
  H[Training notice / home / help] --> S[Search published practice tenders]
  S --> T[Notice, deadlines, approved public NIT / BOQ]
  T --> U[Contractor session and registration approval]
  U --> D[Own draft: technical files / financial offer / simulated EMD]
  D --> V[Validate current publication version and owned documents]
  V --> R[Review complete bid / acknowledge publication]
  R --> C{Atomic server admission gate}
  C -- reject --> E[Specific error; no accepted receipt or partial bid]
  C -- accept --> I[One bid / immutable receipt / audit / notification intent]
  I --> O[Own bids and own receipt]
  C -- same idempotency key and content --> I
```

Visitor responses contain no staff identities, internal estimate IDs/details, private storage paths, bidder identities or confidential bids. Only explicitly published PRACTICE versions and separately approved results are public. Saved tenders and contractor notifications are private account features. Drafts, obsolete/unapproved documents and internal report/export APIs are never used as public substitutes.

The recommended admission predicate, pending deadline policy approval, is: environment PRACTICE; tender channel PRACTICE; publication active and version acknowledged; account active and email verified; registration Approved; all attachment IDs owned/valid; amount a finite positive decimal within approved limits; no prior accepted contractor/tender bid; authoritative database time within the approved window. No qualification is inferred from registration alone.

Within one database transaction, lock the tender/publication and relevant eligibility records, check the time **after waiting for locks**, insert bid, attach immutable document references, create receipt, audit and notification intent. A unique constraint enforces one contractor/tender submission. Identical retries return the original receipt; different content with the same key returns conflict. A failure rolls back every accepted-submission effect. The exact admission/commit-time rule is decision D07, not a settled legal deadline policy.

Submitted bids are frozen. No revision, withdrawal, cancellation, corrigendum activation or re-tender action is available until its policy is approved. Public corrigenda/result pages may present only explicitly authorized published records; they must not infer such events from mutable tender fields.

## 4. Opening, evaluation and award

```mermaid
flowchart TD
  A[Practice deadline passed and submissions closed] --> B[TO opening at authorized time under existing permission]
  B --> C[Technical content released only to authorized evaluator]
  C --> D[Complete checklist / qualify or disqualify with reasons]
  D --> E{Qualified offers exist?}
  E -- no --> R[Hold / no-qualified-bid decision required]
  E -- yes --> F[Authorized financial opening / explicit disclosure policy]
  F --> G[Rank qualified offers]
  G --> H{Tie or unsupported methodology?}
  H -- yes --> Q[Hold / policy decision required]
  H -- no --> I[Persist L1 and reasoning]
  I --> J[Director decides award using persisted L1]
  J --> K[Mandatory LOA issued]
  K --> L[Work order issued - no authority to commence]
  L --> M[Agreement executed]
  M --> N[Authorized Site Engineer assigned]
  N --> P[Assigned Site Engineer commences work]
```

Do not grant `bid.financial.view` globally to make a screen work. Approval must define who sees financial values/documents, at which phase, and whether identity/EMD are sealed before opening. Apply that decision consistently to lists, opening responses, technical results, receipts, documents, exports, logs and browser payloads. This corrects a demonstrated data path gap; UI hiding alone is insufficient.

The current internal WMS UI sequence is award → optional LOA → work order → agreement; API also supports agreement → work order. Preserve both historical internal paths. The user has explicitly approved the practice-only diagram above, with mandatory LOA and work order before agreement. It is not an official procurement policy claim. L1 ties and no-bid/no-qualified-bid exceptions remain subject to D04; do not resolve them by arbitrary ordering.

## 5. Downstream WMS and exceptions

After the complete contract chain, retain SiteEngineer ownership and work-start validation, progress increments, photos, measurement limits, work completion, RA/final bill preparation, Manager/DGM/GM OTP checking, finance stages and existing payment-record semantics. The lab labels every award, signature, EMD and payment as simulated. It does not claim legally valid DSC or bank settlement.

Existing revert, ATR, version, sanctions, delete/restore, historic creator access and DOP scope remain. The new channel does not add permission inheritance or change estimate thresholds. A future official result can be mapped to downstream Agency/contract records only after reference validation and review, with original evidence retained and no overwrite of practice results.

## 6. UX design proposal

Use the existing navy, muted teal and white-surface vocabulary, semantic states, readable forms and locally scrolling tables. External pages are visibly named **WMS Procurement Lab** and persistently display: “Unofficial training portal — not a government procurement service”. Do not reproduce the official crest, officeholder photographs, government endorsements, counts or live notices.

Public navigation: tenders, published corrigenda/results when supported, help, registration and login. Contractor navigation: profile/review, saved tenders, own draft/submitted bids, receipts and notifications. Reviewer workspace shows submitted version, synthetic evidence, decision and mandatory reason. Separate technical and financial steps; show server-confirmed deadline with timezone and publication version, not a countdown as the authority. Preserve entered draft data on validation/network errors, but never show an accepted receipt until server commit.

Acceptance: keyboard navigation and visible focus, programmatic labels, error summary with field links, 44px interactive targets, contrast checks, responsive 375/768/1440px layouts, no page overflow, text equivalents for visual status, and clear empty/unavailable/error states. Existing WMS redesign is not in scope. Unslop craft review is selective: restrained chrome and task-specific copy rather than decorative charts. Unslop attribution: Damir Sokolovsky (@heydamir), CC BY 4.0.
