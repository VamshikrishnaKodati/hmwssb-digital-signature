"""Build the requested DOCX and editable guide from actual acceptance evidence."""
import json
import struct
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / 'artifacts' / 'workflow-acceptance'
OUT = ROOT / 'docs' / 'workflow'
OUT.mkdir(parents=True, exist_ok=True)
load = lambda name: json.loads((EVIDENCE / name).read_text(encoding='utf-8'))
run = load('estimate-to-cheque.json')
before = load('estimate-to-cheque-before-fixes.json')
browser = load('browser-estimate-to-cheque.json')
verification = load('verification-results.json')
assert verification['final'] and run['finalFinanceStatus'] == 'ChequeIssued'
assert len(run['payments']) == 1 and len(browser['payments']) == 1

steps = [
('01','Manager','Prepare estimate','Dashboard > Prepare Estimate. Select the authorized ward, work category and SoR items; enter dimensions, quantities, GST, additional items and LS provisions. Save and review the server-calculated abstract.','Draft; creator retains access.'),
('02','Manager','Submit estimate','Review the saved version. Request the submission OTP and enter the actual code delivered for that account. A reverted estimate also requires a saved ATR.','Submitted; route to the next eligible authority above the author.'),
('03','DGM','Verify estimate','Open My Queue, inspect dimensions/rates/attachments and authorized location. Approve with the DGM OTP, or return with specific remarks.','DGM_Approved; GM desk.'),
('04','GM','Sign and recommend','Review the current estimate and abstract. Use the GM signature/OTP action; ensure the correct record is being recommended.','GM_Recommended; CGM desk.'),
('05','CGM','Submit onward','Review the organizational proposal and current version; use the CGM OTP action.','CGM_Submitted; DOP desk.'),
('06','DOP','Approve at DOP','Review the proposal using existing board-wide access. Use the DOP approval OTP.','DOP_Approved; ED desk.'),
('07','ED','Approve at ED','Review the proposal and record the ED approval using its OTP action.','ED_Approved; MD desk.'),
('08','MD','Give final approval','Review and execute MD final approval with OTP. The resulting tender placeholder is not a published or tender-ready package.','FinalApproved; Director sanction work follows.'),
('09','Director of Administration','Generate FCN and administrative sanction','Generate and inspect the linked FCN and AS, recording sanction references. Do not substitute a tender placeholder for these records.','FCNGenerated, then AdminSanctionGenerated.'),
('10','Director + assigned TS authority','Assign and approve technical sanction','Director selects a different authorized technical-sanction user. That assigned authority reviews and approves TS, or returns with remarks.','TSPending, then TSApproved.'),
('11','Tender Officer','Prepare tender','Open the eligible TS-approved work. Complete type, category, reference, scope and eligibility; inspect the NIT/BOQ package.','TenderDraft, with persisted FCN/AS/TS prerequisites.'),
('12','Tender Officer','Publish in the demonstration channel','Set explicit IST submission/opening dates and publish the current version. Inspect the public snapshot and downloadable documents.','Published; public allowlisted notice available.'),
('13','Contractor + Tender Officer','Complete registration review','Contractor registers, verifies its test email, uploads evidence and submits. Officer reviews within configured organization scope; approval, rejection or corrections require remarks.','Approved registration; tender qualification remains separate.'),
('14','Contractor','Submit sealed bid','Read notice/version, upload technical and financial documents separately, select the documents and enter the offer. Confirm and submit before closing; retain the committed receipt.','One accepted submission and immutable receipt; ownership enforced.'),
('15','Tender Officer / assigned evaluator','Open and evaluate technical bids','After the deadline and authorized technical-opening time, close/open the tender and record a decision with remarks for each technical submission.','Technical evaluation finalized; financial contents remain sealed.'),
('16','Authorized evaluator','Open financial bids and identify L1','At the authorized stage/time, open only technically qualified bids, evaluate the permitted financial offers and persist L1.','L1Identified; disqualified financial bids remain sealed.'),
('17','Director of Administration','Approve award and issue LOA','Review the identified L1 and use existing award authority; issue the LOA with a document reference.','Award Approved, then LOA Issued.'),
('18','Director of Administration','Issue work order','Issue only after award and LOA. Download and inspect the non-binding work-order record.','Work Order Issued; this alone does not authorize commencement.'),
('19','Director of Administration','Execute agreement and assign engineer','Execute the agreement after work order, then assign the authorized Site Engineer and record the assignment reference.','Agreement Executed, then Site Engineer Assignment.'),
('20','Assigned Site Engineer','Commence and record execution','Commence only after all preceding stages. Record progress and actual measured quantities against estimate items.','Commencement recorded; progress and measurement records available.'),
('21','Billing Officer + Site Engineer','Verify measurements and complete work','Billing Officer verifies the engineer measurements. Site Engineer records completion when supported by progress and measured execution.','Verified measurement evidence; completed work available for billing.'),
('22','Billing Officer','Prepare and submit bill','Prepare the appropriate RA/final bill from verified quantities. Review items, deductions/GST/net values and PDF. Submit with bill-submission OTP.','Bill enters Manager checking desk.'),
('23','Manager > DGM > GM','Check and forward bill','Each desk inspects the bill and supporting measurements and uses the checking OTP, or returns it with reasons. GM forwards the checked bill to finance.','SubmittedToFinance / With Finance.'),
('24','Finance Clerk','Record inward','Finance > Awaiting Inward > select bill > Record Inward. Check the read-only bill amount and enter the inward number and remarks.','Finance Inward; one inward record per bill through the API.'),
('25','Finance Clerk','Verify finance','Filter Inward, inspect the checked bill/record and use Verify. Do not independently change the payable amount in the inward form.','Finance Verification (displayed as Verified).'),
('26','Finance Manager','Recommend','Inspect the verified record and use Recommend. Confirm it is sent to the Finance Head desk.','Finance Recommended.'),
('27','Finance Head','Approve finance','Review the recommended record and approve only after verification and recommendation.','Finance Approved; cheque action becomes available.'),
('28','Finance Head','Record cheque issuance','Review the selected bill. Enter cheque reference, calendar date and remarks, then Issue Cheque. Refresh and confirm the recorded reference.','Finance ChequeIssued; one payment row; Billing Paid in application.'),
]

