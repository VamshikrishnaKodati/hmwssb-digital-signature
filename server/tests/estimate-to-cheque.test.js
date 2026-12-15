const {describe,it,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const enabled=/^hmwssb_procurement_lab_test_\d+$/.test(process.env.HMWSSB_ISOLATED_TEST_DB||'');

describe('Estimate preparation through recorded cheque issuance',{skip:!enabled},()=>{
  const db=require('../config/db'),{journey,client}=require('./practice-journey.cjs');
  let server,base,j,p,bill,finance,policy;
  const evidence={syntheticOnly:true,actualApiTransitions:true,stages:[],checks:[]};
  function save(){const dir=process.env.HMWSSB_JOURNEY_EVIDENCE_DIR;if(dir){fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'estimate-to-cheque.json'),JSON.stringify(evidence,null,2));}}
  const record=(name,result)=>{evidence.checks.push({name,...result});save();};
  before(async()=>{
    policy=(await db.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows;
    server=require('../app').listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+server.address().port;
    j=await journey(base);
    for(const name of ['finance_clerk','finance_manager','finance_head']){const login=await j.publicClient.ok('POST','/auth/login',{username:name,password:'password123'});j.staff[name]=client(base,login.token);j.staff[name].user=login.user;}
  });
  after(async()=>{
    save();
    if(policy)await db.query(`DELETE FROM "RolePermission" rp USING "Role" r,"Permission" p WHERE rp."RoleID"=r."RoleID" AND rp."PermissionID"=p."PermissionID" AND r."RoleName"='TenderOfficer' AND p."PermissionKey"='contractor.review' AND NOT (rp."RoleID"::text||':'||rp."PermissionID"::text=ANY($1::text[]))`,[policy.map(r=>r.RoleID+':'+r.PermissionID)]);
    if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await db.pool.end();
  });
  const step=async(actor,route,body)=>{
    const result=await j.staff[actor].ok('POST',route,body);
    evidence.stages.push({actor,route,status:result.Status||result.bill?.Status,financeId:result.FinanceID});save();return result;
  };
  async function fixtureBill(){return (await db.query(`INSERT INTO "Billing" ("EstimateID","BillNo","BillType","BillAmount","GST","NetAmount","Status","CurrentStep") VALUES ($1,$2,'Final',$3,0,$3,'SubmittedToFinance','WithFinance') RETURNING *`,[p.eid,'LAB-ADVERSARIAL-'+crypto.randomUUID(),bill.billAmount])).rows[0];}
  async function approvedFixture(){const b=await fixtureBill(),f=await j.staff.finance_clerk.ok('POST','/finance/inward',{BillID:b.BillID,InwardNumber:'LAB-IN-'+b.BillID});await j.staff.finance_clerk.ok('POST',`/finance/${f.FinanceID}/verify`,{});await j.staff.finance_manager.ok('POST',`/finance/${f.FinanceID}/recommend`,{});await j.staff.finance_head.ok('POST',`/finance/${f.FinanceID}/approve`,{});return f;}
  async function concurrentWhileLocked(table,idColumn,id,requests){
    const lock=await db.getClient();await lock.query('BEGIN');await lock.query(`SELECT 1 FROM "${table}" WHERE "${idColumn}"=$1 FOR UPDATE`,[id]);
    try{const pending=Promise.all(requests.map(fn=>fn()));
      for(let n=0;n<50;n++){const waits=Number((await db.query(`SELECT count(*) AS n FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND wait_event_type='Lock'`)).rows[0].n);if(waits>=2)break;await new Promise(resolve=>setTimeout(resolve,40));}
      await lock.query('COMMIT');return await pending;
    }finally{await lock.query('ROLLBACK').catch(()=>{});lock.release();}
  }
  it('prepares and approves an estimate, sanctions it, procures work, measures it and forwards the checked bill',async()=>{
    const draft=await j.draft('End-to-end waterworks cheque acceptance');const company=await j.register('Waterworks acceptance contractor');await company.approve();const offer=await j.prepareOffer(company);
    p=await j.publish(draft,1800);const bid=await j.bid(company,p,offer);assert.equal(bid.status,201);
    await j.waitClosed(p);for(const action of ['close','technical-opening'])await j.action(p,action);
    await j.action(p,'technical-evaluation',{results:[{submissionId:bid.data.submissionId,qualified:true,remarks:'Synthetic technical evidence reviewed'}]});
    for(const action of ['technical-finalize','financial-opening','financial-evaluation','identify-l1'])await j.action(p,action);
    bill=await j.finish(p);assert.equal(bill.status,'SubmittedToFinance');
    evidence.estimateId=p.eid;evidence.estimateNumber=p.est.EstimateNo;evidence.publicationId=p.id;evidence.bill=bill;
    evidence.estimateHistory=(await db.query('SELECT w."Action",w."Version",w."OTPVerified",u."Designation" AS actorRole FROM "Workflow" w LEFT JOIN "Users" u ON u."UserID"=w."FromUserID" WHERE w."EstimateID"=$1 ORDER BY w."WorkflowID"',[p.eid])).rows;
    evidence.contractEvents=(await db.query('SELECT "Stage","ActorID","OccurredAt" FROM "PracticeContractEvent" WHERE "PublicationID"=$1 ORDER BY "OccurredAt"',[p.id])).rows;
    save();
  });
  it('records finance inward through cheque, reconciles the single payment and records actor history',async()=>{
    finance=await step('finance_clerk','/finance/inward',{BillID:bill.billId,InwardNumber:'LAB-INWARD-'+bill.billId,Remarks:'Synthetic acceptance only'});
    assert.equal(Number(finance.Amount),bill.billAmount);
    assert.equal((await j.staff.finance_head.request('POST',`/finance/${finance.FinanceID}/approve`,{})).status,409);
    await step('finance_clerk',`/finance/${finance.FinanceID}/verify`,{});
    await step('finance_manager',`/finance/${finance.FinanceID}/recommend`,{});
    await step('finance_head',`/finance/${finance.FinanceID}/approve`,{});
    const number='LAB-NONPAYABLE-'+finance.FinanceID;
    const cheque=await step('finance_head',`/finance/${finance.FinanceID}/cheque`,{ChequeNumber:number,ChequeDate:'2026-12-08',Remarks:'Non-payable demonstration cheque; no bank instruction'});
    assert.equal(cheque.Status,'ChequeIssued');
    const payments=(await db.query('SELECT "PaymentAmount","PaymentMode","TransactionRef" FROM "BillingPayments" WHERE "BillID"=$1',[bill.billId])).rows;
    assert.equal(payments.length,1);assert.equal(Number(payments[0].PaymentAmount),bill.billAmount);assert.equal(payments[0].TransactionRef,number);
    const b=(await db.query('SELECT "Status","NetAmount","ApprovedAmount" FROM "Billing" WHERE "BillID"=$1',[bill.billId])).rows[0];assert.equal(b.Status,'Paid');assert.equal(Number(b.ApprovedAmount),bill.billAmount);
    evidence.financeId=finance.FinanceID;evidence.finalFinanceStatus=cheque.Status;evidence.billing=b;evidence.payments=payments;
    evidence.financeAudit=(await db.query(`SELECT a."Action",a."Remarks",a."UserID",a."CreatedDate",u."Designation" AS "actorRole" FROM "AuditLog" a LEFT JOIN "Users" u ON u."UserID"=a."UserID" WHERE a."EstimateID"=$1 AND a."Action" IN ('FinanceInward','FinanceVerified','FinanceRecommended','FinanceApproved','ChequeIssued') ORDER BY a."AuditID"`,[p.eid])).rows;
    assert.deepEqual(evidence.financeAudit.map(a=>a.Action),['FinanceInward','FinanceVerified','FinanceRecommended','FinanceApproved','ChequeIssued']);save();
  });
  it('allows only one concurrent inward for the same bill',async()=>{
    const b=await fixtureBill();const responses=await concurrentWhileLocked('Billing','BillID',b.BillID,[1,2].map(i=>()=>j.staff.finance_clerk.request('POST','/finance/inward',{BillID:b.BillID,InwardNumber:'LAB-RACE-'+i})));
    const count=Number((await db.query('SELECT count(*) AS n FROM "FinanceWorkflow" WHERE "BillID"=$1',[b.BillID])).rows[0].n);
    record('concurrent inward',{statuses:responses.map(r=>r.status),records:count});assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);assert.equal(count,1);
  });
  it('allows only one concurrent cheque and one payment',async()=>{
    const f=await approvedFixture();const responses=await concurrentWhileLocked('FinanceWorkflow','FinanceID',f.FinanceID,[1,2].map(i=>()=>j.staff.finance_head.request('POST',`/finance/${f.FinanceID}/cheque`,{ChequeNumber:'LAB-CONCURRENT-'+i})));
    const count=Number((await db.query('SELECT count(*) AS n FROM "BillingPayments" WHERE "BillID"=$1',[f.BillID])).rows[0].n);
    record('concurrent cheque',{statuses:responses.map(r=>r.status),payments:count});assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal(count,1);
  });
  it('rolls back cheque status and audit if payment insertion fails',async()=>{
    const f=await approvedFixture();
    await db.query(`CREATE FUNCTION acceptance_reject_payment() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."TransactionRef"='LAB-ROLLBACK' THEN RAISE EXCEPTION 'Injected acceptance payment failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER acceptance_reject_payment BEFORE INSERT ON "BillingPayments" FOR EACH ROW EXECUTE FUNCTION acceptance_reject_payment()`);
    let response;try{response=await j.staff.finance_head.request('POST',`/finance/${f.FinanceID}/cheque`,{ChequeNumber:'LAB-ROLLBACK'});}finally{await db.query('DROP TRIGGER acceptance_reject_payment ON "BillingPayments"; DROP FUNCTION acceptance_reject_payment()');}
    const status=(await db.query('SELECT "Status" FROM "FinanceWorkflow" WHERE "FinanceID"=$1',[f.FinanceID])).rows[0].Status;
    record('payment failure rollback',{httpStatus:response.status,financeStatus:status});assert.equal(response.status,500);assert.equal(status,'Approved');
    assert.equal(Number((await db.query('SELECT count(*) AS n FROM "BillingPayments" WHERE "BillID"=$1',[f.BillID])).rows[0].n),0);
  });
  it('rejects malformed cheque references and impossible dates before writing',async()=>{
    const f=await approvedFixture();
    for(const body of [{ChequeNumber:'   '},{ChequeNumber:'LAB-INVALID-DATE',ChequeDate:'2026-02-30'}]){const r=await j.staff.finance_head.request('POST',`/finance/${f.FinanceID}/cheque`,body);record('cheque validation',{body,httpStatus:r.status});assert.equal(r.status,400);}
  });
  it('enforces current finance-role access for every staff role and keeps OTP history truthful',async()=>{
    const jwt=require('jsonwebtoken');const actors=(await db.query(`SELECT DISTINCT ON ("Designation") "UserID","Designation" FROM "Users" WHERE "IsActive"=TRUE ORDER BY "Designation","UserID"`)).rows;
    for(const actor of actors){const c=client(base,jwt.sign(actor,process.env.JWT_SECRET,{expiresIn:'5m'}));const read=await c.request('GET','/finance');const allowed=['FinanceClerk','FinanceManager','FinanceHead'].includes(actor.Designation);assert.equal(read.status,allowed?200:403,actor.Designation);}
    assert.equal((await j.publicClient.request('GET','/finance')).status,401);
    const actions=(await db.query(`SELECT "Action","OTPVerified" FROM "Workflow" WHERE "EstimateID"=$1 AND "Action" IN ('FinanceInward','FinanceRecommended','FinanceApproved','ChequeIssued')`,[p.eid])).rows;
    assert.ok(actions.length>=4);assert.ok(actions.every(a=>a.OTPVerified===false));
    record('current role perimeter',{staffRoles:actors.length,unauthenticated:401,otpClaim:false});
  });
  it('rejects revoked grants, inactive roles and forged finance role claims',async()=>{
    const jwt=require('jsonwebtoken');
    const forged=client(base,jwt.sign({...j.staff.manager.user,Designation:'FinanceHead'},process.env.JWT_SECRET,{expiresIn:'5m'}));
    assert.equal((await forged.request('GET','/finance')).status,403);
    const link=(await db.query(`SELECT rp.* FROM "RolePermission" rp JOIN "Role" r ON r."RoleID"=rp."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" WHERE r."RoleName"='FinanceHead' AND p."PermissionKey"='finance.cheque'`)).rows[0];
    try{await db.query('DELETE FROM "RolePermission" WHERE "RoleID"=$1 AND "PermissionID"=$2',[link.RoleID,link.PermissionID]);assert.equal((await j.staff.finance_head.request('POST',`/finance/${finance.FinanceID}/cheque`,{ChequeNumber:'LAB-REVOKED'})).status,403);}
    finally{await db.query('INSERT INTO "RolePermission" ("RoleID","PermissionID") VALUES ($1,$2) ON CONFLICT DO NOTHING',[link.RoleID,link.PermissionID]);}
    try{await db.query('UPDATE "Role" SET "IsActive"=FALSE WHERE "RoleName"=\'FinanceHead\'');assert.equal((await j.staff.finance_head.request('GET','/finance')).status,403);}
    finally{await db.query('UPDATE "Role" SET "IsActive"=TRUE WHERE "RoleName"=\'FinanceHead\'');}
    record('revocation and inactive role',{revokedAction:403,inactiveRoleRead:403,forgedRole:403});
  });
});
