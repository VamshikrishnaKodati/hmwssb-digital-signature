// Creates a fictional walkthrough using current API transitions, never fabricated history.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {configure,guard,interceptMail}=require('./procurement-lab-env.cjs');
configure();
const db=require('../config/db');
const {practicePDF}=require('../utils/labDocuments');
const {getLatestOtp}=require('../utils/devOtpLog');
const tokens={};let cookie='',csrf='',server,base;
async function api(method,route,body,user='manager',raw=false){
  const contractor=user==='contractor';
  const response=await fetch(base+'/api'+route,{method,headers:{'Content-Type':raw?'application/pdf':'application/json',...(contractor?{Cookie:cookie,'X-Lab-CSRF':csrf}:tokens[user]?{Authorization:'Bearer '+tokens[user]}:{}),...(route.endsWith('/bids')?{'Idempotency-Key':crypto.randomUUID()}:{})},...(body==null?{}:{body:raw?body:JSON.stringify(body)})});
  const json=await response.json();
  assert.ok(response.ok,`${method} ${route}: ${response.status} ${json.error?.message||'Request failed'}`);
  if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return json.data;
}
(async()=>{
  await guard(db);
  if((await db.query('SELECT 1 FROM "PracticePublication" LIMIT 1')).rows.length){console.log('Existing practice publications preserved; walkthrough creation skipped');return;}
  interceptMail();
  const originalLog=console.log;
  console.log=(...args)=>{if(!args.map(String).join(' ').includes('[OTP][DEV]'))originalLog(...args);};
  server=require('../app').listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+server.address().port;
  for(const user of ['manager','dgm','gm','cgm','dop','ed','md','director_admin','tender_officer'])tokens[user]=(await api('POST','/auth/login',{username:user,password:'password123'},user)).token;
  const regions=await api('GET','/lookups/regions'),wards=await api('GET','/lookups/wards'),items=await api('GET','/items?limit=1000');
  const est=await api('POST','/estimates',{NameOfWork:'Practice water distribution renewal - fictional walkthrough',WorkCategory:'Water Supply',RegionID:regions[0].RegionID,WardID:wards[0].WardID,GSTPercent:18,LSProvision:0,AdditionalItems:[],Items:items.slice(0,3).map(item=>({ItemID:item.ItemID,Category:item.Category,FormulaType:item.FormulaType,Unit:item.Unit,Rate:item.Rate,N:3,L:2,B:1,D:1}))});
  const eid=est.EstimateID||est.estimateId;
  const steps=[['submit','manager','submission'],['approve','dgm','dgm_approve'],['sign','gm','signature'],['cgm-submit','cgm','cgm_submit'],['dop-approve','dop','dop_approve'],['ed-approve','ed','ed_approve'],['md-final','md','md_final']];
  for(const [action,user,purpose] of steps){
    await api('POST',`/workflow/${eid}/${action}/request-otp`,{},user);
    const code=getLatestOtp(est.EstimateNo,purpose);assert.ok(code,'Local practice verification must be captured');
    await api('POST',`/workflow/${eid}/${action}`,{otpCode:code,...(action==='sign'?{certificateId:'PRACTICE-NONBINDING-ONLY'}:{})},user);
  }
  await api('POST',`/workflow/${eid}/generate-fcn`,{},'director_admin');
  await api('POST',`/workflow/${eid}/generate-admin-sanction`,{sanctionNo:'LAB-AS-'+eid},'director_admin');
  await api('POST',`/workflow/${eid}/assign-ts-authority`,{AuthorityRole:'GM'},'director_admin');
  await api('POST',`/workflow/${eid}/approve-ts`,{remarks:'Fictional practice exercise only'},'gm');
  const tender=await api('POST','/tender',{EstimateID:eid,TenderType:'Open',TenderCategory:'Water Supply',BiddingType:'Two Cover',ReferenceNo:'LAB-REF-'+eid,ScopeOfWork:'Fictional training exercise; no physical work authorized',EligibilityCriteria:'Synthetic evidence for training only',EvaluationType:'Percentage'},'tender_officer');
  const email='fictional-contractor-'+crypto.randomUUID()+'@practice.test';
  await api('POST','/contractor/register',{email,password:'practice-fictional-only',companyName:'Fictional Waterworks Training Company',organizationId:regions[0].RegionID,syntheticOnly:true});
  const mail=fs.readdirSync(process.env.PROCUREMENT_LAB_MAILBOX).map(file=>JSON.parse(fs.readFileSync(path.join(process.env.PROCUREMENT_LAB_MAILBOX,file),'utf8'))).find(mail=>mail.to===email);
  assert.ok(mail,'Local test verification message required');
  await api('POST','/contractor/verify-email',{token:new URL(mail.url).searchParams.get('token')});
  const login=await api('POST','/contractor/login',{email,password:'practice-fictional-only'});csrf=login.csrfToken;
  const bytes=await practicePDF('Synthetic training evidence','LAB-EVIDENCE',{purpose:'Fictional registration and bid walkthrough; no real identity document'});
  const upload=async category=>(await api('POST','/contractor/documents?category='+category,bytes,'contractor',true)).documentId;
  await upload('Registration');
  const account=await api('GET','/contractor/me',null,'contractor');
  const submitted=await api('POST','/contractor/registration/submit',{expectedVersion:account.version},'contractor');
  await api('POST',`/lab/registrations/${account.accountId}/decision`,{decision:'Approved',remarks:'Fictional documents reviewed for this practice exercise only',expectedVersion:submitted.version},'tender_officer');
  const technical=await upload('Technical'),financial=await upload('Financial');
  const now=(await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
  const close=new Date(now.getTime()+5000).toISOString();
  const published=await api('POST','/lab/publications',{tenderId:tender.TenderID,expectedVersion:tender.Version,opensAt:new Date(now.getTime()-60000).toISOString(),closesAt:close,technicalOpensAt:close,financialOpensAt:close},'tender_officer');
  const pub=await api('GET','/public/tenders/'+published.publicId);
  const receipt=await api('POST',`/contractor/tenders/${published.publicId}/bids`,{publicationVersion:pub.publishedVersion,technicalDocumentIds:[technical],financialDocumentIds:[financial],declarationDocumentIds:[],emdDeclaration:{mode:'SIMULATED',acknowledged:true},financialOffer:{currency:'INR',amount:'1000.00'},acknowledgedPublication:true},'contractor');
  while((await db.query('SELECT clock_timestamp()>=$1::timestamptz AS closed',[close])).rows[0].closed!==true)await new Promise(resolve=>setTimeout(resolve,250));
  const action=(name,body={})=>api('POST',`/lab/tenders/${published.publicId}/actions/${name}`,body,'tender_officer');
  await action('close');await action('technical-opening');
  await action('technical-evaluation',{results:[{submissionId:receipt.submissionId,qualified:true,remarks:'Synthetic evidence meets the fictional exercise requirements'}]});
  await action('technical-finalize');await action('financial-opening');await action('financial-evaluation');await action('identify-l1');
  console.log('Practice walkthrough created through actual approvals, registration, sealed bidding and evaluation APIs.');
  console.log('Director contract sequence is ready at http://localhost:5176/procurement-lab/contracts/'+published.publicId);
})().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(async()=>{if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await db.pool.end();});