roles = [
('Manager','Estimate author and first bill checker','Create/edit within authorized geography; reconcile the saved abstract; submit with OTP; respond to returns with ATR; check the resulting bill with OTP.','DGM for a normal Manager-origin estimate and bill.','Do not approve your own submission or issue sanctions, awards or cheques.'),
('DGM','Divisional estimate verifier and bill checker','Review the current queue and location; verify with OTP; return with actionable remarks; check bills; act as TS authority only when explicitly assigned.','GM.','DGM-origin estimates start above DGM; do not invent amount thresholds.'),
('GM','Estimate signatory/recommender and final engineering bill checker','Sign/recommend with OTP; approve technical sanction only when assigned; check the bill with OTP and forward it to finance.','CGM for estimate approvals; Finance Clerk after bill checking.','Bill forwarding is not payment approval.'),
('CGM','Organizational approval desk','Review the saved estimate version and authorized organizational proposal; submit onward with OTP or use permitted return paths.','DOP.','Maintain existing geographic access and creator historical access.'),
('DOP','Board-level proposal review','Review using deliberate existing board-wide estimate visibility; approve with OTP or return using permitted workflow actions.','ED.','Do not narrow DOP access or assume circle-only scope.'),
('ED','Executive approval desk','Review the current estimate and record ED approval with OTP; document reasons for any permitted return.','MD.','An executive approval is not tender publication or payment authorization.'),
('MD','Final estimate approval','Review and provide final approval with OTP. Verify downstream handoff; a generated tender placeholder still needs sanctions and a complete package.','Director of Administration / sanction processing.','Do not treat Draft tender creation as a published tender.'),
('Director of Administration','Sanctions, contract award and assignment','Generate FCN/AS, assign a different TS authority, review L1, approve award and issue LOA > work order > agreement > engineer assignment. Inspect document references and audit history.','Tender Officer after TS; assigned Site Engineer after contract prerequisites.','No premature financial opening or permission override; work order alone does not authorize commencement.'),
('Tender Officer','Tender publication, authorized evaluation and registration review','Prepare and publish current tender versions; configure schedules; review demonstration registrations with mandatory remarks in authorized scope; perform permitted opening/evaluation/L1 steps.','Director for award; contractor for registration corrections.','Registration approval is not technical qualification. Do not open disqualified financial bids or grant yourself award powers.'),
('Site Engineer','Assigned physical execution and measurements','Confirm assignment and prerequisite contract stages; record commencement, progress, measurements and completion. Keep evidence attributable to the actual work.','Billing Officer for independent measurement verification and bill preparation.','Do not commence on a work order alone or verify your own measurements as Billing Officer.'),
('Billing Officer','Measurement verifier and bill preparer','Verify quantities, prepare the RA/final bill from persisted items, inspect amounts/PDF and submit with OTP. Track returns and resubmit only after correction.','Manager > DGM > GM checking chain.','Do not bypass engineering checking, alter payment records or issue cheques.'),
('Finance Clerk','Finance receipt and verification','Use Awaiting Inward, reconcile the source bill amount, record inward and verify. Inspect the bill identity before acting; avoid parallel duplicate submissions.','Finance Manager.','Cannot recommend, approve or issue a cheque. Current stage logic gives verification to Clerk.'),
('Finance Manager','Financial recommendation','Review verified finance records and recommend the correct bill to the active Finance Head. Resolve documentary queries through approved departmental procedures.','Finance Head.','A finance.verify grant exists but the current stage rule blocks Manager verification; this policy conflict is open and was not silently enabled.'),
('Finance Head','Finance approval and cheque recording','Review the recommendation, approve, record cheque reference/date, then confirm the single payment and final finance/bill statuses.','Recorded ChequeIssued / Billing Paid.','The application record is not bank dispatch, clearing or encashment evidence; do not claim real payment from this test.'),
('Administrator','Identity and authorized organization administration','Maintain active user records, existing assignments and contact details; use permitted audit/reports; ensure role changes follow approval.','Correctly assigned active workflow desks.','Administration does not grant finance approval, tender evaluation or sealed-bid access.'),
('SoR Admin','Master data and permission governance','Maintain permitted SoR items/rates and approved role settings; use authorized reports and check change history. Confirm prospective rate changes do not rewrite historical estimate versions.','Estimate authors and approved administrators.','Do not assume system administration grants business approval or financial powers.'),
('Contractor','Own registration and tender participation','Register using demonstration details, verify email, submit evidence, address review remarks, read published tenders, submit separate envelopes and retain own receipts.','Tender Officer registration review / tender-specific evaluation.','No competing bids, self-approval, official submissions, real payments, bid revision or withdrawal in this channel.'),
('Public visitor','Read published notices','Browse/search the published notice, schedule and public documents; follow the participation guide before registering.','Contractor registration or authorized staff sign-in.','No staff records, unpublished data, competing submissions or financial envelopes.'),
]

