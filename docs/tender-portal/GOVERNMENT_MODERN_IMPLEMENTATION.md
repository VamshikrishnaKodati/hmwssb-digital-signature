# WMS institutional interface and backend boundaries

Implemented 8 December 2026 following approval to combine the Telangana reference layout with the existing WMS interface. This records the changes in this increment; the earlier discovery report remains the historical baseline.

## Application presentation

The public procurement portal, contractor pages and staff sign-in now share the `WmsBrand` masthead. Existing staff workspaces use the same identity with a separate blue navigation bar. The additional staff shortcuts come directly from `getVisibleNavItems`; they introduce no role or permission grants. The drawer remains available for the complete navigation and administration links.

`client/src/styles/government-theme.css` defines the institutional colour, surface, border and radius tokens. Existing staff theme tokens bridge to this palette, retaining dark-mode support. Procurement, contract and reports styles consume the shared palette. This avoids a second UI framework or a replacement of existing page logic.

Public notices use compact rows with aligned references, status and IST deadlines. Contractor service links and participation guidance occupy a separate desktop column and stack below the main content on small screens. Registration, sign-in, submission, receipts and protected downloads retain their existing API behavior. A new participation guide explains the implemented journey and links to the official portal as an external service.

The staff shell carries through dashboards, estimates, approvals, tenders, agencies, progress, measurement books, billing, finance, reports and administration. Existing specialized estimate forms, document previews, print layouts and role dashboard components retain their content and behavior. This is shared application styling and a focused public portal redesign, not a rewrite of every page or backend module.

Controls retain visible labels and keyboard focus. Navigation and primary controls have at least 44px targets. Data tables retain their own horizontal scrolling rather than compressing text into single-character columns. Mobile navigation can scroll within its own bar without widening the page. No decorative charts, fabricated totals, political portraits, state branding copied from the reference, fake support links or signing/payment claims were added.

## Backend design implemented

The backend remains a modular Express application backed by PostgreSQL. Existing route/middleware/controller/service boundaries are retained. Public publication reads now live in `server/services/publicationRead.js`, separated from privileged tender workflow actions in `labTenderController.js`.

```mermaid
flowchart LR
  Public[Public pages] --> PublicRoutes[Public publication routes]
  Contractor[Contractor workspace] --> AccountGuard[Session, CSRF and ownership checks]
  Staff[Staff workspaces] --> StaffGuard[Authentication, current permissions and record scope]
  PublicRoutes --> ReadService[Publication read service]
  AccountGuard --> BidService[Account and bid controllers]
  StaffGuard --> Workflow[Tender and contract actions]
  ReadService --> DB[(PostgreSQL)]
  BidService --> Transaction[Locked transactions and database time]
  Workflow --> Transaction
  Transaction --> DB
  Transaction --> Evidence[Immutable receipts, documents and audit events]
```

| Boundary | Current implementation / invariant |
| --- | --- |
| Public projection | Explicit response allowlist; does not spread stored snapshots or staff/bid rows into public responses |
| Public pagination | Parameterized filters, 20-record pages, stable publication-time/ID ordering, safe integer offset validation |
| Count consistency | Count and page rows come from one SQL statement snapshot; one materialized database clock is used for window filtering and returned row time |
| Empty pages | Preserve the matching total even when a requested page is empty; no-match searches return zero with an empty list |
| Protected workflows | Existing permission, geography, ownership, stage and transaction checks remain authoritative |
| Confidential evidence | Existing authenticated/stage-aware downloads, sealed envelopes and disqualified financial bid restrictions retained |
| Historical records | No publication, document, receipt, workflow event, SLA history or legacy tender behavior rewritten |
| Environment boundary | Separate demonstration database and existing fail-closed channel guards retained; official integration disabled |

External contracts are unchanged: `GET /api/public/tenders` accepts `search`, `state` and `page`; it returns `items`, `page`, `pageSize` and `total`. Detail and document endpoints retain their existing paths and allowlisted fields. Excessive pagination offsets now return 400 instead of reaching the database as an unsafe offset. No schema migration or dependency was added for this increment.

