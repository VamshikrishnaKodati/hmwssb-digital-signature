# WMS estimate-to-cheque acceptance and user guide

Report date: 8 December 2026 | Time zone: Asia/Kolkata (IST).

This report covers local demonstration records and the current implemented WMS workflow. No official procurement or bank transaction was performed. Source WMS business records and uncommitted work were preserved.

Audience: workflow owners, approving authorities, engineering, finance, administrators, QA and support.


# 1. Result and acceptance boundary

The tested Manager-origin estimate completed approvals, FCN/administrative/technical sanction, two-envelope procurement, the mandatory contract sequence, measured execution, bill preparation and engineering checking, then finance inward, verification, recommendation, approval and recorded cheque issuance.

| Evidence | Observed result |
| --- | --- |
| Backend journey | Estimate 4956 / EST/2026-27/001/14212 / bill 96 / finance 42 |
| Reconciled amount | INR 30,516.00; 3 measured bill items; one payment row |
| Final application statuses | Finance ChequeIssued; Billing Paid |
| Browser journey | Independent estimate 5099, bill 107; finance actions performed through real pages |
| Verification | Full isolated suite: 509 backend tests passed, zero failed or skipped; 9 browser tests passed. Final targeted finance/security retest: 8 passed, zero failed or skipped. Production build passed. |
| Original WMS preservation | Original WMS: 5 estimates, 3 tenders, 0 bills; demonstration schema on source: false. Disposable test databases removed. |

ChequeIssued and Billing Paid are application records. They do not prove that a physical cheque was dispatched, a bank accepted instructions, funds were debited, or a contractor encashed a cheque. All references in the executed journey are non-payable demonstration references.


# 2. Workflow map and sequencing

Normal Manager-origin approval route: Manager → DGM → GM → CGM → DOP → ED → MD. The next authority resolver routes strictly above an eligible author/current owner; an estimate authored by a higher authority can therefore skip that author’s own desk. No amount threshold was invented.

After final estimate approval: Director FCN/AS → independent assigned TS authority → Tender Officer draft/publication → contractor registration and sealed bid → technical opening/evaluation/finalization → qualified financial opening/evaluation → L1.

Mandatory new demonstration contract sequence: L1 Identified → Award Approved → LOA Issued → Work Order Issued → Agreement Executed → Site Engineer Assignment → Work Commencement. Existing internal tenders and historical sequences remain unchanged.

Execution/payment route: measured work → Billing Officer verification/preparation/submission → Manager → DGM → GM → Finance Clerk inward/verification → Finance Manager recommendation → Finance Head approval/cheque recording.


# 3. Step-by-step operating procedure


## 01. Prepare estimate

Responsible desk: Manager. Dashboard > Prepare Estimate. Select the authorized ward, work category and SoR items; enter dimensions, quantities, GST, additional items and LS provisions. Save and review the server-calculated abstract.

Expected result / handoff: Draft; creator retains access.


## 02. Submit estimate

Responsible desk: Manager. Review the saved version. Request the submission OTP and enter the actual code delivered for that account. A reverted estimate also requires a saved ATR.

Expected result / handoff: Submitted; route to the next eligible authority above the author.


## 03. Verify estimate

Responsible desk: DGM. Open My Queue, inspect dimensions/rates/attachments and authorized location. Approve with the DGM OTP, or return with specific remarks.

Expected result / handoff: DGM_Approved; GM desk.


## 04. Sign and recommend

Responsible desk: GM. Review the current estimate and abstract. Use the GM signature/OTP action; ensure the correct record is being recommended.

Expected result / handoff: GM_Recommended; CGM desk.


## 05. Submit onward

Responsible desk: CGM. Review the organizational proposal and current version; use the CGM OTP action.

Expected result / handoff: CGM_Submitted; DOP desk.


## 06. Approve at DOP

Responsible desk: DOP. Review the proposal using existing board-wide access. Use the DOP approval OTP.

Expected result / handoff: DOP_Approved; ED desk.


## 07. Approve at ED

Responsible desk: ED. Review the proposal and record the ED approval using its OTP action.

Expected result / handoff: ED_Approved; MD desk.


## 08. Give final approval

Responsible desk: MD. Review and execute MD final approval with OTP. The resulting tender placeholder is not a published or tender-ready package.

Expected result / handoff: FinalApproved; Director sanction work follows.


## 09. Generate FCN and administrative sanction