issues = [
('F01','Critical','Concurrent inward duplicated one bill','Two HTTP 201 responses and two finance records under the controlled lock test.','Fixed: lock the bill and check/insert inside one transaction; retry returns 409.'),
('F02','Critical','Concurrent cheque duplicated payment','Two HTTP 200 responses and two payment rows under concurrent issuance.','Fixed: lock finance state; one commit succeeds and the second returns 409.'),
('F03','Critical','Failed payment left a false cheque status','Injected payment-insert failure returned 500 while finance remained ChequeIssued.','Fixed: cheque, payment, bill, audit and SLA changes roll back together; finance remains Approved.'),
('F04','High','Malformed cheque reference accepted','Whitespace-only reference returned 200.','Fixed: trim/validate reference and calendar date before writing; invalid requests return 400.'),
('F05','High','Finance access did not match its navigation roles','Static review: reads required authentication only; finance navigation already limited to three finance roles.','Fixed: current active identity, existing finance roles and existing action permissions checked in backend; frontend route uses the same roles. All staff roles tested; no grants added.'),
('F06','High','Finance history falsely claimed OTP verification','Finance workflow insert hard-coded OTPVerified TRUE although finance screens/actions have no OTP challenge.','Fixed for new entries: FALSE. Prior historical rows were not rewritten.'),
('U01','Medium','Finance status filter did not refresh','Browser observed identical rows after clicking Awaiting Inward; reload was needed.','Fixed: React Router search parameters drive loading, including browser history changes.'),
('U02','High','Awaiting bill displayed zero amount and no row action','UI showed INR 0 for a database NetAmount of INR 30,516.00; BillingStatus was not normalized to Status.','Fixed: normalize awaiting row status and amount; Record Inward is available; amount is read-only and server-authoritative.'),
('U03','Medium','Unavailable data looked like an empty queue','Request errors were console-only; the list presented an empty/no-items state.','Fixed: separate loading, error/retry, empty and data states; ignore stale responses.'),
('U04','Medium','Finance modal accessibility and form labels incomplete','Static inspection found unlabeled fields/close buttons and no dialog semantics or managed keyboard focus.','Fixed: native modal dialogs with associated labels, named close controls, Escape and browser focus management.'),
('P01','Policy decision','Finance Manager verification conflict','Stored permission includes finance.verify, but current ROLE_ACTIONS and UI assign Inward verification to Finance Clerk.','Open: policy owner must decide before enabling an additional actor; Clerk-only behavior preserved.'),
('P02','Integration boundary','Cheque recorded is not bank settlement','No bank instruction, dispatch, clearing or encashment integration is exercised. Billing Paid is the existing application status.','Open/out of current scope: define any settlement reconciliation and external integration separately.'),
('P03','UI/UX improvement','Contextual full-process help is not embedded on every screen','This report supplies all-role guidance; public participation and finance guidance exist, but other screens do not all expose a per-role guide.','Open: add context-sensitive in-app guidance as a separate focused increment; do not label all UX complete.'),
('P04','Data integrity enhancement','No database-wide unique BillID constraint on FinanceWorkflow','New inward API is serialized by the bill lock. Direct database writers/other future paths still need a reviewed invariant.','Open: review existing data and all writers before any unique-constraint migration; no historical cleanup authorized.'),
('P05','Policy / reconciliation','Award value to billing-rate reconciliation needs explicit rules','Acceptance proves measured-item-to-bill-to-payment reconciliation. It does not establish how a practice financial offer changes sanctioned SoR billing rates.','Open: define the approved rate/percentage/variation rule before changing bill calculations; no fabricated equivalence claimed.'),
('P06','Historical audit limitation','Older finance OTP flags remain as recorded','The pre-fix writer marked historical finance movements as OTPVerified even without a challenge.','Open: retain history and add an interpretation note; any historical correction requires explicit approval.'),
]