For maintenance, keep public projection changes in the read service, permissions in existing middleware, contract stage validation in existing workflow utilities, and critical write checks inside the locked transaction. Add a test at the boundary being changed. Do not move all WMS controllers or split the application into independently deployed services merely for visual consistency.

## Engineering specification and source traceability

The specification's selected strategy is Option C: extend WMS, with official screens and named open-source projects used as references. The current implementation follows that boundary.

| Reference | Applied principle | Deliberate compatibility boundary |
| --- | --- | --- |
| [Telangana tender portal](https://tender.telangana.gov.in/login.html) | Institutional masthead, distinct service navigation, closing-date prominence and contractor access | WMS retains its own identity and non-binding disclosure; no official tender records or capabilities copied |
| [Telangana information portal](https://eprocurement.telangana.gov.in/) | Bordered service panels and clear separation of notices from guidance | Only implemented destinations and accurate guidance are offered |
| [OpenProcurement API](https://github.com/openprocurement/openprocurement.api) | Resource-oriented API boundaries and separation of public tender data from privileged operations | Existing React/Express/PostgreSQL stack retained; no Python/Pyramid/CouchDB runtime or source code imported |
| [OpenProcurement robot tests](https://github.com/openprocurement/robot_tests) | Actor-based lifecycle and negative authorization journeys | Scenarios expressed in existing Playwright and Node tests; no legacy Selenium/Robot runtime added |

References were rechecked on 8 December. Repository-specific license, compatibility and maintenance findings remain in [the reference assessment](TELANGANA_EPROCUREMENT_REFERENCE.md). Reference use does not establish exact backend equivalence or official procurement compliance.

Ponytail informed minimal dependencies and changes. UI UX Pro Max informed responsive controls, navigation and accessibility. Unslop by Damir Sokolovsky ([source](https://heydamir.design/unslop), CC BY 4.0) informed the visual audit and implementation. Playwright verified actual local pages and isolated workflow journeys.

## Verification

- Production build passed.
- Targeted run: 23 backend tests and six procurement browser journeys passed.
- Full isolated run: **502 backend tests passed, zero failed or skipped; eight procurement/UI browser tests passed**. The disposable database and temporary files were removed.
- New read tests cover explicit data projection, exact opening/closing boundaries, unsafe pagination, actual publication totals, filtered search, no-match searches and empty pages.
- New browser checks cover public pages at 1440/768/390px, keyboard skip navigation, guidance links, three staff roles, unauthorized shortcut absence, theme switching and mobile navigation.
- Complete estimate-to-bill journeys exercise real isolated APIs, registration correction/review, envelope sealing/opening, contract issuance, commencement, measured quantities and generated bill reconciliation.
- Additional isolated staff dashboard/report suite: **37 browser tests passed**. Together with the eight procurement/UI checks, the selected browser suites passed **45 tests**.
- Running local services return HTTP 200. Three published notices reconcile with three database publication records. The original WMS retains five estimates, three tenders and zero bills, with no practice publication schema. The only extra demonstration permission remains the previously approved `TenderOfficer:contractor.review`; no source grants are missing.

Evidence: [full regression result](../../artifacts/procurement-lab/full-regression-results.json), [targeted result](../../artifacts/procurement-lab/targeted-regression-results.json), [dashboard/report result](../../artifacts/reports-analytics/dashboard-regression-results.json), [live reconciliation and policy comparison](../../artifacts/government-modern/live-verification.json), [public desktop](../../artifacts/government-modern/public-desktop.png), [public mobile](../../artifacts/government-modern/public-mobile.png), [staff dashboard](../../artifacts/government-modern/staff-dashboard.png).

Local URLs: [public portal](http://localhost:5176/), [contractor sign-in](http://localhost:5176/procurement-lab/sign-in), [participation guide](http://localhost:5176/procurement-lab/guide), [staff sign-in](http://localhost:5176/login). Existing permissions determine which staff pages can be opened.

No deployment, push, official integration, new permission grant, business data migration or historical rewrite is included. A complete browser run of every legacy screen is not claimed by these selected browser suites.