Responsible desk: Director of Administration. Generate and inspect the linked FCN and AS, recording sanction references. Do not substitute a tender placeholder for these records.

Expected result / handoff: FCNGenerated, then AdminSanctionGenerated.


## 10. Assign and approve technical sanction

Responsible desk: Director + assigned TS authority. Director selects a different authorized technical-sanction user. That assigned authority reviews and approves TS, or returns with remarks.

Expected result / handoff: TSPending, then TSApproved.


## 11. Prepare tender

Responsible desk: Tender Officer. Open the eligible TS-approved work. Complete type, category, reference, scope and eligibility; inspect the NIT/BOQ package.

Expected result / handoff: TenderDraft, with persisted FCN/AS/TS prerequisites.


## 12. Publish in the demonstration channel

Responsible desk: Tender Officer. Set explicit IST submission/opening dates and publish the current version. Inspect the public snapshot and downloadable documents.

Expected result / handoff: Published; public allowlisted notice available.


## 13. Complete registration review

Responsible desk: Contractor + Tender Officer. Contractor registers, verifies its test email, uploads evidence and submits. Officer reviews within configured organization scope; approval, rejection or corrections require remarks.

Expected result / handoff: Approved registration; tender qualification remains separate.


## 14. Submit sealed bid

Responsible desk: Contractor. Read notice/version, upload technical and financial documents separately, select the documents and enter the offer. Confirm and submit before closing; retain the committed receipt.

Expected result / handoff: One accepted submission and immutable receipt; ownership enforced.


## 15. Open and evaluate technical bids

Responsible desk: Tender Officer / assigned evaluator. After the deadline and authorized technical-opening time, close/open the tender and record a decision with remarks for each technical submission.

Expected result / handoff: Technical evaluation finalized; financial contents remain sealed.


## 16. Open financial bids and identify L1

Responsible desk: Authorized evaluator. At the authorized stage/time, open only technically qualified bids, evaluate the permitted financial offers and persist L1.

Expected result / handoff: L1Identified; disqualified financial bids remain sealed.


## 17. Approve award and issue LOA

Responsible desk: Director of Administration. Review the identified L1 and use existing award authority; issue the LOA with a document reference.

Expected result / handoff: Award Approved, then LOA Issued.


## 18. Issue work order

Responsible desk: Director of Administration. Issue only after award and LOA. Download and inspect the non-binding work-order record.

Expected result / handoff: Work Order Issued; this alone does not authorize commencement.


## 19. Execute agreement and assign engineer

Responsible desk: Director of Administration. Execute the agreement after work order, then assign the authorized Site Engineer and record the assignment reference.

Expected result / handoff: Agreement Executed, then Site Engineer Assignment.


## 20. Commence and record execution

Responsible desk: Assigned Site Engineer. Commence only after all preceding stages. Record progress and actual measured quantities against estimate items.

Expected result / handoff: Commencement recorded; progress and measurement records available.


## 21. Verify measurements and complete work

Responsible desk: Billing Officer + Site Engineer. Billing Officer verifies the engineer measurements. Site Engineer records completion when supported by progress and measured execution.

Expected result / handoff: Verified measurement evidence; completed work available for billing.


## 22. Prepare and submit bill

Responsible desk: Billing Officer. Prepare the appropriate RA/final bill from verified quantities. Review items, deductions/GST/net values and PDF. Submit with bill-submission OTP.

Expected result / handoff: Bill enters Manager checking desk.


## 23. Check and forward bill

Responsible desk: Manager > DGM > GM. Each desk inspects the bill and supporting measurements and uses the checking OTP, or returns it with reasons. GM forwards the checked bill to finance.

Expected result / handoff: SubmittedToFinance / With Finance.


## 24. Record inward

Responsible desk: Finance Clerk. Finance > Awaiting Inward > select bill > Record Inward. Check the read-only bill amount and enter the inward number and remarks.

Expected result / handoff: Finance Inward; one inward record per bill through the API.


## 25. Verify finance

Responsible desk: Finance Clerk. Filter Inward, inspect the checked bill/record and use Verify. Do not independently change the payable amount in the inward form.

Expected result / handoff: Finance Verification (displayed as Verified).


## 26. Recommend

Responsible desk: Finance Manager. Inspect the verified record and use Recommend. Confirm it is sent to the Finance Head desk.

Expected result / handoff: Finance Recommended.


## 27. Approve finance

Responsible desk: Finance Head. Review the recommended record and approve only after verification and recommendation.

Expected result / handoff: Finance Approved; cheque action becomes available.