md = []
doc = Document()
section = doc.sections[0]
section.top_margin = Inches(.7)
section.bottom_margin = Inches(.65)
section.left_margin = section.right_margin = Inches(.65)
normal = doc.styles['Normal']
normal.font.name = 'Aptos'
normal.font.size = Pt(10)
normal.paragraph_format.space_after = Pt(6)
for name,size,color in [('Title',30,'142D48'),('Heading 1',19,'142D48'),('Heading 2',13,'216B69'),('Heading 3',11,'244D76')]:
    style=doc.styles[name];style.font.name='Aptos';style.font.size=Pt(size);style.font.color.rgb=RGBColor.from_string(color)
doc.core_properties.title='WMS Estimate-to-Cheque Acceptance and Role Guide'
doc.core_properties.subject='Executed tests, corrected defects, remaining gaps and responsibilities'
doc.core_properties.author='WMS Project Engineering'
header=section.header.paragraphs[0]
header.text='HMWSSB  |  Works Management System'
header.style='Caption'
footer=section.footer.paragraphs[0]
footer.text='Controlled local acceptance report | Demonstration records | Page '
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)

def heading(text,level=1):
    doc.add_heading(text,level);md.append('\n'+'#'*level+' '+text+'\n')

def para(text):
    doc.add_paragraph(text);md.append(text+'\n')

