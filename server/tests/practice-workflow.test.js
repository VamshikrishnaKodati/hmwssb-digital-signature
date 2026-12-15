const {describe,it,before,after}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const enabled=/^hmwssb_procurement_lab_test_\d+$/.test(process.env.HMWSSB_ISOLATED_TEST_DB||'');

describe('Public practice procurement: estimate through generated bill',{skip:!enabled},()=>{
  const db=require('../config/db'),{journey,client}=require('./practice-journey.cjs');
  let server,base,j,p,alpha,beta,offerA,offerB,bidA,bidB,baseline;
  before(async()=>{
    server=require('../app').listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+server.address().port;
    baseline=(await db.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows;
    j=await journey(base);
  });
  after(async()=>{
    if(baseline){await db.query(`DELETE FROM "RolePermission" rp USING "Role" r,"Permission" p WHERE rp."RoleID"=r."RoleID" AND rp."PermissionID"=p."PermissionID" AND r."RoleName"='TenderOfficer' AND p."PermissionKey"='contractor.review' AND NOT (rp."RoleID"::text||':'||rp."PermissionID"::text=ANY($1::text[]))`,[baseline.map(r=>r.RoleID+':'+r.PermissionID)]);assert.deepEqual((await db.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows,baseline);}
    if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await db.pool.end();
  });
  it('prepares the estimate through every real approval and sanction before publication',async()=>{
    const d=await j.draft();
    const row=(await db.query('SELECT "Status","FCNID","AdminSanctionID","TSID" FROM "EstimateHeader" WHERE "EstimateID"=$1',[d.eid])).rows[0];
    assert.equal(row.Status,'TSApproved');assert.ok(row.FCNID&&row.AdminSanctionID&&row.TSID);
    alpha=await j.register('Fictional Qualified Practice Company');beta=await j.register('Fictional Disqualified Practice Company');
    offerA=await j.prepareOffer(alpha);offerB=await j.prepareOffer(beta,'12345.67');
    p=await j.publish(d,3000);assert.equal(p.state,'open');
  });
  it('reconciles public filters, empty pages and totals against actual publication records',async()=>{
    const all=await j.publicClient.ok('GET','/public/tenders');
    const count=Number((await db.query(`SELECT count(*) AS n FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID" WHERE t."ProcurementChannel"='PRACTICE'`)).rows[0].n);
    assert.equal(all.total,count);
    const filtered=await j.publicClient.ok('GET','/public/tenders?search='+encodeURIComponent(p.reference));
    assert.equal(filtered.total,1);assert.equal(filtered.items[0].publicId,p.id);
    const empty=await j.publicClient.ok('GET','/public/tenders?search='+encodeURIComponent(p.reference)+'&page=2');
    assert.equal(empty.total,1);assert.deepEqual(empty.items,[]);
    const missing=await j.publicClient.ok('GET','/public/tenders?search=missing-'+crypto.randomUUID());
    assert.equal(missing.total,0);assert.deepEqual(missing.items,[]);
    for(const state of ['open','upcoming','closed']) {
      const page=await j.publicClient.ok('GET','/public/tenders?state='+state);
      assert.ok(page.items.every(item=>item.state===state));
      for(const item of page.items)assert.equal(Object.hasOwn(item,'CurrentOwner'),false);
    }
    assert.equal((await j.publicClient.request('GET','/public/tenders?page=9007199254740991')).status,400);
  });
  it('keeps registration review scoped, remarked, versioned and separate from qualification',async()=>{
    const url=`/lab/registrations/${alpha.account.accountId}/decision`;
    assert.equal((await j.staff.director_admin.request('POST',url,{decision:'Approved',remarks:'Not authorized',expectedVersion:alpha.submitted.version})).status,403);
    assert.equal((await j.staff.tender_officer.request('POST',url,{decision:'Approved',remarks:'',expectedVersion:alpha.submitted.version})).status,400);
    assert.equal((await j.bid(alpha,p,offerA)).status,403,'Submitted registration cannot bid');
    const original=(await db.query('SELECT "Email" FROM "Users" WHERE "UserID"=$1',[j.staff.tender_officer.user.UserID])).rows[0].Email;
    await db.query('UPDATE "Users" SET "Email"=$1 WHERE "UserID"=$2',[alpha.email,j.staff.tender_officer.user.UserID]);
    try{assert.equal((await j.staff.tender_officer.request('POST',url,{decision:'Approved',remarks:'Self-review denied',expectedVersion:alpha.submitted.version})).status,403);}
    finally{await db.query('UPDATE "Users" SET "Email"=$1 WHERE "UserID"=$2',[original,j.staff.tender_officer.user.UserID]);}
    await alpha.approve();await beta.approve();
    assert.equal((await alpha.c.ok('GET','/contractor/registration')).reviews.length,1);
    assert.equal((await j.staff.tender_officer.request('POST',url,{decision:'Approved',remarks:'Duplicate',expectedVersion:alpha.submitted.version})).status,409);
    assert.equal((await alpha.c.request('POST','/contractor/documents?category=Registration',Buffer.from('%PDF-synthetic-registration'))).status,409);
    assert.equal((await alpha.c.request('PUT','/contractor/profile',{companyName:'Blocked without CSRF',expectedVersion:alpha.submitted.version},{'X-Lab-CSRF':''})).status,403);
    const documentCount=(await alpha.c.ok('GET','/contractor/documents')).length;
    assert.equal((await alpha.c.request('POST','/contractor/documents?category=Technical',Buffer.alloc(5242881))).status,413);
    assert.equal((await alpha.c.request('POST','/contractor/documents?category=Technical',Buffer.from('not a PDF'))).status,400);
    assert.equal((await alpha.c.ok('GET','/contractor/documents')).length,documentCount,'Invalid uploads persist no evidence');
  });
  it('accepts one committed bid under concurrent retries and rejects competing ownership',async()=>{
    const key=crypto.randomUUID();
    const retries=await Promise.all([j.bid(alpha,p,offerA,key),j.bid(alpha,p,offerA,key)]);
    assert.deepEqual(retries.map(r=>r.status).sort(),[200,201]);bidA=retries[0].data;
    const b=await j.bid(beta,p,offerB);assert.equal(b.status,201);bidB=b.data;
    assert.equal((await beta.c.request('GET','/contractor/bids/'+bidA.submissionId+'/receipt')).status,404);
    assert.equal((await beta.c.request('GET','/contractor/documents/'+offerA.financial)).status,404);
    assert.equal((await alpha.c.request('POST',`/contractor/tenders/${p.id}/bids`,{...offerA.body(p),ContractorID:999},{'Idempotency-Key':crypto.randomUUID()})).status,400);
    const records=(await db.query('SELECT "AcceptedAt" FROM "PracticeSubmission" WHERE "PublicationID"=$1',[p.id])).rows;
    assert.equal(records.length,2);assert.ok(records.every(r=>new Date(r.AcceptedAt)<new Date(p.close)));
  });
  it('public notices and every existing staff role keep both envelopes sealed before opening',async()=>{
    const notice=await j.publicClient.ok('GET','/public/tenders/'+p.id);
    for(const key of ['TenderID','BidID','FinancialBidAmount','PasswordHash','Bytes','FilePath'])assert.equal(key in notice,false,key);
    assert.ok(!JSON.stringify(notice).includes(alpha.email));
    for(const doc of notice.documents){const bytes=await j.publicClient.ok('GET',`/public/tenders/${p.id}/documents/${doc.id}`);assert.ok(bytes.length>100);}
    const users=(await db.query(`SELECT DISTINCT ON ("Designation") "UserID","Designation" FROM "Users" WHERE "IsActive"=TRUE ORDER BY "Designation","UserID"`)).rows;
    const jwt=require('jsonwebtoken');
    for(const user of users){
      const c=client(base,jwt.sign(user,process.env.JWT_SECRET,{expiresIn:'10m'}));
      const r=await c.request('GET','/lab/tenders/'+p.id);
      assert.ok([200,403].includes(r.status),user.Designation);
      if(r.status===200)assert.ok(r.data.bids.every(b=>b.financialAmount===null&&b.rank===null&&b.companyName===null),user.Designation);
      const doc=await c.request('GET',`/lab/tenders/${p.id}/bids/${bidA.submissionId}/documents/Financial/${offerA.financial}`);assert.equal(doc.status,403,user.Designation);
    }
  });
  it('deadline passes before technical opening; technical qualification cannot disclose prices',async()=>{
    await j.waitClosed(p);await j.action(p,'close');await j.action(p,'technical-opening');
    assert.equal((await j.staff.tender_officer.request('POST',`/lab/tenders/${p.id}/actions/financial-opening`,{})).status,409);
    await j.action(p,'technical-evaluation',{results:[{submissionId:bidA.submissionId,qualified:true,remarks:'Synthetic qualification passed'},{submissionId:bidB.submissionId,qualified:false,remarks:'Synthetic qualification failed'}]});
    for(const role of ['tender_officer','director_admin'])assert.ok((await j.staff[role].ok('GET','/lab/tenders/'+p.id)).bids.every(b=>b.financialAmount===null));
    await j.action(p,'technical-finalize');await j.action(p,'financial-opening');
    for(const role of ['tender_officer','director_admin']){
      const detail=await j.staff[role].ok('GET','/lab/tenders/'+p.id);
      assert.equal(detail.bids.find(b=>b.submissionId===bidA.submissionId).financialAmount,'9876.54');
      assert.equal(detail.bids.find(b=>b.submissionId===bidB.submissionId).financialAmount,null);
      assert.equal((await j.staff[role].request('GET',`/lab/tenders/${p.id}/bids/${bidB.submissionId}/documents/Financial/${offerB.financial}`)).status,403);
    }
    await j.action(p,'financial-evaluation');await j.action(p,'identify-l1');
  });
  it('completes mandatory contract stages, measured execution and reconciled bill generation',async()=>{
    const result=await j.finish(p);assert.equal(result.status,'SubmittedToFinance');assert.ok(result.billAmount>0&&result.items===3&&result.pdfBytes>1000);
    const history=(await db.query('SELECT "Stage" FROM "PracticeContractEvent" WHERE "PublicationID"=$1 ORDER BY "OccurredAt"',[p.id])).rows;
    assert.deepEqual(history.map(r=>r.Stage),['AWARD','LOA','WORK_ORDER','AGREEMENT','ASSIGN_ENGINEER','COMMENCE']);
    const dir=process.env.HMWSSB_JOURNEY_EVIDENCE_DIR;if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'estimate-to-bill.json'),JSON.stringify({estimateId:p.eid,publicationId:p.id,...result,syntheticOnly:true,actualApiTransitions:true},null,2));}
  });
  it('preserves receipts, evidence, reviews and the published snapshot as immutable records',async()=>{
    await assert.rejects(db.query('UPDATE "PracticePublication" SET "ClosesAt"="ClosesAt"+interval \'1 day\' WHERE "PublicationID"=$1',[p.id]),{code:'23514'});
    await assert.rejects(db.query('UPDATE "PracticeSubmission" SET "AcceptedAt"=clock_timestamp() WHERE "SubmissionID"=$1',[bidA.submissionId]),{code:'23514'});
    await assert.rejects(db.query('DELETE FROM "PracticeDocument" WHERE "DocumentID"=$1',[offerA.financial]),{code:'23514'});
  });
  it('checks the actual database clock after waiting for transaction locks',async()=>{
    const d=await j.draft('Fictional deadline boundary work'),p2=await j.publish(d,500),lock=await db.getClient();
    await lock.query('BEGIN');await lock.query('SELECT 1 FROM "Tender" WHERE "TenderID"=$1 FOR UPDATE',[d.tender.TenderID]);
    const pending=j.bid(alpha,p2,offerA);
    await j.waitClosed(p2);await lock.query('COMMIT');lock.release();
    assert.equal((await pending).status,409);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM "PracticeSubmission" WHERE "PublicationID"=$1',[p2.id])).rows[0].n,0);
  });
});