## 28. Record cheque issuance

Responsible desk: Finance Head. Review the selected bill. Enter cheque reference, calendar date and remarks, then Issue Cheque. Refresh and confirm the recorded reference.

Expected result / handoff: Finance ChequeIssued; one payment row; Billing Paid in application.


# 4. Responsibilities and limits of every role

Responsibilities describe existing implemented roles and guards, not new permission grants. A role name alone is insufficient: active account, existing permission, current owner/assigned authority, record scope and workflow prerequisites also apply. No individual’s password, OTP or session token is included.


## Manager — Estimate author and first bill checker

Actions: Create/edit within authorized geography; reconcile the saved abstract; submit with OTP; respond to returns with ATR; check the resulting bill with OTP.

Handoff: DGM for a normal Manager-origin estimate and bill.

Limits / checks: Do not approve your own submission or issue sanctions, awards or cheques.


## DGM — Divisional estimate verifier and bill checker

Actions: Review the current queue and location; verify with OTP; return with actionable remarks; check bills; act as TS authority only when explicitly assigned.

Handoff: GM.

Limits / checks: DGM-origin estimates start above DGM; do not invent amount thresholds.


## GM — Estimate signatory/recommender and final engineering bill checker

Actions: Sign/recommend with OTP; approve technical sanction only when assigned; check the bill with OTP and forward it to finance.

Handoff: CGM for estimate approvals; Finance Clerk after bill checking.

Limits / checks: Bill forwarding is not payment approval.


## CGM — Organizational approval desk

Actions: Review the saved estimate version and authorized organizational proposal; submit onward with OTP or use permitted return paths.

Handoff: DOP.

Limits / checks: Maintain existing geographic access and creator historical access.


## DOP — Board-level proposal review

Actions: Review using deliberate existing board-wide estimate visibility; approve with OTP or return using permitted workflow actions.

Handoff: ED.

Limits / checks: Do not narrow DOP access or assume circle-only scope.


## ED — Executive approval desk

Actions: Review the current estimate and record ED approval with OTP; document reasons for any permitted return.

Handoff: MD.

Limits / checks: An executive approval is not tender publication or payment authorization.


## MD — Final estimate approval

Actions: Review and provide final approval with OTP. Verify downstream handoff; a generated tender placeholder still needs sanctions and a complete package.

Handoff: Director of Administration / sanction processing.

Limits / checks: Do not treat Draft tender creation as a published tender.


## Director of Administration — Sanctions, contract award and assignment

Actions: Generate FCN/AS, assign a different TS authority, review L1, approve award and issue LOA > work order > agreement > engineer assignment. Inspect document references and audit history.

Handoff: Tender Officer after TS; assigned Site Engineer after contract prerequisites.

Limits / checks: No premature financial opening or permission override; work order alone does not authorize commencement.


## Tender Officer — Tender publication, authorized evaluation and registration review

Actions: Prepare and publish current tender versions; configure schedules; review demonstration registrations with mandatory remarks in authorized scope; perform permitted opening/evaluation/L1 steps.

Handoff: Director for award; contractor for registration corrections.

Limits / checks: Registration approval is not technical qualification. Do not open disqualified financial bids or grant yourself award powers.


## Site Engineer — Assigned physical execution and measurements

Actions: Confirm assignment and prerequisite contract stages; record commencement, progress, measurements and completion. Keep evidence attributable to the actual work.

Handoff: Billing Officer for independent measurement verification and bill preparation.

Limits / checks: Do not commence on a work order alone or verify your own measurements as Billing Officer.


## Billing Officer — Measurement verifier and bill preparer

Actions: Verify quantities, prepare the RA/final bill from persisted items, inspect amounts/PDF and submit with OTP. Track returns and resubmit only after correction.

Handoff: Manager > DGM > GM checking chain.

Limits / checks: Do not bypass engineering checking, alter payment records or issue cheques.


## Finance Clerk — Finance receipt and verification

Actions: Use Awaiting Inward, reconcile the source bill amount, record inward and verify. Inspect the bill identity before acting; avoid parallel duplicate submissions.

Handoff: Finance Manager.

Limits / checks: Cannot recommend, approve or issue a cheque. Current stage logic gives verification to Clerk.


## Finance Manager — Financial recommendation

Actions: Review verified finance records and recommend the correct bill to the active Finance Head. Resolve documentary queries through approved departmental procedures.

Handoff: Finance Head.