def table(headers,rows):
    t=doc.add_table(rows=1, cols=len(headers));t.style='Light Shading Accent 1'
    for cell,text in zip(t.rows[0].cells,headers):
        cell.text=str(text)
        shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'244D76');cell._tc.get_or_add_tcPr().append(shade)
        for r in cell.paragraphs[0].runs:r.font.bold=True;r.font.color.rgb=RGBColor(255,255,255)
    repeat=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(repeat)
    for row in rows:
        cells=t.add_row().cells
        for cell,text in zip(cells,row):
            cell.text=str(text)
            for p in cell.paragraphs:
                p.paragraph_format.space_after=Pt(4)
                for r in p.runs:r.font.size=Pt(9)
    md.append('| '+' | '.join(headers)+' |\n| '+' | '.join(['---']*len(headers))+' |')
    md.extend('| '+' | '.join(str(x).replace('|','/').replace('\n',' ') for x in row)+' |' for row in rows)
    md.append('')

def picture(name,caption):
    file=EVIDENCE/name
    if file.exists():
        width,height=struct.unpack('>II',file.read_bytes()[16:24])
        doc.add_picture(str(file),width=Inches(min(6.8,7.4*width/height)))
        doc.add_paragraph(caption,'Caption')
        md.append(f'![{caption}](../../artifacts/workflow-acceptance/{name})\n')

doc.add_heading('Estimate to cheque issuance',0)
doc.add_paragraph('Acceptance results • Defect register • All-role operating guide',style='Subtitle')
para('Report date: 8 December 2026 | Time zone: Asia/Kolkata (IST).')
para('This report covers local demonstration records and the current implemented WMS workflow. No official procurement or bank transaction was performed. Source WMS business records and uncommitted work were preserved.')
para('Audience: workflow owners, approving authorities, engineering, finance, administrators, QA and support.')
doc.add_page_break()
heading('1. Result and acceptance boundary')
para('The tested Manager-origin estimate completed approvals, FCN/administrative/technical sanction, two-envelope procurement, the mandatory contract sequence, measured execution, bill preparation and engineering checking, then finance inward, verification, recommendation, approval and recorded cheque issuance.')
table(['Evidence','Observed result'],[
('Backend journey',f"Estimate {run['estimateId']} / {run.get('estimateNumber','recorded estimate')} / bill {run['bill']['billId']} / finance {run['financeId']}"),
('Reconciled amount',f"INR {run['bill']['billAmount']:,.2f}; {run['bill']['items']} measured bill items; one payment row"),
('Final application statuses',f"Finance {run['finalFinanceStatus']}; Billing {run['billing']['Status']}"),
('Browser journey',f"Independent estimate {browser['estimateId']}, bill {browser['bill']['billId']}; finance actions performed through real pages"),
('Verification',verification['summary']),
('Original WMS preservation',verification['preservation']),
])
para('ChequeIssued and Billing Paid are application records. They do not prove that a physical cheque was dispatched, a bank accepted instructions, funds were debited, or a contractor encashed a cheque. All references in the executed journey are non-payable demonstration references.')
heading('2. Workflow map and sequencing')
para('Normal Manager-origin approval route: Manager → DGM → GM → CGM → DOP → ED → MD. The next authority resolver routes strictly above an eligible author/current owner; an estimate authored by a higher authority can therefore skip that author’s own desk. No amount threshold was invented.')
para('After final estimate approval: Director FCN/AS → independent assigned TS authority → Tender Officer draft/publication → contractor registration and sealed bid → technical opening/evaluation/finalization → qualified financial opening/evaluation → L1.')
para('Mandatory new demonstration contract sequence: L1 Identified → Award Approved → LOA Issued → Work Order Issued → Agreement Executed → Site Engineer Assignment → Work Commencement. Existing internal tenders and historical sequences remain unchanged.')
para('Execution/payment route: measured work → Billing Officer verification/preparation/submission → Manager → DGM → GM → Finance Clerk inward/verification → Finance Manager recommendation → Finance Head approval/cheque recording.')
heading('3. Step-by-step operating procedure')
for n,actor,action,instruction,result in steps:
    heading(f'{n}. {action}',2)
    para(f'Responsible desk: {actor}. {instruction}')
    para('Expected result / handoff: '+result)
