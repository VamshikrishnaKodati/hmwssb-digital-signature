const crypto=require('node:crypto');
const bcrypt=require('bcryptjs');
const L=require('../services/procurementLab');
const {db,hash,fail,uuid,transaction,audit,summary,reviewerScope}=L;

exports.register=async(req,res)=>{
  const {email,password,companyName,organizationId,syntheticOnly}=req.body;
  const address=String(email||'').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.(test|example)$/.test(address) || address.length>200) fail(400,'Use a test email address ending in .test or .example');
  if (typeof password!=='string'||password.length<12||password.length>128) fail(400,'Use a password between 12 and 128 characters');
  if (syntheticOnly!==true||!String(companyName||'').trim()||String(companyName).length>150) fail(400,'A company name and test-data acknowledgement are required');
  if (!(await db.query('SELECT 1 FROM "PracticeReviewerScope" WHERE "RegionID"=$1 LIMIT 1',[Number(organizationId)||0])).rows.length) fail(400,'Choose a configured organization');
  const passwordHash=await bcrypt.hash(password,12),token=crypto.randomBytes(32).toString('hex'),id=crypto.randomUUID();
  await transaction(async c=>{
    await c.query(`INSERT INTO "PracticeAccount" ("AccountID","Email","PasswordHash","CompanyName","RegionID","VerificationHash","VerificationExpiresAt")
      VALUES ($1,$2,$3,$4,$5,$6,clock_timestamp()+interval '30 minutes') ON CONFLICT ("Email") DO NOTHING`,[id,address,passwordHash,companyName.trim(),organizationId,hash(token)]);
    const created=(await c.query('SELECT "AccountID" FROM "PracticeAccount" WHERE "AccountID"=$1',[id])).rows.length;
    if (created) { L.testMail(address,token); await audit(c,'Contractor',id,'ACCOUNT_REGISTERED',id); }
  });
  res.status(202).json({message:'If this address is new, a verification link is available in the local test mailbox. No external email was sent.'});
};
exports.verify=async(req,res)=>{
  const token=String(req.body.token||'');if(!/^[a-f0-9]{64}$/.test(token))fail(400,'Invalid verification link');
  await transaction(async c=>{
    const a=(await c.query(`UPDATE "PracticeAccount" SET "VerifiedAt"=clock_timestamp(),"VerificationHash"=NULL,"VerificationExpiresAt"=NULL
      WHERE "VerificationHash"=$1 AND "VerificationExpiresAt">clock_timestamp() AND "IsActive"=TRUE RETURNING "AccountID"`,[hash(token)])).rows[0];
    if(!a)fail(400,'Verification link has expired or was already used');
    await audit(c,'Contractor',a.AccountID,'EMAIL_VERIFIED',a.AccountID);
  });res.json({message:'Test email verified. Sign in to submit your registration for review.'});
};
exports.login=async(req,res)=>{
  const a=(await db.query('SELECT * FROM "PracticeAccount" WHERE "Email"=$1',[String(req.body.email||'').trim().toLowerCase()])).rows[0];
  if(!a||!a.IsActive||!(await bcrypt.compare(String(req.body.password||'').slice(0,129),a.PasswordHash)))fail(401,'Invalid contractor sign-in');
  const token='lab_'+crypto.randomBytes(32).toString('hex'),csrf=crypto.randomBytes(32).toString('hex');
  await db.query('INSERT INTO "PracticeSession" ("TokenHash","AccountID","CsrfHash","ExpiresAt") VALUES ($1,$2,$3,clock_timestamp()+interval \'8 hours\')',[hash(token),a.AccountID,hash(csrf)]);
  res.setHeader('Set-Cookie',L.cookie(token));res.json({account:summary(a),csrfToken:csrf});
};
exports.me=async(req,res)=>res.json(summary(req.contractor));
exports.ownRegistration=async(req,res)=>{
  const reviews=(await db.query('SELECT "Version","Decision","Remarks","ReviewerID","CreatedAt" FROM "PracticeRegistrationReview" WHERE "AccountID"=$1 ORDER BY "ReviewID"',[req.contractor.AccountID])).rows;
  res.json({account:summary(req.contractor),reviews});
};
exports.logout=async(req,res)=>{
  await db.query('DELETE FROM "PracticeSession" WHERE "TokenHash"=$1',[req.labTokenHash]);
  res.setHeader('Set-Cookie',L.cookie('').replace('Max-Age=28800','Max-Age=0'));res.json({message:'Signed out'});
};
exports.profile=async(req,res)=>{
  const a=await transaction(async c=>{
    const a=(await c.query('SELECT * FROM "PracticeAccount" WHERE "AccountID"=$1 FOR UPDATE',[req.contractor.AccountID])).rows[0];
    if(!['Draft','ChangesRequested'].includes(a.Decision)||Number(req.body.expectedVersion)!==a.Version)fail(409,'Profile is locked or its version changed');
    const name=String(req.body.companyName||'').trim();if(!name||name.length>150)fail(400,'A company name is required');
    const result=(await c.query('UPDATE "PracticeAccount" SET "CompanyName"=$1,"Version"="Version"+1 WHERE "AccountID"=$2 RETURNING *',[name,a.AccountID])).rows[0];
    await audit(c,'Contractor',a.AccountID,'PROFILE_CORRECTED',a.AccountID,{version:result.Version});return result;
  });res.json(summary(a));
};
exports.submitRegistration=async(req,res)=>{
  const a=await transaction(async c=>{
    const a=(await c.query('SELECT * FROM "PracticeAccount" WHERE "AccountID"=$1 FOR UPDATE',[req.contractor.AccountID])).rows[0];
    if(!a.IsActive||!a.VerifiedAt)fail(403,'Verify your test email before submitting registration');
    if(!['Draft','ChangesRequested'].includes(a.Decision)||Number(req.body.expectedVersion)!==a.Version)fail(409,'Registration is locked or its version changed');
    if(!(await c.query('SELECT 1 FROM "PracticeDocument" WHERE "AccountID"=$1 AND "Category"=\'Registration\' LIMIT 1',[a.AccountID])).rows.length)fail(422,'Upload at least one synthetic registration document');
    const result=(await c.query('UPDATE "PracticeAccount" SET "Decision"=\'Submitted\',"SubmittedAt"=clock_timestamp(),"Version"="Version"+1 WHERE "AccountID"=$1 RETURNING *',[a.AccountID])).rows[0];
    await audit(c,'Contractor',a.AccountID,'REGISTRATION_SUBMITTED',a.AccountID,{version:result.Version});return result;
  });res.json(summary(a));
};
exports.documents=async(req,res)=>res.json((await db.query('SELECT "DocumentID","Category","MediaType","Sha256",octet_length("Bytes") AS "Size" FROM "PracticeDocument" WHERE "AccountID"=$1 ORDER BY "CreatedAt"',[req.contractor.AccountID])).rows);
exports.upload=async(req,res)=>{
  const bytes=req.body,category=req.query.category,type=req.headers['content-type']?.split(';')[0];
  if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>5242880||!['Registration','Technical','Financial','EMD','Declaration'].includes(category))fail(400,'Choose a category and a document up to 5 MB');
  const matches=(type==='application/pdf'&&bytes.subarray(0,5).toString()==='%PDF-')||(type==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255);
  if(!matches)fail(400,'The file bytes must match a PDF, PNG or JPEG document');
  const id=crypto.randomUUID();
  await transaction(async c=>{
    const current=(await c.query('SELECT "Decision","IsActive" FROM "PracticeAccount" WHERE "AccountID"=$1 FOR UPDATE',[req.contractor.AccountID])).rows[0];
    if(!current?.IsActive)fail(403,'The account is inactive');
    if(category==='Registration'&&!['Draft','ChangesRequested'].includes(current.Decision))fail(409,'Registration documents are locked while submitted or decided');
    await c.query('INSERT INTO "PracticeDocument" ("DocumentID","AccountID","Category","MediaType","Bytes","Sha256") VALUES ($1,$2,$3,$4,$5,$6)',[id,req.contractor.AccountID,category,type,bytes,hash(bytes)]);
  });
  res.status(201).json({documentId:id,category,mediaType:type,sha256:hash(bytes),size:bytes.length,validation:'Type and size checked; no malware-scan or legal certification claim'});
};
function sendDocument(res,d){res.setHeader('Content-Type',d.MediaType);res.setHeader('Content-Disposition',`attachment; filename="synthetic-document.${d.MediaType==='application/pdf'?'pdf':d.MediaType==='image/png'?'png':'jpg'}"`);res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.send(d.Bytes);}
exports.document=async(req,res)=>{
  if(!uuid(req.params.documentId))fail(404,'Document not found');
  const d=(await db.query('SELECT * FROM "PracticeDocument" WHERE "DocumentID"=$1 AND "AccountID"=$2',[req.params.documentId,req.contractor.AccountID])).rows[0];
  if(!d)fail(404,'Document not found');sendDocument(res,d);
};
exports.registrations=async(req,res)=>{
  if(req.user.Designation!=='TenderOfficer')fail(403,'Only the authorized Tender Officer may review registrations');
  res.json((await db.query(`SELECT a."AccountID",a."CompanyName",a."RegionID",a."Decision",a."Version",a."SubmittedAt"
  FROM "PracticeAccount" a JOIN "PracticeReviewerScope" s ON s."RegionID"=a."RegionID" AND s."UserID"=$1
  WHERE a."Decision"<>'Draft' ORDER BY a."SubmittedAt" DESC`,[req.user.UserID])).rows);
};
exports.registration=async(req,res)=>{
  if(!uuid(req.params.id))fail(404,'Registration not found');
  const a=(await db.query('SELECT * FROM "PracticeAccount" WHERE "AccountID"=$1',[req.params.id])).rows[0];
  if(!a||!(await reviewerScope(req.user,a.RegionID)))fail(404,'Registration not found');
  const documents=(await db.query('SELECT "DocumentID","MediaType","Sha256" FROM "PracticeDocument" WHERE "AccountID"=$1 AND "Category"=\'Registration\'',[a.AccountID])).rows;
  const reviews=(await db.query('SELECT "ReviewID","Version","Decision","Remarks","ReviewerID","CreatedAt" FROM "PracticeRegistrationReview" WHERE "AccountID"=$1 ORDER BY "ReviewID"',[a.AccountID])).rows;
  res.json({account:summary(a),documents,reviews});
};
exports.reviewDocument=async(req,res)=>{
  if(!uuid(req.params.id)||!uuid(req.params.documentId))fail(404,'Document not found');
  const d=(await db.query(`SELECT d.*,a."RegionID" FROM "PracticeDocument" d JOIN "PracticeAccount" a ON a."AccountID"=d."AccountID"
    WHERE a."AccountID"=$1 AND d."DocumentID"=$2 AND d."Category"='Registration'`,[req.params.id,req.params.documentId])).rows[0];
  if(!d||!(await reviewerScope(req.user,d.RegionID)))fail(404,'Document not found');sendDocument(res,d);
};
exports.review=async(req,res)=>{
  if(!uuid(req.params.id))fail(404,'Registration not found');
  const {decision,remarks,expectedVersion}=req.body;
  if(!['Approved','Rejected','ChangesRequested'].includes(decision)||!String(remarks||'').trim()||String(remarks).length>4000)fail(400,'Choose a decision and supply mandatory review remarks');
  const result=await transaction(async c=>{
    const a=(await c.query('SELECT * FROM "PracticeAccount" WHERE "AccountID"=$1 FOR UPDATE',[req.params.id])).rows[0];
    if(!a||!(await reviewerScope(req.user,a.RegionID,c)))fail(403,'Registration is outside your review scope');
    const reviewer=(await c.query('SELECT "Email" FROM "Users" WHERE "UserID"=$1',[req.user.UserID])).rows[0];
    if(reviewer?.Email?.trim().toLowerCase()===a.Email.trim().toLowerCase())fail(403,'You cannot review your own contractor registration');
    if(a.Decision!=='Submitted'||a.Version!==Number(expectedVersion))fail(409,'Registration has already been decided or changed');
    if(!a.VerifiedAt||!a.IsActive)fail(409,'The account is not active and verified');
    const evidence=(await c.query('SELECT "DocumentID","Sha256" FROM "PracticeDocument" WHERE "AccountID"=$1 AND "Category"=\'Registration\'',[a.AccountID])).rows;
    await c.query('INSERT INTO "PracticeRegistrationReview" ("AccountID","Version","Decision","Remarks","Snapshot","ReviewerID") VALUES ($1,$2,$3,$4,$5,$6)',[a.AccountID,a.Version,decision,remarks.trim(),JSON.stringify({companyName:a.CompanyName,organizationId:a.RegionID,documents:evidence}),req.user.UserID]);
    let contractorId=a.ContractorID;
    if(decision==='Approved'&&!contractorId) contractorId=(await c.query('INSERT INTO "Contractor" ("ContractorName","Email") VALUES ($1,$2) RETURNING "ContractorID"',[a.CompanyName,a.Email])).rows[0].ContractorID;
    const updated=(await c.query('UPDATE "PracticeAccount" SET "Decision"=$1,"ContractorID"=$2 WHERE "AccountID"=$3 RETURNING *',[decision,contractorId,a.AccountID])).rows[0];
    await audit(c,'Staff',req.user.UserID,'REGISTRATION_'+decision.toUpperCase(),a.AccountID,{version:a.Version,remarks:remarks.trim()});return updated;
  });res.json(summary(result));
};