Limits / checks: A finance.verify grant exists but the current stage rule blocks Manager verification; this policy conflict is open and was not silently enabled.


## Finance Head — Finance approval and cheque recording

Actions: Review the recommendation, approve, record cheque reference/date, then confirm the single payment and final finance/bill statuses.

Handoff: Recorded ChequeIssued / Billing Paid.

Limits / checks: The application record is not bank dispatch, clearing or encashment evidence; do not claim real payment from this test.


## Administrator — Identity and authorized organization administration

Actions: Maintain active user records, existing assignments and contact details; use permitted audit/reports; ensure role changes follow approval.

Handoff: Correctly assigned active workflow desks.

Limits / checks: Administration does not grant finance approval, tender evaluation or sealed-bid access.


## SoR Admin — Master data and permission governance

Actions: Maintain permitted SoR items/rates and approved role settings; use authorized reports and check change history. Confirm prospective rate changes do not rewrite historical estimate versions.

Handoff: Estimate authors and approved administrators.

Limits / checks: Do not assume system administration grants business approval or financial powers.


## Contractor — Own registration and tender participation

Actions: Register using demonstration details, verify email, submit evidence, address review remarks, read published tenders, submit separate envelopes and retain own receipts.

Handoff: Tender Officer registration review / tender-specific evaluation.

Limits / checks: No competing bids, self-approval, official submissions, real payments, bid revision or withdrawal in this channel.


## Public visitor — Read published notices

Actions: Browse/search the published notice, schedule and public documents; follow the participation guide before registering.

Handoff: Contractor registration or authorized staff sign-in.

Limits / checks: No staff records, unpublished data, competing submissions or financial envelopes.


# 5. Executed tests and reconciliation

The backend acceptance uses actual APIs for creation and every business transition. The browser acceptance independently creates the upstream estimate/procurement/bill through actual isolated APIs, then performs inward, verification, recommendation, approval and cheque issuance through the three real finance role interfaces. Earlier procurement browser journeys also exercise registration corrections, envelope documents, opening/evaluation, contract stages and bill PDF download. This is hybrid API/browser coverage, not a claim that every upstream form was manually clicked in this run.

| Check | Observed result |
| --- | --- |
| concurrent inward | {"statuses": [201, 409], "records": 1} |
| concurrent cheque | {"statuses": [200, 409], "payments": 1} |
| payment failure rollback | {"httpStatus": 500, "financeStatus": "Approved"} |
| cheque validation | {"body": {"ChequeNumber": "   "}, "httpStatus": 400} |
| cheque validation | {"body": {"ChequeNumber": "LAB-INVALID-DATE", "ChequeDate": "2026-02-30"}, "httpStatus": 400} |
| current role perimeter | {"staffRoles": 16, "unauthenticated": 401, "otpClaim": false} |
| revocation and inactive role | {"revokedAction": 403, "inactiveRoleRead": 403, "forgedRole": 403} |

The normal path reconciles persisted measured bill items to the bill and exactly one BillingPayments amount/reference. Controlled concurrent tests hold database locks before simultaneous requests; fault injection deliberately rejects payment insertion. Additional records created directly for these adversarial cases are technical test fixtures, not evidence of an approved business journey. They exist only in the disposable database.

Final running-service UI check: the Awaiting Inward filter updates without reload; the bill displays INR 30,516.00; the row action is available; the amount is read-only; Escape closes the dialog; browser errors: 0. No finance write was performed on that persistent demonstration bill.

| Finance event | Actor role | Database timestamp |
| --- | --- | --- |
| FinanceInward | FinanceClerk | 2026-12-08T09:40:20.271Z |
| FinanceVerified | FinanceClerk | 2026-12-08T09:40:20.308Z |
| FinanceRecommended | FinanceManager | 2026-12-08T09:40:20.328Z |
| FinanceApproved | FinanceHead | 2026-12-08T09:40:20.355Z |
| ChequeIssued | FinanceHead | 2026-12-08T09:40:20.382Z |

Event timestamps above are raw stored values. JSON values carrying Z are UTC; the operating UI displays IST. No missing historical timestamps or SLA records were backfilled.


# 6. Bugs, corrections and remaining UI/UX gaps

Before correction, the dedicated backend acceptance recorded two passing normal-path tests and four failing adversarial tests. The report retains that evidence rather than replacing it with the successful retest. Product defects are separated from fixture corrections and unresolved policy decisions.


## F01 | Critical | Concurrent inward duplicated one bill