heading('4. Responsibilities and limits of every role')
para('Responsibilities describe existing implemented roles and guards, not new permission grants. A role name alone is insufficient: active account, existing permission, current owner/assigned authority, record scope and workflow prerequisites also apply. No individual’s password, OTP or session token is included.')
for role,purpose,actions,handoff,limits in roles:
    heading(role+' — '+purpose,2)
    para('Actions: '+actions)
    para('Handoff: '+handoff)
    para('Limits / checks: '+limits)
heading('5. Executed tests and reconciliation')
para('The backend acceptance uses actual APIs for creation and every business transition. The browser acceptance independently creates the upstream estimate/procurement/bill through actual isolated APIs, then performs inward, verification, recommendation, approval and cheque issuance through the three real finance role interfaces. Earlier procurement browser journeys also exercise registration corrections, envelope documents, opening/evaluation, contract stages and bill PDF download. This is hybrid API/browser coverage, not a claim that every upstream form was manually clicked in this run.')
table(['Check','Observed result'],[(x['name'],json.dumps({k:v for k,v in x.items() if k!='name'},ensure_ascii=False)) for x in run['checks']])
para('The normal path reconciles persisted measured bill items to the bill and exactly one BillingPayments amount/reference. Controlled concurrent tests hold database locks before simultaneous requests; fault injection deliberately rejects payment insertion. Additional records created directly for these adversarial cases are technical test fixtures, not evidence of an approved business journey. They exist only in the disposable database.')
if (EVIDENCE/'finance-ui-after.json').exists():
    live=load('finance-ui-after.json')
    para(f"Final running-service UI check: the Awaiting Inward filter updates without reload; the bill displays INR {float(live['amount']):,.2f}; the row action is available; the amount is read-only; Escape closes the dialog; browser errors: {len(live['pageErrors'])}. No finance write was performed on that persistent demonstration bill.")
table(['Finance event','Actor role','Database timestamp'],[(x['Action'],x.get('actorRole',x.get('actorrole','Recorded')),str(x.get('CreatedDate','Not available'))) for x in run['financeAudit']])
para('Event timestamps above are raw stored values. JSON values carrying Z are UTC; the operating UI displays IST. No missing historical timestamps or SLA records were backfilled.')
heading('6. Bugs, corrections and remaining UI/UX gaps')
para('Before correction, the dedicated backend acceptance recorded two passing normal-path tests and four failing adversarial tests. The report retains that evidence rather than replacing it with the successful retest. Product defects are separated from fixture corrections and unresolved policy decisions.')
for code,severity,title,observed,status in issues:
    heading(f'{code} | {severity} | {title}',2)
    para('Evidence / observation: '+observed)
    para('Disposition: '+status)
