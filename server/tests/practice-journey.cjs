const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const db=require('../config/db');
const {practicePDF}=require('../utils/labDocuments');
const {getLatestOtp}=require('../utils/devOtpLog');

function client(base,token){
  let cookie='',csrf='';
  const request=async(method,route,body,headers={})=>{
    const raw=Buffer.isBuffer(body);
    const response=await fetch(base+'/api'+route,{method,headers:{'Content-Type':raw?'application/pdf':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(cookie?{Cookie:cookie,'X-Lab-CSRF':csrf}:{}),...headers},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)})});
    const type=response.headers.get('content-type')||'';
    const json=type.includes('application/json')?await response.json():null;
    if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
    if(json?.data?.csrfToken)csrf=json.data.csrfToken;
    return {status:response.status,data:json?.data,error:json?.error?.message,bytes:json?null:Buffer.from(await response.arrayBuffer())};
  };
  const ok=async(method,route,body,headers)=>{const r=await request(method,route,body,headers);assert.ok(r.status>=200&&r.status<300,`${method} ${route}: ${r.status} ${r.error||''}`);return r.data??r.bytes;};
  return {request,ok};
}
async function journey(base){
  const name=(await db.query('SELECT current_database() AS name')).rows[0].name;
  assert.match(name,/^hmwssb_procurement_lab(?:_test_\d+)?$/,'Separate practice database required');
  const marker=await db.query('SELECT 1 FROM "PracticeEnvironment" WHERE "ID"=1 AND "Mode"=\'SYNTHETIC_ONLY\'');assert.equal(marker.rows.length,1);
  const publicClient=client(base),staff={};
  for(const username of ['manager','dgm','gm','cgm','dop','ed','md','director_admin','tender_officer','site_engineer','billing_officer']){
    const login=await publicClient.ok('POST','/auth/login',{username,password:'password123'});staff[username]=client(base,login.token);staff[username].user=login.user;
  }
  const officer=staff.tender_officer.user;
  const region=officer.RegionID||(await staff.manager.ok('GET','/lookups/regions'))[0].RegionID;
  await db.query(`INSERT INTO "RolePermission" ("RoleID","PermissionID") SELECT r."RoleID",p."PermissionID" FROM "Role" r CROSS JOIN "Permission" p WHERE r."RoleName"='TenderOfficer' AND p."PermissionKey"='contractor.review' ON CONFLICT DO NOTHING`);
  await db.query('INSERT INTO "PracticeReviewerScope" ("UserID","RegionID") VALUES ($1,$2) ON CONFLICT DO NOTHING',[officer.UserID,region]);
  const draft=async(label='End-to-end fictional practice work')=>{
    const regions=await staff.manager.ok('GET','/lookups/regions'),wards=await staff.manager.ok('GET','/lookups/wards'),items=await staff.manager.ok('GET','/items?limit=1000');
    const est=await staff.manager.ok('POST','/estimates',{NameOfWork:label,WorkCategory:'Water Supply',RegionID:regions[0].RegionID,WardID:wards[0].WardID,GSTPercent:18,LSProvision:0,AdditionalItems:[],Items:items.slice(0,3).map(item=>({ItemID:item.ItemID,Category:item.Category,FormulaType:item.FormulaType,Unit:item.Unit,Rate:item.Rate,N:3,L:2,B:1,D:1}))});
    const eid=est.EstimateID||est.estimateId;
    for(const [action,user,purpose] of [['submit','manager','submission'],['approve','dgm','dgm_approve'],['sign','gm','signature'],['cgm-submit','cgm','cgm_submit'],['dop-approve','dop','dop_approve'],['ed-approve','ed','ed_approve'],['md-final','md','md_final']]){
      await staff[user].ok('POST',`/workflow/${eid}/${action}/request-otp`,{});
      const code=getLatestOtp(est.EstimateNo,purpose);assert.ok(code,'Actual local OTP required');
      await staff[user].ok('POST',`/workflow/${eid}/${action}`,{otpCode:code,...(action==='sign'?{certificateId:'PRACTICE-NONBINDING'}:{})});
    }
    await staff.director_admin.ok('POST',`/workflow/${eid}/generate-fcn`,{});
    await staff.director_admin.ok('POST',`/workflow/${eid}/generate-admin-sanction`,{sanctionNo:'LAB-AS-'+eid});
    await staff.director_admin.ok('POST',`/workflow/${eid}/assign-ts-authority`,{AuthorityRole:'GM'});
    await staff.gm.ok('POST',`/workflow/${eid}/approve-ts`,{remarks:'Fictional practice work only'});
    const tender=await staff.tender_officer.ok('POST','/tender',{EstimateID:eid,TenderType:'Open',TenderCategory:'Water Supply',BiddingType:'Two Cover',ReferenceNo:'LAB-'+crypto.randomUUID(),ScopeOfWork:'Fictional training water-distribution work; no official procurement',EligibilityCriteria:'Synthetic evidence only',EvaluationType:'Percentage'});
    const details=await staff.manager.ok('GET','/estimates/'+eid);
    return {eid,tender,est,details};
  };
  const publish=async(d,closeInMs=2000)=>{
    const now=(await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
    const close=new Date(now.getTime()+closeInMs).toISOString();
    const p=await staff.tender_officer.ok('POST','/lab/publications',{tenderId:d.tender.TenderID,expectedVersion:d.tender.Version,opensAt:new Date(now.getTime()-1000).toISOString(),closesAt:close,technicalOpensAt:close,financialOpensAt:close});
    return {...d,id:p.publicId,close,...(await publicClient.ok('GET','/public/tenders/'+p.publicId))};
  };
  const register=async(label='Fictional Practice Contractor')=>{
    const email='fictional-'+crypto.randomUUID()+'@practice.test',password='practice-fictional-only',c=client(base);
    await publicClient.ok('POST','/contractor/register',{email,password,companyName:label,organizationId:region,syntheticOnly:true});
    const mail=fs.readdirSync(process.env.PROCUREMENT_LAB_MAILBOX).map(f=>JSON.parse(fs.readFileSync(path.join(process.env.PROCUREMENT_LAB_MAILBOX,f),'utf8'))).find(m=>m.to===email);assert.ok(mail);
    const verificationToken=new URL(mail.url).searchParams.get('token');
    await publicClient.ok('POST','/contractor/verify-email',{token:verificationToken});
    await c.ok('POST','/contractor/login',{email,password});
    const pdf=await practicePDF('Fictional supporting evidence','LAB-SYNTHETIC',{purpose:'No real identity, bank or procurement document'});
    const upload=async category=>(await c.ok('POST','/contractor/documents?category='+category,pdf)).documentId;
    await upload('Registration');const account=await c.ok('GET','/contractor/me');
    const submitted=await c.ok('POST','/contractor/registration/submit',{expectedVersion:account.version});
    return {c,email,password,account,submitted,verificationToken,upload,approve:async()=>staff.tender_officer.ok('POST',`/lab/registrations/${account.accountId}/decision`,{expectedVersion:submitted.version,decision:'Approved',remarks:'Synthetic evidence reviewed for fictional practice only'})};
  };
  const prepareOffer=async(a,amount='9876.54')=>{
    const technical=await a.upload('Technical'),financial=await a.upload('Financial');
    return {technical,financial,body:p=>({publicationVersion:p.publishedVersion,technicalDocumentIds:[technical],financialDocumentIds:[financial],declarationDocumentIds:[],financialOffer:{currency:'INR',amount},emdDeclaration:{mode:'SIMULATED',acknowledged:true},acknowledgedPublication:true})};
  };
  const bid=async(a,p,offer,key=crypto.randomUUID())=>a.c.request('POST',`/contractor/tenders/${p.id}/bids`,offer.body(p),{'Idempotency-Key':key});
  const waitClosed=async p=>{while(!(await db.query('SELECT clock_timestamp()>=$1::timestamptz AS closed',[p.close])).rows[0].closed)await new Promise(resolve=>setTimeout(resolve,100));};
  const action=(p,name,body={},actor='tender_officer')=>staff[actor].ok('POST',`/lab/tenders/${p.id}/actions/${name}`,body);
  const finish=async(p,{contracts=true}={})=>{
    if(contracts){
      for(const name of ['award','loa','work-order','agreement'])await action(p,name,{reference:'UNOFFICIAL-'+name+'-'+p.eid},'director_admin');
      await action(p,'assign-engineer',{reference:'UNOFFICIAL-ASSIGN-'+p.eid,engineerId:staff.site_engineer.user.UserID},'director_admin');
      await action(p,'commence',{reference:'UNOFFICIAL-COMMENCE-'+p.eid},'site_engineer');
    }
    const details=(await staff.manager.ok('GET','/estimates/'+p.eid)).Items;
    assert.ok(details?.length,'Persisted estimate items required');
    for(const item of details){
      const measurement=await staff.site_engineer.ok('POST','/measurement',{EstimateID:p.eid,DetailID:item.DetailID,CurrentQty:Number(item.Qty),PreviousQty:0,Remarks:'Fictional measured full quantity'});
      await staff.billing_officer.ok('POST','/measurement/'+measurement.MeasurementID+'/verify',{});
    }
    await staff.site_engineer.ok('POST','/progress',{EstimateID:p.eid,Stage:'Fictional completion',Percentage:100,Remarks:'Synthetic practice exercise'});
    await staff.site_engineer.ok('POST',`/workflow/${p.eid}/complete-work`,{remarks:'Fictional practice work completed'});
    const prepared=await staff.billing_officer.ok('POST','/billing',{EstimateID:p.eid,BillType:'Final',BillNo:'LAB-BILL-'+p.eid,BillDate:new Date().toISOString().slice(0,10),GST:0,Measurements:'Verified synthetic measured items'});
    const bill=prepared.bill;
    assert.ok(Number(bill.BillAmount)>0,'Generated bill must derive from verified measurements');
    const itemAmount=prepared.items.reduce((sum,item)=>sum+Number(item.Amount),0);
    assert.equal(Number(bill.BillAmount),Math.round(itemAmount*100)/100,'Bill reconciles to persisted item amounts');
    const pdf=await staff.billing_officer.ok('GET',`/lab/bills/${bill.BillID}/pdf`);assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    await staff.billing_officer.ok('POST',`/billing/${bill.BillID}/submit/request-otp`,{});
    await staff.billing_officer.ok('POST',`/billing/${bill.BillID}/submit`,{otpCode:getLatestOtp('BILL_'+bill.BillID,'bill_submit')});
    for(const user of ['manager','dgm','gm']){
      await staff[user].ok('POST',`/billing/${bill.BillID}/check/request-otp`,{});
      await staff[user].ok('POST',`/billing/${bill.BillID}/check`,{otpCode:getLatestOtp('BILL_'+bill.BillID,'bill_check'),remarks:'Verified fictional practice bill'});
    }
    const final=await staff.billing_officer.ok('GET','/billing/'+bill.BillID);assert.equal(final.bill.Status,'SubmittedToFinance');
    return {billId:bill.BillID,billAmount:Number(bill.BillAmount),items:prepared.items.length,pdfBytes:pdf.length,status:final.bill.Status};
  };
  return {publicClient,staff,draft,publish,register,prepareOffer,bid,waitClosed,action,finish};
}
module.exports={client,journey};