Evidence / observation: Two HTTP 201 responses and two finance records under the controlled lock test.

Disposition: Fixed: lock the bill and check/insert inside one transaction; retry returns 409.


## F02 | Critical | Concurrent cheque duplicated payment

Evidence / observation: Two HTTP 200 responses and two payment rows under concurrent issuance.

Disposition: Fixed: lock finance state; one commit succeeds and the second returns 409.


## F03 | Critical | Failed payment left a false cheque status

Evidence / observation: Injected payment-insert failure returned 500 while finance remained ChequeIssued.

Disposition: Fixed: cheque, payment, bill, audit and SLA changes roll back together; finance remains Approved.


## F04 | High | Malformed cheque reference accepted

Evidence / observation: Whitespace-only reference returned 200.

Disposition: Fixed: trim/validate reference and calendar date before writing; invalid requests return 400.


## F05 | High | Finance access did not match its navigation roles

Evidence / observation: Static review: reads required authentication only; finance navigation already limited to three finance roles.

Disposition: Fixed: current active identity, existing finance roles and existing action permissions checked in backend; frontend route uses the same roles. All staff roles tested; no grants added.


## F06 | High | Finance history falsely claimed OTP verification

Evidence / observation: Finance workflow insert hard-coded OTPVerified TRUE although finance screens/actions have no OTP challenge.

Disposition: Fixed for new entries: FALSE. Prior historical rows were not rewritten.


## U01 | Medium | Finance status filter did not refresh

Evidence / observation: Browser observed identical rows after clicking Awaiting Inward; reload was needed.

Disposition: Fixed: React Router search parameters drive loading, including browser history changes.


## U02 | High | Awaiting bill displayed zero amount and no row action

Evidence / observation: UI showed INR 0 for a database NetAmount of INR 30,516.00; BillingStatus was not normalized to Status.

Disposition: Fixed: normalize awaiting row status and amount; Record Inward is available; amount is read-only and server-authoritative.


## U03 | Medium | Unavailable data looked like an empty queue

Evidence / observation: Request errors were console-only; the list presented an empty/no-items state.

Disposition: Fixed: separate loading, error/retry, empty and data states; ignore stale responses.


## U04 | Medium | Finance modal accessibility and form labels incomplete

Evidence / observation: Static inspection found unlabeled fields/close buttons and no dialog semantics or managed keyboard focus.

Disposition: Fixed: native modal dialogs with associated labels, named close controls, Escape and browser focus management.


## P01 | Policy decision | Finance Manager verification conflict

Evidence / observation: Stored permission includes finance.verify, but current ROLE_ACTIONS and UI assign Inward verification to Finance Clerk.

Disposition: Open: policy owner must decide before enabling an additional actor; Clerk-only behavior preserved.


## P02 | Integration boundary | Cheque recorded is not bank settlement

Evidence / observation: No bank instruction, dispatch, clearing or encashment integration is exercised. Billing Paid is the existing application status.

Disposition: Open/out of current scope: define any settlement reconciliation and external integration separately.


## P03 | UI/UX improvement | Contextual full-process help is not embedded on every screen

Evidence / observation: This report supplies all-role guidance; public participation and finance guidance exist, but other screens do not all expose a per-role guide.

Disposition: Open: add context-sensitive in-app guidance as a separate focused increment; do not label all UX complete.


## P04 | Data integrity enhancement | No database-wide unique BillID constraint on FinanceWorkflow

Evidence / observation: New inward API is serialized by the bill lock. Direct database writers/other future paths still need a reviewed invariant.

Disposition: Open: review existing data and all writers before any unique-constraint migration; no historical cleanup authorized.


## P05 | Policy / reconciliation | Award value to billing-rate reconciliation needs explicit rules

Evidence / observation: Acceptance proves measured-item-to-bill-to-payment reconciliation. It does not establish how a practice financial offer changes sanctioned SoR billing rates.

Disposition: Open: define the approved rate/percentage/variation rule before changing bill calculations; no fabricated equivalence claimed.


## P06 | Historical audit limitation | Older finance OTP flags remain as recorded

Evidence / observation: The pre-fix writer marked historical finance movements as OTPVerified even without a challenge.

Disposition: Open: retain history and add an interpretation note; any historical correction requires explicit approval.

Test fixture corrections: legacy finance tests used forged role labels with hard-coded user IDs belonging to different persisted roles. Positive fixtures now use actual active finance identities. A browser test previously closed a shared database pool before later journey files ran; pool ownership now remains with the worker. Assertions were retained; production authorization was not relaxed to satisfy these fixtures.


