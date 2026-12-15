# Practice contract sequence implementation

The latest explicit user approval governs new practice tenders only:

```mermaid
flowchart LR
  A[L1 Identified] --> B[Award Approved]
  B --> C[LOA Issued]
  C --> D[Work Order Issued]
  D --> E[Agreement Executed]
  E --> F[Site Engineer Assignment]
  F --> G[Work Commencement]
```

Work-order issuance never commences work. The earlier agreement-first answer is superseded. Existing internal tenders retain their legacy ordering and optional-LOA behavior; no official integration or new contract permission is introduced.

## Implemented boundary and authorization

Practice APIs require `PROCUREMENT_LAB_ENABLED=true`, a separate database named `hmwssb_procurement_lab` (or the disposable test naming pattern), and the `PracticeEnvironment` synthetic-only marker. They fail closed on the existing WMS service. Only a new TS-approved draft without contract history can be published into the practice channel. Publication lookup requires `ProcurementChannel=PRACTICE`.

| Action | Existing permission | Additional checks |
|---|---|---|
| Award | `tender.award` | Director; persisted qualified L1/rank 1; financial opening; no previous event |
| LOA | `tender.workOrder` | Director; award recorded |
| Work order | `tender.workOrder` | Director; award and LOA recorded |
| Agreement | `tender.agreement` | Director; work order recorded |
| Assign engineer | `agency.select` | Director; agreement recorded; selected engineer active with existing `work.start` |
| Commence | `work.start` | Active assigned Site Engineer; all five preceding contract events; current estimate owner and AgencySelected state |
| Read contract timeline | `tender.view` | Current identity/grants and estimate geography, including existing creator-history/board-wide rules |
| Read own assignment | `work.start` | Assignment identity; same geographic rules |

There are no new contract permission grants. The separately approved registration permission definition is additive and unassigned by migration 055; existing WMS role grants remain unchanged.

Each action locks the tender/publication, then rereads the current active actor and grants. State updates, document reference, actor, database timestamp, evidence digest and audit insert commit together. Unique stage keys and ordered append-only evidence reject duplicate issuance. PostgreSQL sequence/state triggers prevent an in-flight legacy request from committing an out-of-sequence practice contract. Internal rows are exempt. Assigned-engineer commencement also checks the current estimate owner atomically.

Legacy tender, bid, LOA, estimate workflow and agency mutation paths reject practice records. Progress and measurement recording require practice commencement, including database checks. Existing internal conditions remain intact.

## API and UI

`GET /api/lab/tenders`, `GET /api/lab/tenders/:publicationId`, `GET /api/lab/assignments`, `GET /api/lab/assignments/:publicationId` provide authorized records. Timeline entries contain `key`, `label`, `state`, `available`, `prerequisite`, `reason` and recorded actor/time/reference. Read projections expose no competing financial envelope through contract records.

`POST /api/lab/tenders/:publicationId/actions/:action` accepts `reference` (required, trimmed, at most 200 characters); `assign-engineer` additionally requires `engineerId`. Action identifiers are `award`, `loa`, `work-order`, `agreement`, `assign-engineer`, `commence`. Success is returned only after commit. Invalid order/duplicates return 409, missing authority 403, invalid references/engineers 400.

`GET /api/lab/tenders/:publicationId/contracts/:stage/pdf` and the assigned-engineer equivalent return authenticated unofficial PDF records derived from immutable event evidence. Every document says unofficial, non-binding and synthetic. No DSC, encryption or legal-compliance claim is made.

Staff UI: `/procurement-lab/contracts` and `/procurement-lab/contracts/:publicationId`. Navigation appears only with `VITE_PROCUREMENT_LAB_ENABLED=true`. Stages show completed/current/pending/blocked text, disabled actions explain prerequisites, and only an authorized current action accepts input. Issuance refreshes from the server; there is no optimistic transition. Timestamps display Asia/Kolkata explicitly. Empty, loading and error states are explicit.

