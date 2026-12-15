const crypto=require('node:crypto');
const L=require('../services/procurementLab');
const {estimateInScope}=require('../services/locationScope');
const {practicePDF,practiceBOQ}=require('../utils/labDocuments');
const {db,fail,uuid,hash,has,transaction,audit,publication,receipt,NOTICE}=L;

const {STAGES:stages,contractTimeline}=require('../utils/practiceContract');
const permission={close:'tender.close','technical-opening':'bid.open','technical-evaluation':'tender.evaluate','technical-finalize':'tender.evaluate','financial-opening':'tender.evaluate','financial-evaluation':'tender.evaluate','identify-l1':'tender.evaluate',award:'tender.award',loa:'tender.workOrder','work-order':'tender.workOrder',agreement:'tender.agreement','assign-engineer':'agency.select',commence:'work.start'};
exports.permission=permission;
async function scope(user,p,client=db) {
  const est=(await client.query('SELECT * FROM "EstimateHeader" WHERE "EstimateID"=$1',[p.EstimateID])).rows[0];
  if(!est||!(await estimateInScope(user,est)))fail(403,'This work is outside your authorized scope');
}
function publicDTO(p,now) {
  const {reference,title,category,organization,scope,eligibility,emd}=p.Snapshot;
  return {publicId:p.PublicationID,reference,title,category,organization,scope,eligibility,emd,serverTime:now,publishedVersion:p.Version,publishedAt:p.PublishedAt,submissionOpensAt:p.OpensAt,submissionClosesAt:p.ClosesAt,technicalOpensAt:p.TechnicalOpensAt,financialOpensAt:p.FinancialOpensAt,
    state:new Date(now)<new Date(p.OpensAt)?'upcoming':new Date(now)<new Date(p.ClosesAt)&&p.Status==='Published'?'open':'closed',trainingNotice:NOTICE};
}
exports.organizations=async(req,res)=>res.json((await db.query('SELECT DISTINCT r."RegionID" AS id,r."Name" AS name FROM "Regions" r JOIN "PracticeReviewerScope" s ON s."RegionID"=r."RegionID" ORDER BY 1')).rows);
exports.list=async(req,res)=>{
  const page=Number(req.query.page||1),size=20;if(!Number.isSafeInteger(page)||page<1)fail(400,'Invalid page');
  const search=String(req.query.search||'').trim();if(search.length>200)fail(400,'Search is too long');
  const state=req.query.state||'';if(!['','open','upcoming','closed'].includes(state))fail(400,'Invalid state filter');
  const values=[`%${search}%`,state];
  const where=`t."ProcurementChannel"='PRACTICE' AND (p."Snapshot"->>'title' ILIKE $1 OR p."Snapshot"->>'reference' ILIKE $1)
    AND ($2='' OR CASE WHEN clock_timestamp()<p."OpensAt" THEN 'upcoming' WHEN clock_timestamp()<p."ClosesAt" AND t."Status"='Published' THEN 'open' ELSE 'closed' END=$2)`;
  const total=Number((await db.query(`SELECT COUNT(*) AS n FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID" WHERE ${where}`,values)).rows[0].n);
  const rows=(await db.query(`SELECT p.*,t."Status",clock_timestamp() AS "Now" FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID" WHERE ${where} ORDER BY p."PublishedAt" DESC LIMIT $3 OFFSET $4`,[...values,size,(page-1)*size])).rows;
  res.json({items:rows.map(p=>publicDTO(p,p.Now)),page,pageSize:size,total});
};
exports.detail=async(req,res)=>{
  const p=await publication(db,req.params.id),now=(await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
  const documents=(await db.query('SELECT "DocumentID" AS id,"Kind" AS kind,"Sha256" AS sha256 FROM "PracticePublicationDocument" WHERE "PublicationID"=$1 ORDER BY "Kind"',[p.PublicationID])).rows;
  res.json({...publicDTO(p,now),documents});
};
exports.publicDocument=async(req,res)=>{
  if(!uuid(req.params.documentId))fail(404,'Document not found');
  const p=await publication(db,req.params.id);
  const d=(await db.query('SELECT * FROM "PracticePublicationDocument" WHERE "PublicationID"=$1 AND "DocumentID"=$2',[p.PublicationID,req.params.documentId])).rows[0];
  if(!d)fail(404,'Document not found');res.setHeader('Content-Type',d.MediaType);res.setHeader('Content-Disposition',`attachment; filename="LAB-${d.Kind}.${d.Kind==='NIT'?'pdf':'xlsx'}"`);res.send(d.Bytes);
};
exports.publish=async(req,res)=>{
  const {tenderId,expectedVersion,opensAt,closesAt,technicalOpensAt,financialOpensAt}=req.body;
  if(!Number.isSafeInteger(Number(tenderId))||Number(tenderId)<1)fail(400,'Invalid tender');
  for(const value of [opensAt,closesAt,technicalOpensAt,financialOpensAt])if(typeof value!=='string'||!/(Z|\+05:30)$/.test(value)||!Number.isFinite(Date.parse(value)))fail(400,'Use explicit ISO timestamps with IST +05:30 or UTC offsets');
  const result=await transaction(async c=>{
    const t=(await c.query('SELECT t.*,eh."NameOfWork",eh."RegionID",eh."WorkCategory",eh."Status" AS "EstimateStatus" FROM "Tender" t JOIN "EstimateHeader" eh ON eh."EstimateID"=t."EstimateID" WHERE t."TenderID"=$1 FOR UPDATE OF t,eh',[tenderId])).rows[0];
    if(!t)fail(404,'Tender not found');
    if(t.CurrentOwner!==req.user.UserID||req.user.Designation!=='TenderOfficer')fail(403,'Only the current Tender Officer may publish');
    if(t.Status!=='TenderDraft'||t.PublishedDate||t.EstimateStatus!=='TSApproved'||t.Version!==Number(expectedVersion)||t.ProcurementChannel!=='INTERNAL'||t.AwardedAt||t.WorkOrderIssuedAt||t.AgreementExecutedAt)fail(409,'A new current TS-approved internal draft with no contract history is required');
    if(!(await c.query('SELECT 1 FROM "PracticeReviewerScope" WHERE "UserID"=$1 AND "RegionID"=$2',[req.user.UserID,t.RegionID])).rows.length)fail(403,'Tender is outside your configured practice organization');
    const sanction=(await c.query(`SELECT 1 FROM "EstimateHeader" eh JOIN "FCN" f ON f."FCNID"=eh."FCNID" JOIN "AdministrativeSanction" a ON a."SanctionID"=eh."AdminSanctionID" JOIN "TechnicalSanction" ts ON ts."TSID"=eh."TSID" WHERE eh."EstimateID"=$1 AND f."Status" IN ('Generated','Verified') AND a."Status" IN ('Generated','Verified') AND ts."Status"='Approved'`,[t.EstimateID])).rows.length;
    if(!sanction)fail(409,'Persisted FCN, administrative sanction and approved technical sanction are required');
    const now=(await c.query('SELECT clock_timestamp() AS now')).rows[0].now;
    if(!(Date.parse(opensAt)<Date.parse(closesAt)&&Date.parse(closesAt)>new Date(now).getTime()&&Date.parse(technicalOpensAt)>=Date.parse(closesAt)&&Date.parse(financialOpensAt)>=Date.parse(technicalOpensAt)))fail(400,'Invalid submission and opening schedule');
    const id=crypto.randomUUID(),reference='LAB-'+id.slice(0,8).toUpperCase();
    const organization=(await c.query('SELECT "Name" FROM "Regions" WHERE "RegionID"=$1',[t.RegionID])).rows[0].Name;
    const snapshot={reference,title:t.NameOfWork,category:t.WorkCategory,organization,scope:t.ScopeOfWork||'Synthetic training work',eligibility:t.EligibilityCriteria||'Tender-specific synthetic qualification required',emd:'Simulated only - no payment accepted'};
    const rows=(await c.query('SELECT im."ItemCode",im."Description",ed."Unit",ed."Qty",ed."Rate",ed."Amount" FROM "EstimateDetails" ed JOIN "ItemMaster" im ON im."ItemID"=ed."ItemID" WHERE ed."EstimateID"=$1 ORDER BY ed."DetailID"',[t.EstimateID])).rows;
    if(!rows.length||!String(t.ScopeOfWork||'').trim())fail(422,'Complete the approved estimate items and tender scope first');
    await c.query(`INSERT INTO "PracticePublication" ("PublicationID","TenderID","RegionID","Version","Snapshot","OpensAt","ClosesAt","TechnicalOpensAt","FinancialOpensAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[id,t.TenderID,t.RegionID,t.Version+1,JSON.stringify(snapshot),opensAt,closesAt,technicalOpensAt,financialOpensAt]);
    for(const [kind,type,bytes] of [['NIT','application/pdf',await practicePDF('Practice Notice Inviting Tender',reference,{...snapshot,submissionOpensAt:opensAt,submissionClosesAt:closesAt})],['BOQ','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',await practiceBOQ(reference,rows)]])
      await c.query('INSERT INTO "PracticePublicationDocument" ("DocumentID","PublicationID","Kind","MediaType","Bytes","Sha256") VALUES ($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),id,kind,type,bytes,hash(bytes)]);
    const updated=(await c.query(`UPDATE "Tender" SET "ProcurementChannel"='PRACTICE',"Status"='Published',"PublishedDate"=clock_timestamp(),"PublishedBy"=$1,"Version"="Version"+1 WHERE "TenderID"=$2 RETURNING *`,[req.user.UserID,t.TenderID])).rows[0];
    await c.query('INSERT INTO "TenderVersion" ("TenderID","Version","Snapshot","CreatedBy") VALUES ($1,$2,$3,$4)',[t.TenderID,updated.Version,JSON.stringify(updated),req.user.UserID]);
    await audit(c,'Staff',req.user.UserID,'PRACTICE_PUBLISHED',id,{version:updated.Version,opensAt,closesAt});return {publicId:id};
  });res.status(201).json(result);
};
exports.staffList=async(req,res)=>{
  const rows=(await db.query('SELECT p."PublicationID",p."Snapshot",t."Status",t."EstimateID" FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID" ORDER BY p."PublishedAt" DESC')).rows;
  const allowed=[];for(const p of rows)try{await scope(req.user,p);allowed.push({id:p.PublicationID,...p.Snapshot,status:p.Status});}catch(e){if(e.status!==403)throw e;}
  res.json(allowed);
};
async function events(client,id){return (await client.query('SELECT * FROM "PracticeContractEvent" WHERE "PublicationID"=$1 ORDER BY "OccurredAt","EventID"',[id])).rows;}
function evaluator(user,p){return has(user,'tender.evaluate')&&p.EvaluationAuthorityID===user.UserID;}
function financialReader(user,p){return Boolean(p.FinancialOpenedAt)&&(evaluator(user,p)||(user.Designation==='DirectorOfAdministration'&&has(user,'bid.view')));}
exports.staffDetail=async(req,res)=>{
  const p=await publication(db,req.params.id);await scope(req.user,p);
  const history=await events(db,p.PublicationID);
  if(req.labEngineer&&(!history.some(e=>e.Stage==='ASSIGN_ENGINEER'&&e.Data.engineerId===req.user.UserID)))fail(403,'You are not assigned to this work');
  let bids=[];
  if(has(req.user,'bid.view')){
    const rows=(await db.query('SELECT s."SubmissionID",s."AcceptedAt",s."ReceiptID",b.*,a."CompanyName" FROM "PracticeSubmission" s JOIN "Bid" b ON b."BidID"=s."BidID" JOIN "PracticeAccount" a ON a."AccountID"=s."AccountID" WHERE s."PublicationID"=$1 ORDER BY s."AcceptedAt"',[p.PublicationID])).rows;
    bids=rows.map(b=>({submissionId:b.SubmissionID,acceptedAt:b.AcceptedAt,receiptId:b.ReceiptID,
      companyName:p.TechnicalOpenedAt&&(evaluator(req.user,p)||req.user.Designation==='DirectorOfAdministration')?b.CompanyName:null,
      technicalStatus:p.TechnicalOpenedAt?b.TechnicalStatus:'Sealed',
      financialAmount:financialReader(req.user,p)&&['Qualified','Eligible'].includes(b.TechnicalStatus)?b.FinancialBidAmount:null,
      rank:financialReader(req.user,p)&&['Qualified','Eligible'].includes(b.TechnicalStatus)?b.Rank:null}));
  }
  const n=history.length;const next=stages[n];
  const timeline=contractTimeline(p,history,req.user);
  res.json({id:p.PublicationID,tenderId:p.TenderID,estimateId:p.EstimateID,...p.Snapshot,status:p.Status,version:p.Version,serverTime:(await db.query('SELECT clock_timestamp() AS now')).rows[0].now,closesAt:p.ClosesAt,technicalOpensAt:p.TechnicalOpensAt,financialOpensAt:p.FinancialOpensAt,technicalOpenedAt:p.TechnicalOpenedAt,technicalFinalizedAt:p.TechnicalFinalizedAt,financialOpenedAt:p.FinancialOpenedAt,isEvaluator:evaluator(req.user,p),bids,timeline,nextContractAction:next?.[2]||null,trainingNotice:NOTICE});
};
exports.bidDocument=async(req,res)=>{
  if(!['Technical','Financial'].includes(req.params.category))fail(400,'Choose a technical or financial envelope');
  const p=await publication(db,req.params.id);await scope(req.user,p);
  if(!uuid(req.params.submissionId))fail(404,'Bid not found');
  const bid=(await db.query('SELECT s."SubmissionID",b."TechnicalStatus" FROM "PracticeSubmission" s JOIN "Bid" b ON b."BidID"=s."BidID" WHERE s."PublicationID"=$1 AND s."SubmissionID"=$2',[p.PublicationID,req.params.submissionId])).rows[0];
  if(!bid)fail(404,'Bid not found');
  const financial=req.params.category==='Financial';
  if(financial?(!financialReader(req.user,p)||!['Qualified','Eligible'].includes(bid.TechnicalStatus)):(!p.TechnicalOpenedAt||!evaluator(req.user,p)))fail(403,'This bid envelope is sealed for your role and this stage');
  const documents=(await db.query(`SELECT d."DocumentID",d."Category",d."MediaType",d."Sha256" FROM "PracticeSubmissionDocument" sd JOIN "PracticeDocument" d ON d."DocumentID"=sd."DocumentID"
    WHERE sd."SubmissionID"=$1 AND ${financial?"d.\"Category\"='Financial'":"d.\"Category\" IN ('Technical','EMD','Declaration')"}`,[bid.SubmissionID])).rows;
  if(!req.params.documentId)return res.json(documents);
  if(!uuid(req.params.documentId)||!documents.some(d=>d.DocumentID===req.params.documentId))fail(404,'Document not found');
  const d=(await db.query('SELECT "Bytes","MediaType" FROM "PracticeDocument" WHERE "DocumentID"=$1',[req.params.documentId])).rows[0];
  res.setHeader('Content-Type',d.MediaType);res.setHeader('Content-Disposition','attachment; filename="synthetic-bid-document.'+(d.MediaType==='application/pdf'?'pdf':d.MediaType==='image/png'?'png':'jpg')+'"');res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.send(d.Bytes);
};
exports.assignments=async(req,res)=>{
  const rows=(await db.query(`SELECT p."PublicationID" AS id,p."Snapshot",t."Status" AS status FROM "PracticeContractEvent" e JOIN "PracticePublication" p ON p."PublicationID"=e."PublicationID" JOIN "Tender" t ON t."TenderID"=p."TenderID" WHERE e."Stage"='ASSIGN_ENGINEER' AND e."Data"->>'engineerId'=$1`,[String(req.user.UserID)])).rows;
  res.json(rows.map(r=>({id:r.id,...r.Snapshot,status:r.status})));
};
exports.engineers=async(req,res)=>res.json((await db.query(`SELECT u."UserID" AS id,u."Name" AS name FROM "Users" u WHERE u."Designation"='SiteEngineer' AND u."IsActive"=TRUE AND EXISTS (SELECT 1 FROM "Role" r JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" WHERE r."RoleName"='SiteEngineer' AND r."IsActive"=TRUE AND p."PermissionKey"='work.start') ORDER BY 1`)).rows);

exports.action=async(req,res)=>{
  const action=req.params.action;
  const result=await transaction(async c=>{
    const p=await publication(c,req.params.id,true);await scope(req.user,p,c);
    const actor=(await c.query(`SELECT u."UserID",u."Designation",u."IsActive",ARRAY(SELECT perm."PermissionKey" FROM "Role" r JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID" JOIN "Permission" perm ON perm."PermissionID"=rp."PermissionID" WHERE r."RoleName"=u."Designation" AND r."IsActive"=TRUE) AS "Permissions" FROM "Users" u WHERE u."UserID"=$1 FOR SHARE`,[req.user.UserID])).rows[0];
    if(!actor?.IsActive)fail(403,'The staff account is inactive');
    req.user={...req.user,...actor};
    if(!has(req.user,permission[action]))fail(403,'Missing existing workflow permission');
    const now=(await c.query('SELECT clock_timestamp() AS now')).rows[0].now;
    const bidderRows=async()=> (await c.query('SELECT s."SubmissionID",b.* FROM "PracticeSubmission" s JOIN "Bid" b ON b."BidID"=s."BidID" WHERE s."PublicationID"=$1',[p.PublicationID])).rows;
    let status=p.Status;
    if(['close','technical-opening'].includes(action)){
      if(req.user.Designation!=='TenderOfficer'||p.CurrentOwner!==req.user.UserID)fail(403,'Only the assigned Tender Officer may open or close');
      if(new Date(now)<new Date(p.ClosesAt))fail(409,'The submission deadline has not passed');
      if(action==='close'){if(p.Status!=='Published')fail(409,'Submission is already closed');status='BidsClosed';}
      else {
        if(p.Status!=='BidsClosed'||new Date(now)<new Date(p.TechnicalOpensAt))fail(409,'Close submission and wait for the technical opening time');
        if(!(await bidderRows()).length)fail(422,'No bids: an approved no-bid procedure is required');
        await c.query('UPDATE "PracticePublication" SET "TechnicalOpenedAt"=clock_timestamp(),"TechnicalOpenedBy"=$1 WHERE "PublicationID"=$2',[req.user.UserID,p.PublicationID]);
        await c.query('UPDATE "Bid" SET "OpeningStatus"=\'Opened\',"OpenedAt"=clock_timestamp(),"OpenedBy"=$1 WHERE "BidID" IN (SELECT "BidID" FROM "PracticeSubmission" WHERE "PublicationID"=$2)',[req.user.UserID,p.PublicationID]);status='TechnicalEvaluationPending';
      }
    } else if(['technical-evaluation','technical-finalize','financial-opening','financial-evaluation','identify-l1'].includes(action)) {
      if(!evaluator(req.user,p))fail(403,'Only the configured evaluator may perform this action');
      if(!p.TechnicalOpenedAt)fail(409,'Technical opening is required');
      if(action==='technical-evaluation'){
        if(!['TechnicalEvaluationPending','UnderTechnicalEvaluation'].includes(p.Status))fail(409,'Technical evaluation is closed');
        const results=req.body.results;if(!Array.isArray(results)||!results.length)fail(400,'Technical decisions are required');
        for(const item of results){
          if(!uuid(item.submissionId)||typeof item.qualified!=='boolean'||!String(item.remarks||'').trim())fail(400,'Each decision needs a bid, qualification result and remarks');
          const qualified=item.qualified&&!(Array.isArray(item.checklist)&&item.checklist.some(x=>x.Passed===false));
          const r=await c.query(`UPDATE "Bid" SET "TechnicalStatus"=$1,"TechnicalRemarks"=$2,"TechnicalChecklist"=$3,"TechnicalEvaluatedBy"=$4,"TechnicalEvaluatedAt"=clock_timestamp()
            WHERE "BidID"=(SELECT "BidID" FROM "PracticeSubmission" WHERE "PublicationID"=$5 AND "SubmissionID"=$6) AND "TechnicalStatus"='Pending'`,[qualified?'Qualified':'Disqualified',item.remarks,JSON.stringify(item.checklist||[]),req.user.UserID,p.PublicationID,item.submissionId]);
          if(r.rowCount!==1)fail(409,'Bid is missing or already evaluated');
        }status='UnderTechnicalEvaluation';
      } else if(action==='technical-finalize'){
        const bids=await bidderRows();if(!['TechnicalEvaluationPending','UnderTechnicalEvaluation'].includes(p.Status)||bids.some(b=>b.TechnicalStatus==='Pending'))fail(409,'Complete every technical decision first');
        if(!bids.some(b=>b.TechnicalStatus==='Qualified'))fail(422,'No qualified offers: policy review is required');
        await c.query('UPDATE "PracticePublication" SET "TechnicalFinalizedAt"=clock_timestamp(),"TechnicalFinalizedBy"=$1 WHERE "PublicationID"=$2',[req.user.UserID,p.PublicationID]);status='FinancialEvaluationPending';
      } else if(action==='financial-opening') {
        if(p.Status!=='FinancialEvaluationPending'||!p.TechnicalFinalizedAt||new Date(now)<new Date(p.ClosesAt)||new Date(now)<new Date(p.FinancialOpensAt))fail(409,'Finalize technical qualification and wait for the financial opening time');
        await c.query('UPDATE "PracticePublication" SET "FinancialOpenedAt"=clock_timestamp(),"FinancialOpenedBy"=$1 WHERE "PublicationID"=$2',[req.user.UserID,p.PublicationID]);status='FinancialEvaluation';
      } else if(action==='financial-evaluation'){
        if(p.Status!=='FinancialEvaluation'||!p.FinancialOpenedAt)fail(409,'Authorized financial opening is required');
        if((await bidderRows()).some(b=>b.Rank!==null))fail(409,'Financial ranking has already been recorded');
        const bids=(await c.query(`SELECT b."BidID",b."FinancialBidAmount" FROM "Bid" b JOIN "PracticeSubmission" s ON s."BidID"=b."BidID" WHERE s."PublicationID"=$1 AND b."TechnicalStatus"='Qualified' ORDER BY b."FinancialBidAmount",b."BidID"`,[p.PublicationID])).rows;
        if(!bids.length||bids.some((b,i)=>i>0&&b.FinancialBidAmount===bids[i-1].FinancialBidAmount))fail(422,'No qualified offers or tied prices: an approved decision is required');
        for(let i=0;i<bids.length;i++)await c.query('UPDATE "Bid" SET "Rank"=$1,"FinancialEvaluatedAt"=clock_timestamp(),"FinancialEvaluatedBy"=$2 WHERE "BidID"=$3',[i+1,req.user.UserID,bids[i].BidID]);
      } else {
        if(p.Status!=='FinancialEvaluation'||!p.FinancialOpenedAt)fail(409,'Financial evaluation is required');
        const bids=(await bidderRows()).filter(b=>b.TechnicalStatus==='Qualified').sort((a,b)=>a.Rank-b.Rank);
        if(!bids.length||bids.some(b=>!b.Rank))fail(409,'Rank all qualified offers first');
        await c.query('INSERT INTO "TenderEvaluation" ("TenderID","Methodology","Ranking","SelectedBidID","IdentifiedBy") VALUES ($1,\'L1_LOWEST_BID\',$2,$3,$4)',[p.TenderID,JSON.stringify(bids.map(b=>({BidID:b.BidID,Rank:b.Rank}))),bids[0].BidID,req.user.UserID]);status='L1Identified';
      }
    } else {
      const index=stages.findIndex(s=>s[2]===action),history=await events(c,p.PublicationID);
      if(index<0||history.some(e=>e.Stage===stages[index][0])||history.length!==index)fail(409,'Complete the preceding contract stages; duplicate issuance is not allowed');
      if(index===0&&p.Status!=='L1Identified')fail(409,'Persisted L1 identification is required');
      if(action==='commence'){
        const assigned=history.find(e=>e.Stage==='ASSIGN_ENGINEER');
        if(req.user.Designation!=='SiteEngineer'||assigned?.Data.engineerId!==req.user.UserID)fail(403,'Only the authorized assigned Site Engineer may commence');
      }else if(req.user.Designation!=='DirectorOfAdministration')fail(403,'Only the Director of Administration may issue this contract stage');
      const reference=String(req.body.reference||'').trim();if(!reference||reference.length>200)fail(400,'A document reference of at most 200 characters is required');
      const data={title:p.Snapshot.title,reference,trainingNotice:NOTICE};
      if(action==='award'){
        const winner=(await c.query(`SELECT b.*,a."CompanyName" FROM "TenderEvaluation" e JOIN "Bid" b ON b."BidID"=e."SelectedBidID" JOIN "PracticeSubmission" s ON s."BidID"=b."BidID" JOIN "PracticeAccount" a ON a."AccountID"=s."AccountID" WHERE e."TenderID"=$1 AND b."TechnicalStatus"='Qualified' AND b."Rank"=1`,[p.TenderID])).rows[0];
        if(!winner||!p.FinancialOpenedAt)fail(409,'The qualified persisted L1 is required');
        await c.query('UPDATE "Bid" SET "IsSelected"=("BidID"=$1) WHERE "TenderID"=$2',[winner.BidID,p.TenderID]);
        await c.query('INSERT INTO "Agency" ("EstimateID","TenderID","AgencyName","ContractorName","TenderValue") VALUES ($1,$2,$3,$3,$4)',[p.EstimateID,p.TenderID,winner.CompanyName,winner.FinancialBidAmount]);
        await c.query('UPDATE "Tender" SET "AwardedAt"=clock_timestamp(),"AwardedBy"=$1 WHERE "TenderID"=$2',[req.user.UserID,p.TenderID]);status='WorkAwarded';data.company=winner.CompanyName;
      }else if(action==='work-order'){
        await c.query('UPDATE "Tender" SET "WorkOrderNo"=$1,"WorkOrderIssuedAt"=clock_timestamp(),"WorkOrderIssuedBy"=$2 WHERE "TenderID"=$3',[reference,req.user.UserID,p.TenderID]);
        await c.query('UPDATE "Agency" SET "WorkOrderNo"=$1,"WorkOrderDate"=CURRENT_DATE WHERE "TenderID"=$2',[reference,p.TenderID]);status='WorkOrderIssued';
      }else if(action==='agreement'){
        await c.query('UPDATE "Tender" SET "AgreementNo"=$1,"AgreementExecutedAt"=clock_timestamp(),"AgreementExecutedBy"=$2 WHERE "TenderID"=$3',[reference,req.user.UserID,p.TenderID]);
        await c.query('UPDATE "Agency" SET "AgreementNo"=$1,"AgreementDate"=CURRENT_DATE WHERE "TenderID"=$2',[reference,p.TenderID]);status='AgreementExecuted';
      }else if(action==='assign-engineer'){
        const engineer=Number(req.body.engineerId);
        const valid=(await c.query(`SELECT 1 FROM "Users" u WHERE u."UserID"=$1 AND u."Designation"='SiteEngineer' AND u."IsActive"=TRUE AND EXISTS (SELECT 1 FROM "Role" r JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID" JOIN "Permission" perm ON perm."PermissionID"=rp."PermissionID" WHERE r."RoleName"='SiteEngineer' AND r."IsActive"=TRUE AND perm."PermissionKey"='work.start')`,[engineer])).rows.length;
        if(!valid)fail(400,'Select an active Site Engineer with the existing work.start permission');data.engineerId=engineer;
        await c.query('UPDATE "EstimateHeader" SET "Status"=\'AgencySelected\',"CurrentOwner"=$1 WHERE "EstimateID"=$2',[engineer,p.EstimateID]);
      }else if(action==='commence'){
        const started=await c.query('UPDATE "EstimateHeader" SET "Status"=\'WorkStarted\',"CurrentOwner"=$1 WHERE "EstimateID"=$2 AND "Status"=\'AgencySelected\' AND "CurrentOwner"=$1',[req.user.UserID,p.EstimateID]);
        if(started.rowCount!==1)fail(409,'The agreed work must still be assigned to this Site Engineer before commencement');
        await c.query('UPDATE "Agency" SET "StartDate"=CURRENT_DATE WHERE "TenderID"=$1',[p.TenderID]);
      }
      const stage=stages[index][0];await c.query('INSERT INTO "PracticeContractEvent" ("EventID","PublicationID","Stage","ActorID","Reference","Data","Sha256") VALUES ($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),p.PublicationID,stage,req.user.UserID,reference,JSON.stringify(data),hash(JSON.stringify({stage,reference,data}))]);
    }
    if(status!==p.Status)await c.query('UPDATE "Tender" SET "Status"=$1 WHERE "TenderID"=$2',[status,p.TenderID]);
    await audit(c,'Staff',req.user.UserID,action.toUpperCase().replaceAll('-','_'),p.PublicationID,{status,reference:req.body.reference||undefined});
    return {status,message:'Practice action recorded',trainingNotice:NOTICE};
  });res.json(result);
};
exports.contractDocument=async(req,res)=>{
  const p=await publication(db,req.params.id);await scope(req.user,p);
  const history=await events(db,p.PublicationID),event=history.find(e=>e.Stage===req.params.stage);
  if(!event)fail(404,'Issued document not found');
  if(req.labEngineer&&!history.some(e=>e.Stage==='ASSIGN_ENGINEER'&&e.Data.engineerId===req.user.UserID))fail(403,'Work is not assigned to you');
  const bytes=await practicePDF(stages.find(s=>s[0]===event.Stage)[1],event.Reference,{...event.Data,actorId:event.ActorID,issuedAt:event.OccurredAt.toISOString()});
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="LAB-${event.Stage}.pdf"`);res.send(bytes);
};

exports.billPDF=async(req,res)=>{
  if(!/^\d+$/.test(req.params.id))fail(400,'Invalid bill');
  const b=(await db.query(`SELECT b.*,p."PublicationID",t."EstimateID",eh."NameOfWork" FROM "Billing" b JOIN "Tender" t ON t."EstimateID"=b."EstimateID" AND t."ProcurementChannel"='PRACTICE' JOIN "PracticePublication" p ON p."TenderID"=t."TenderID" JOIN "EstimateHeader" eh ON eh."EstimateID"=b."EstimateID" WHERE b."BillID"=$1`,[req.params.id])).rows[0];
  if(!b)fail(404,'Bill not found');await scope(req.user,b);
  if(!['BillingOfficer','SiteEngineer'].includes(req.user.Designation))fail(403,'Existing bill preparation authority required');
  if(req.user.Designation==='SiteEngineer'&&!(await events(db,b.PublicationID)).some(e=>e.Stage==='ASSIGN_ENGINEER'&&e.Data.engineerId===req.user.UserID))fail(403,'Work is not assigned to you');
  const items=(await db.query('SELECT * FROM "BillItems" WHERE "BillID"=$1 ORDER BY "BillItemID"',[b.BillID])).rows;
  const data={work:b.NameOfWork,billType:b.BillType,status:b.Status,billAmountINR:b.BillAmount,gstINR:b.GST,netAmountINR:b.NetAmount,generatedFrom:'Persisted bill and measured items - not an approval or payment instrument'};
  items.forEach((item,i)=>{data['measuredItem'+(i+1)]=`${item.Description||item.ItemName||item.ItemCode} | ${item.CurrentQty} ${item.Unit} x INR ${item.Rate} = INR ${item.Amount}`;});
  const bytes=await practicePDF('Unofficial Practice Bill',b.BillNo||'LAB-BILL-'+b.BillID,data);
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="UNOFFICIAL-LAB-BILL-${b.BillID}.pdf"`);res.send(bytes);
};