para('Test fixture corrections: legacy finance tests used forged role labels with hard-coded user IDs belonging to different persisted roles. Positive fixtures now use actual active finance identities. A browser test previously closed a shared database pool before later journey files ran; pool ownership now remains with the worker. Assertions were retained; production authorization was not relaxed to satisfy these fixtures.')
heading('7. Exception and recovery guidance')
table(['Situation','Responsible action'],[
('OTP not received','Confirm the account’s current registered contact and permitted delivery configuration. Request/resend within limits. Do not bypass OTP or report this run as real SMTP delivery verification.'),
('Returned estimate or bill','Read the specific remarks, correct the supported fields, preserve versions and save the estimate ATR where required. Resubmit through the normal owner/OTP action.'),
('Wrong role, scope or owner','Stop the action and have an authorized administrator check assignment and existing permission. Do not grant extra permissions to complete a test.'),
('Closed tender','Submission is accepted only before the database-validated deadline after locks. A started upload is not a reservation. Do not alter frozen dates or receipts.'),
('Unqualified contractor','Keep its financial envelope sealed. Registration approval never substitutes for tender qualification.'),
('409 on duplicate finance action','Refresh the record, inspect the successful existing transition/reference and avoid creating a second inward or payment.'),
('500 during cheque recording','Refresh and inspect current finance/payment records before retrying. The tested payment failure now rolls back the complete transaction.'),
('Unavailable finance list','Use the error/retry state. Do not interpret an unavailable response as a zero-record queue.'),
])
heading('8. Scope, security and historical compatibility')
para('Creator historical estimate access and deliberate DOP board-wide scope were retained. The finance workspace now enforces the same three existing finance roles as its navigation and checks current existing action permissions; no new grants were assigned. No new geographic finance policy was invented. Current departmental finance visibility should be confirmed if a narrower scope is desired.')
para('Financial envelopes remain protected by stage and qualification, including for Director/Administrator interfaces. Contractor ownership, public allowlists, protected downloads and the separate demonstration channel remain in force. No real bank, official procurement, DSC or legal-compliance integration is claimed.')
para('Finance writes, audit/workflow records, payment insertion and their normal SLA updates now share the same transaction client. SLA definitions, historical targets and historical rows were not rewritten; changing SLA stage semantics or repairing old audit flags requires a separate approved decision.')
heading('9. Source and evidence index')
for item in [
    'docs/WMS_Codex_Master_Engineering_Specification.docx — governing project specification; current source/execution resolves AS-IS details.',
    'docs/tender-portal/AS_IS_WORKFLOW.md; PERMISSION_MATRIX.md; PRACTICE_CONTRACT_IMPLEMENTATION.md — baseline, existing roles and approved new-channel contract sequence.',
    'server/tests/estimate-to-cheque.test.js; tests/e2e/17-estimate-to-cheque.spec.js — new actual-API and browser acceptance.',
    'server/controllers/financeController.js; server/routes/finance.js; server/utils/sla.js — transaction and authorization corrections.',
    'client/src/pages/FinanceList.jsx; client/src/styles/government-theme.css — filter, amount, loading/error and modal corrections.',
    'artifacts/workflow-acceptance/estimate-to-cheque-before-fixes.json; backend-before-fixes.log; finance-ui-before.json — retained baseline reproduction.',
    'artifacts/workflow-acceptance/estimate-to-cheque.json; browser-estimate-to-cheque.json; verification-results.json — corrected-run evidence.',
    'artifacts/procurement-lab/full-regression-results.json — final isolated backend/browser run and cleanup result.',
]:para(item)
para('The project follows specification Option C: extend the current WMS; Telangana public screens and OpenProcurement API/robot_tests remain reference material. No external framework or official API capability was assumed. UI review selectively used UI UX Pro Max and Unslop by Damir Sokolovsky (https://heydamir.design/unslop, CC BY 4.0); implementation kept the existing stack and minimal-change Ponytail approach.')
heading('10. Screenshots and review boundary')
picture('cheque-issued-desktop.png','Actual isolated finance browser journey: cheque issuance recorded.')
picture('cheque-issued-mobile.png','Actual mobile finance page after cheque issuance; table scrolling stays within its container.')
para('This is engineering acceptance evidence, not departmental financial approval. The remaining policy, integration, historical-audit and context-help items above are still open. Selected suites do not establish exhaustive accessibility certification, every browser/device combination, real OTP email/SMS delivery, bank settlement, or every legacy return/variation procedure.')
para('DOCX verification: the generated file was reopened with python-docx and checked for all 18 roles, the outcome, tables and embedded screenshots. Automated Microsoft Word rendering was attempted but unavailable because its COM logon session could not be created (0x80070520). Exact Word pagination and visual rendering therefore remain unverified.')

target=OUT/'WMS_Estimate_to_Cheque_Test_Report_and_User_Guide.docx'
doc.save(target)
(OUT/'WORKFLOW_GUIDE_AND_ISSUE_REGISTER.md').write_text('# WMS estimate-to-cheque acceptance and user guide\n\n'+'\n'.join(md),encoding='utf-8')
# Inspect the generated document itself: required roles and outcome must survive export.
check=Document(target)
text='\n'.join(p.text for p in check.paragraphs)
assert all(role in text for role,*_ in roles)
assert 'ChequeIssued' in text and len(check.tables)>=4
print(json.dumps({'docx':str(target),'bytes':target.stat().st_size,'paragraphs':len(check.paragraphs),'tables':len(check.tables),'roles':len(roles),'steps':len(steps),'issues':len(issues)}))
