# Practice procurement portal and estimate-to-bill verification

Implemented on 8 December 2026, in the separate fictional practice environment. No official procurement API, real identity checks, money movement or legally valid DSC is claimed.

## Open the pages

| Page | URL |
|---|---|
| Public tender browsing | http://localhost:5176/procurement-lab |
| Contractor registration | http://localhost:5176/procurement-lab/register |
| Contractor sign-in | http://localhost:5176/procurement-lab/sign-in |
| Contractor registration, documents and own receipts | http://localhost:5176/procurement-lab/contractor |
| Staff sign-in | http://localhost:5176/login |
| Tender Officer publication, review and evaluation | http://localhost:5176/procurement-lab/operations |
| Director/assigned engineer contract sequence | http://localhost:5176/procurement-lab/contracts |
| Generated local practice bill | http://localhost:5176/billing/1 |

The practice root URL opens public notices. Staff dashboards and the contract workspace link to public tenders and contractor pages. The original WMS root behavior is unchanged when the lab flag is absent.

Local fictional staff accounts use the existing fixture password `password123`: `manager`, `dgm`, `gm`, `cgm`, `dop`, `ed`, `md`, `tender_officer`, `director_admin`, `site_engineer`, `billing_officer`. Contractor credentials are entered by the person creating the fictional account; staff credentials do not log into contractor accounts.

## Contractor workflow

1. Browse published notices, search/filter by submission window, open the scope/eligibility/schedule and download the immutable unofficial NIT and BOQ. Draft/internal records are absent from public DTOs.
2. Register a fictional company with a `.test` or `.example` address and configured organization. Use synthetic PDF, PNG or JPEG evidence only, up to 5 MB per document.
3. An operator retrieves the verification link locally; no external email is sent:

   ```powershell
   npm.cmd run mailbox:lab -- fictional-address@practice.test
   ```

4. Open that one-use link and choose **Verify test email**. Sign in as contractor, upload registration evidence and submit the registration for review.
5. The existing Tender Officer reviews the submitted profile version in **Registration reviews**. Decisions require remarks and organization scope. Corrections appear in the contractor's own review history; the contractor can update the company/evidence and resubmit a requested correction. Approval is separate from tender qualification. Rejected-registration appeals/resubmission policy has not been invented.
6. On an open notice, upload/select owned technical and financial evidence, enter the INR offer, review the publication version and acknowledge simulated EMD. Submit the sealed bid.
7. A committed receipt appears only after the transaction succeeds. It contains the submission ID, publication version, database acceptance time and attachment digests. Refresh/retry retrieves the same owned receipt. Different content cannot reuse an idempotency key. The workspace lists only the contractor's own accepted bids.

Mutations require the contractor's HttpOnly session cookie and matching CSRF value. A new tab without its request token asks for sign-in again. Session data is separate from staff JWTs. Download endpoints recheck ownership/authorization and do not expose original filenames or private paths.

## Staff and execution workflow

1. Use existing WMS estimate preparation and Manager → DGM → GM → CGM → DOP → ED → MD approvals. Generate FCN and administrative sanction, assign the existing TS authority and obtain TS approval. No upstream transition or role grant is bypassed.
2. The assigned Tender Officer completes a tender draft through the existing tender preparation page, then publishes it in **Publish practice tender**. Schedule inputs are IST; storage is TIMESTAMPTZ. Publication validates persisted FCN/administrative/technical sanctions and freezes the notice/documents/version.
3. Before technical opening, staff see submission metadata only. Close after the deadline, open at the scheduled technical stage, read technical evidence and record qualification/remarks. Finalize all technical decisions before financial opening. During technical evaluation all financial values/rates/documents/rankings stay sealed.
4. Authorized financial opening releases only technically qualified offers to existing authorized readers. Disqualified financial envelopes remain sealed. Rank qualified offers and persist L1. Ties/no bids/no qualified offers stop for unresolved policy; no arbitrary winner is selected.
5. Director: **Award → mandatory LOA → Work Order → Agreement → Site Engineer Assignment**. Only the assigned active Site Engineer can commence. Work-order issuance alone authorizes no physical work. Existing permissions and transactional sequence checks remain authoritative.
6. Record work progress and measurements through existing WMS APIs/pages. The Billing Officer verifies measured quantities; bills derive from those records and existing rate/calculation rules. Complete work before bill generation, as the current WMS requires.
7. Generate the bill, download its clearly unofficial PDF, and use existing bill submit/check OTP stages through Manager/DGM/GM. The verified walkthrough ends at **SubmittedToFinance**. Payment processing and existing finance behavior are preserved; generated/checked does not mean paid.

The existing WMS database is unchanged. All new persistent walkthrough rows are fictional and created by actual API transitions at actual local times, without historical backfill. Earlier walkthrough records remain intact.

## Verification evidence

| Evidence | What it proves |
|---|---|
| `artifacts/procurement-lab/local-estimate-to-bill.json` | Actual local estimate 2 → practice publication → bill 1; three measured items; INR 30,516 reconciled to persisted bill-item amounts; PDF generated; SubmittedToFinance |
| `artifacts/procurement-lab/browser-estimate-to-bill.json` | Real browser registration/corrections, tender review/submission, evaluation, contract sequence and bill page/PDF, with actual approval/execution APIs |
| `artifacts/procurement-lab/practice-browser-results.json` | Six Playwright journeys, no response mocks |
| `artifacts/procurement-lab/full-regression-results.json` | Latest full isolated backend result |
| `artifacts/procurement-lab/targeted-regression-results.json` | Targeted full workflow/security/reconciliation checks |

The API workflow test checks all existing roles before opening, disqualified financial downloads after opening, cross-contractor documents/receipts, CSRF, duplicate/concurrent submission, strict deadline rejection after lock wait, immutable evidence, current grants, upstream sanctions, exact contract ordering, measured quantities and independent bill-item reconciliation. Report aggregate fixtures now use their own transactional organization so another valid bill cannot contaminate their expected fixture totals. Metric implementations were not changed to hide valid practice records.

Final results: **499 backend tests passed / 0 failed / 0 skipped**, **6 Playwright journeys passed**, and the production build passed. The final browser journeys also download technical evidence after technical opening and qualified financial evidence after authorized financial opening. Additional targeted checks reject oversized uploads with 413 and mismatched file bytes with 400, without persisting evidence. The original WMS still has 5 estimates, 3 tenders and 0 bills, with no practice migration applied.

The practice/source permission comparison found three DGM estimate keys absent from the older practice seed defaults. Setup now mirrors existing WMS staff grants and role-active flags, then adds only the approved Tender Officer review key. No original WMS policy is changed and unknown roles/permissions are not guessed. The expected policy difference is exactly `TenderOfficer:contractor.review`.

The browser workflow prepares/approves the estimate through real APIs, drives registration, corrections, bidding, evaluation and contracts in the browser, then executes existing measurement/bill APIs and checks the bill page/download in the browser. It does not claim every legacy estimate/finance UI screen was newly tested. The older discovery-wide browser baseline is documented separately.

## Restart and repeat

```powershell
npm.cmd run setup:lab
npm.cmd run open-tender:lab
npm.cmd run dev:lab
```

To create a new fictional, fully checked estimate-to-bill walkthrough when one does not already exist:

```powershell
npm.cmd run verify:lab-workflow
```

The scripts guard the exact separate practice database and synthetic marker, preserve existing populated records and disable external SMTP. Migration 056 makes practice evidence append-only and publication content immutable; it does not rewrite prior records or SLA timestamps. No new dependencies or additional role grants were introduced beyond the previously approved practice-only `contractor.review` grant to Tender Officer.