# 7. Exception and recovery guidance

| Situation | Responsible action |
| --- | --- |
| OTP not received | Confirm the account’s current registered contact and permitted delivery configuration. Request/resend within limits. Do not bypass OTP or report this run as real SMTP delivery verification. |
| Returned estimate or bill | Read the specific remarks, correct the supported fields, preserve versions and save the estimate ATR where required. Resubmit through the normal owner/OTP action. |
| Wrong role, scope or owner | Stop the action and have an authorized administrator check assignment and existing permission. Do not grant extra permissions to complete a test. |
| Closed tender | Submission is accepted only before the database-validated deadline after locks. A started upload is not a reservation. Do not alter frozen dates or receipts. |
| Unqualified contractor | Keep its financial envelope sealed. Registration approval never substitutes for tender qualification. |
| 409 on duplicate finance action | Refresh the record, inspect the successful existing transition/reference and avoid creating a second inward or payment. |
| 500 during cheque recording | Refresh and inspect current finance/payment records before retrying. The tested payment failure now rolls back the complete transaction. |
| Unavailable finance list | Use the error/retry state. Do not interpret an unavailable response as a zero-record queue. |


# 8. Scope, security and historical compatibility

Creator historical estimate access and deliberate DOP board-wide scope were retained. The finance workspace now enforces the same three existing finance roles as its navigation and checks current existing action permissions; no new grants were assigned. No new geographic finance policy was invented. Current departmental finance visibility should be confirmed if a narrower scope is desired.

Financial envelopes remain protected by stage and qualification, including for Director/Administrator interfaces. Contractor ownership, public allowlists, protected downloads and the separate demonstration channel remain in force. No real bank, official procurement, DSC or legal-compliance integration is claimed.

Finance writes, audit/workflow records, payment insertion and their normal SLA updates now share the same transaction client. SLA definitions, historical targets and historical rows were not rewritten; changing SLA stage semantics or repairing old audit flags requires a separate approved decision.


# 9. Source and evidence index

docs/WMS_Codex_Master_Engineering_Specification.docx — governing project specification; current source/execution resolves AS-IS details.

docs/tender-portal/AS_IS_WORKFLOW.md; PERMISSION_MATRIX.md; PRACTICE_CONTRACT_IMPLEMENTATION.md — baseline, existing roles and approved new-channel contract sequence.

server/tests/estimate-to-cheque.test.js; tests/e2e/17-estimate-to-cheque.spec.js — new actual-API and browser acceptance.

server/controllers/financeController.js; server/routes/finance.js; server/utils/sla.js — transaction and authorization corrections.

client/src/pages/FinanceList.jsx; client/src/styles/government-theme.css — filter, amount, loading/error and modal corrections.

artifacts/workflow-acceptance/estimate-to-cheque-before-fixes.json; backend-before-fixes.log; finance-ui-before.json — retained baseline reproduction.

artifacts/workflow-acceptance/estimate-to-cheque.json; browser-estimate-to-cheque.json; verification-results.json — corrected-run evidence.

artifacts/procurement-lab/full-regression-results.json — final isolated backend/browser run and cleanup result.

The project follows specification Option C: extend the current WMS; Telangana public screens and OpenProcurement API/robot_tests remain reference material. No external framework or official API capability was assumed. UI review selectively used UI UX Pro Max and Unslop by Damir Sokolovsky (https://heydamir.design/unslop, CC BY 4.0); implementation kept the existing stack and minimal-change Ponytail approach.


# 10. Screenshots and review boundary

![Actual isolated finance browser journey: cheque issuance recorded.](../../artifacts/workflow-acceptance/cheque-issued-desktop.png)

![Actual mobile finance page after cheque issuance; table scrolling stays within its container.](../../artifacts/workflow-acceptance/cheque-issued-mobile.png)

This is engineering acceptance evidence, not departmental financial approval. The remaining policy, integration, historical-audit and context-help items above are still open. Selected suites do not establish exhaustive accessibility certification, every browser/device combination, real OTP email/SMS delivery, bank settlement, or every legacy return/variation procedure.

DOCX verification: the generated file was reopened with python-docx and checked for all 18 roles, the outcome, tables and embedded screenshots. Automated Microsoft Word rendering was attempted but unavailable because its COM logon session could not be created (0x80070520). Exact Word pagination and visual rendering therefore remain unverified.