UI guidance: Ponytail for minimal existing-dependency changes; UI UX Pro Max for labelled controls, 44px targets, focus and responsive layout; Unslop by [Damir Sokolovsky](https://heydamir.design/unslop), CC BY 4.0, for quiet navy/teal chrome and a numbered evidence timeline. No decorative graphs, gradients or new dependencies.

## Verification and limits

Verified **8 December 2026**:

| Check | Result |
|---|---|
| Full isolated backend suite, including internal workflows and practice guards | **491 passed, 0 failed, 0 skipped** |
| Real-API Playwright contract journeys | **4 passed** |
| Frontend production build | Passed |
| Existing WMS role grants | Unchanged; asserted in practice tests |
| Temporary verification databases and files | Removed by runner |

The full run initially exposed hard-coded account IDs in two legacy permission fixtures and an unrelated read permission imposed on the create route. Fixtures now resolve actual active accounts; create checks its own existing permission, and reads retain `tender.view`. A new negative test rejects a Billing Officer token claiming to be Tender Officer. The final complete rerun passed all 491 tests. Browser testing also corrected the engineer selector's accessible label before all four journeys passed.

Reproducible commands (repository root):

```powershell
node server/tests/run-isolated-regression.cjs --procurement-lab --test-file=practice-contract.test.js --test-file=tenderpipeline.test.js --test-file=agreement-reconcile.test.js
node server/tests/run-isolated-regression.cjs --procurement-lab --browser-practice
node server/tests/run-isolated-regression.cjs --procurement-lab --backend-only
npm.cmd --prefix client run build
```

The runner creates a disposable database, applies 055 there, inserts explicitly synthetic test fixtures, intercepts external email and removes the database/temp files afterwards. Existing copied internal records are not reclassified or exposed as practice records. Test fixture historical states are test setup only, never production backfill. Browser tests use real APIs, not response mocks.

Evidence lives in `artifacts/procurement-lab`: targeted/full JSON summaries and redacted logs. Acceptance covers positive sequence, every other existing role at award, skipped stages, duplicate/concurrent issuance and commencement, revocation while waiting for a lock, wrong/inactive engineer, legacy bypass, SQL constraints, immutable evidence, downloadable PDFs, unchanged grants, internal tender/agreement regressions and real-API browser journeys with mobile/keyboard checks.

The desktop and mobile screenshots are `practice-contract-desktop.png` and `practice-contract-mobile.png`. Full backend evidence is `full-regression-results.json` and `backend-full.log`; browser evidence is `browser-full.log`. The earlier discovery-wide browser baseline is documented separately in WORKFLOW_VERIFICATION; the four passing checks here do not claim that all historical browser failures were repaired.

The existing WMS database has not been migrated or reseeded and remains lab-disabled. No deployment/push occurred. The later [public/contractor portal increment](PRACTICE_PORTAL_GUIDE.md) completes the practice browsing, bidding and staff operations pages; it does not settle expanded policy D03/D04/D06/D08-D13 or authorize official procurement.

## Local practice URL and restart

On **8 December 2026**, a separate `hmwssb_procurement_lab` database was created from repository migrations and seed constants, with fictional staff contacts and geographic names. No existing WMS business records were copied. Only the explicitly approved Tender Officer registration-review grant was added in this practice database. SMTP is disabled; practice email stays in a local test mailbox. The server binds to loopback and uses a separate per-run staff session signing key.

- Contracts: http://localhost:5176/procurement-lab/contracts
- Sign in: http://localhost:5176/login
- API health: http://127.0.0.1:5003/api/health
- After staff sign-in, use **Open Procurement Lab** on the dashboard, or **☰ → Workspace → Procurement Lab**. Both open the existing contract workspace without granting additional permissions.
- Local training accounts: `director_admin`, `tender_officer`, `site_engineer`; fixture password `password123`. These are practice-only accounts.

```powershell
npm.cmd run setup:lab
npm.cmd run demo:lab
npm.cmd run dev:lab
```

Setup is repeatable and never reseeds populated practice data. The seed's destructive operation is restricted to a verified empty practice database (including the single Director bootstrap account inserted by migration). Existing unmarked databases are refused. The demo command skips creation if a practice publication already exists.

The walkthrough uses real estimate approval/OTP, FCN, administrative/technical sanction, tender creation/publication, contractor registration/review, sealed submission, scheduled opening, technical/financial evaluation and L1 APIs. All actor/time/audit records reflect those actual local actions. It leaves award and later contract actions pending for review; it does not insert fictional historical transitions directly. Verification is recorded in `artifacts/procurement-lab/local-start-verification.json`.

## Local retest — 8 December 2026

- **15 running-app checks passed:** health, four staff sign-ins, exact stage sequence, anonymous/unauthorized/out-of-order/legacy API denial, normal browser login and action controls, mobile overflow, and unchanged walkthrough tender/estimate/event records. Evidence: `artifacts/procurement-lab/local-smoke-results.json`.
- **33 isolated backend checks passed:** practice contract security/concurrency, existing tender pipeline, agreement reconciliation and measurement workflows.
- **4 real-API Playwright journeys passed:** Tender Officer restrictions, Director issuance, assigned engineer commencement, mobile/keyboard access. The disposable database and temporary files were removed.
- Duplicate launch exposed misleading startup output when the API port was already occupied. The launcher now waits for successful API binding before starting Vite or announcing URLs. A separate assertion check confirmed exit code 1 on a duplicate launch, no success announcement, and the existing app still healthy. Existing running services were retained.

This retest is scoped to the practice increment; the earlier **491-test full backend pass** above remains the separate full-suite result. The existing production/WMS database was not used for test mutations.

Navigation review also found that client-side list-to-contract navigation reused the list payload while rendering a detail page. The route now remounts the workspace when the publication ID changes. The browser regression includes dashboard shortcut → list → contract navigation; live review also checked the return-to-list path. The original menu label, "Practice contracts", is now "Procurement Lab" so staff can locate it. Public/contractor pages were added in the later increment linked above.
