const crypto=require('node:crypto');
const L=require('../services/procurementLab');
const {db,fail,uuid,hash,transaction,audit,publication,receipt}=L;

exports.submit=async(req,res)=>{
  const body=req.body,key=String(req.headers['idempotency-key']||'');
  if(!/^[a-zA-Z0-9_-]{8,100}$/.test(key))fail(400,'Supply an Idempotency-Key between 8 and 100 characters');
  const allowed=['publicationVersion','technicalDocumentIds','financialDocumentIds','declarationDocumentIds','emdDeclaration','financialOffer','acknowledgedPublication'];
  if(Object.keys(body).some(k=>!allowed.includes(k)))fail(400,'Unknown or server-controlled bid fields are not allowed');
  const amount=body.financialOffer?.amount;
  if(body.financialOffer?.currency!=='INR'||typeof amount!=='string'||!/^\d{1,12}(\.\d{1,2})?$/.test(amount)||Number(amount)<=0)fail(400,'Use a finite positive INR amount with at most two decimals');
  if(body.acknowledgedPublication!==true||body.emdDeclaration?.mode!=='SIMULATED'||body.emdDeclaration?.acknowledged!==true)fail(400,'Acknowledge the publication and simulated EMD declaration');
  const groups=[['Technical',body.technicalDocumentIds],['Financial',body.financialDocumentIds],['Declaration',body.declarationDocumentIds||[]]];
  if(groups.some(([type,ids])=>!Array.isArray(ids)||ids.length>20||ids.some(id=>!uuid(id)))||!body.technicalDocumentIds.length||!body.financialDocumentIds.length)fail(400,'Select owned technical and financial synthetic documents');
  const ids=groups.flatMap(g=>g[1]);if(new Set(ids).size!==ids.length)fail(400,'A document cannot be assigned to two envelopes');
  const digest=hash(JSON.stringify({publicationId:req.params.id,publicationVersion:Number(body.publicationVersion),amount,groups,simulatedEMD:true}));
  const result=await transaction(async c=>{
    const p=await publication(c,req.params.id,true);
    const account=(await c.query('SELECT * FROM "PracticeAccount" WHERE "AccountID"=$1 FOR UPDATE',[req.contractor.AccountID])).rows[0];
    if(!account.IsActive||!account.VerifiedAt||account.Decision!=='Approved'||!account.ContractorID)fail(403,'Verified email and approved contractor registration are required');
    if(account.RegionID!==p.RegionID)fail(403,'This tender is outside your approved organization');
    const prior=(await c.query('SELECT * FROM "PracticeSubmission" WHERE "AccountID"=$1 AND "IdempotencyKey"=$2',[account.AccountID,key])).rows[0];
    if(prior){if(prior.RequestHash!==digest)fail(409,'Idempotency key was used for different content');return {replay:true,receipt:receipt(prior)};}
    const now=(await c.query('SELECT clock_timestamp() AS now')).rows[0].now;
    if(p.Status!=='Published'||new Date(now)<new Date(p.OpensAt)||new Date(now)>=new Date(p.ClosesAt))fail(409,'The submission window is not open');
    if(Number(body.publicationVersion)!==p.Version)fail(409,'The publication version changed. Review it before submitting');
    if((await c.query('SELECT 1 FROM "PracticeSubmission" WHERE "AccountID"=$1 AND "PublicationID"=$2',[account.AccountID,p.PublicationID])).rows.length)fail(409,'One accepted bid per contractor and tender is allowed');
    const documents=(await c.query('SELECT "DocumentID","Category","Sha256" FROM "PracticeDocument" WHERE "AccountID"=$1 AND "DocumentID"=ANY($2::uuid[])',[account.AccountID,ids])).rows;
    if(documents.length!==ids.length||groups.some(([category,list])=>list.some(id=>!documents.some(d=>d.DocumentID===id&&d.Category===category))))fail(403,'Every attachment must be owned by you and match its envelope');
    const bid=(await c.query(`INSERT INTO "Bid" ("TenderID","ContractorID","FinancialBidAmount","EMD","SubmissionReference","SubmittedAt","Declarations")
      VALUES ($1,$2,$3,0,$4,$5,'SIMULATED EMD ONLY') RETURNING "BidID"`,[p.TenderID,account.ContractorID,amount,'LAB-SB-'+crypto.randomUUID(),now])).rows[0];
    const submissionId=crypto.randomUUID(),receiptId=crypto.randomUUID();
    const manifest=documents.map(d=>({documentId:d.DocumentID,category:d.Category,sha256:d.Sha256})).sort((a,b)=>a.documentId.localeCompare(b.documentId));
    const s=(await c.query(`INSERT INTO "PracticeSubmission" ("SubmissionID","BidID","AccountID","PublicationID","Version","IdempotencyKey","RequestHash","AcceptedAt","ReceiptID","Manifest")
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,[submissionId,bid.BidID,account.AccountID,p.PublicationID,p.Version,key,digest,now,receiptId,JSON.stringify(manifest)])).rows[0];
    for(const d of documents)await c.query('INSERT INTO "PracticeSubmissionDocument" ("SubmissionID","DocumentID") VALUES ($1,$2)',[submissionId,d.DocumentID]);
    await audit(c,'Contractor',account.AccountID,'BID_ACCEPTED',p.PublicationID,{submissionId,receiptId,version:p.Version,acceptedAt:now});
    return {replay:false,receipt:receipt(s)};
  });res.status(result.replay?200:201).json(result.receipt);
};
exports.list=async(req,res)=>res.json((await db.query('SELECT s.*,p."Snapshot" FROM "PracticeSubmission" s JOIN "PracticePublication" p ON p."PublicationID"=s."PublicationID" WHERE s."AccountID"=$1 ORDER BY s."AcceptedAt" DESC',[req.contractor.AccountID])).rows.map(s=>({...receipt(s),title:s.Snapshot.title})));
exports.receipt=async(req,res)=>{
  if(!uuid(req.params.id))fail(404,'Receipt not found');
  const s=(await db.query('SELECT * FROM "PracticeSubmission" WHERE "SubmissionID"=$1 AND "AccountID"=$2',[req.params.id,req.contractor.AccountID])).rows[0];
  if(!s)fail(404,'Receipt not found');res.json(receipt(s));
};
