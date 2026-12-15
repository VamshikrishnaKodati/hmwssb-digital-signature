const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {configure,guard,interceptMail}=require('./procurement-lab-env.cjs');
configure();interceptMail();
const db=require('../config/db');
const {journey}=require('../tests/practice-journey.cjs');
let server;
(async()=>{
  await guard(db);
  const open=process.argv.includes('--open');
  const title=open?'Fictional open waterworks tender - contractor bidding practice':'Fictional verified estimate-to-bill walkthrough';
  const existing=(await db.query(`SELECT p."PublicationID",b."BillID" FROM "PracticePublication" p JOIN "Tender" t ON t."TenderID"=p."TenderID" LEFT JOIN "Billing" b ON b."EstimateID"=t."EstimateID" WHERE p."Snapshot"->>'title'=$1 AND ($2::boolean AND t."Status"='Published' AND p."ClosesAt">clock_timestamp() OR NOT $2::boolean AND b."Status"='SubmittedToFinance') LIMIT 1`,[title,open])).rows[0];
  if(existing){console.log('Existing verified practice record preserved: '+existing.PublicationID);return;}
  const log=console.log;console.log=(...args)=>{if(!args.map(String).join(' ').includes('[OTP][DEV]'))log(...args);};
  server=require('../app').listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const j=await journey('http://127.0.0.1:'+server.address().port),draft=await j.draft(title);
  if(open){const p=await j.publish(draft,7*86400000);console.log('Open practice tender: http://localhost:5176/procurement-lab/tenders/'+p.id);return;}
  const a=await j.register('Fictional Verified Workflow Contractor');await a.approve();const offer=await j.prepareOffer(a);
  const p=await j.publish(draft,2000),bid=await j.bid(a,p,offer);assert.equal(bid.status,201);
  await j.waitClosed(p);await j.action(p,'close');await j.action(p,'technical-opening');
  await j.action(p,'technical-evaluation',{results:[{submissionId:bid.data.submissionId,qualified:true,remarks:'Synthetic practice evidence verified'}]});
  for(const action of ['technical-finalize','financial-opening','financial-evaluation','identify-l1'])await j.action(p,action);
  const result=await j.finish(p);
  fs.writeFileSync(path.resolve(__dirname,'../../artifacts/procurement-lab/local-estimate-to-bill.json'),JSON.stringify({verifiedAt:new Date().toISOString(),estimateId:p.eid,publicationId:p.id,...result,actualApiTransitions:true,syntheticOnly:true},null,2));
  console.log('Full practice workflow verified: estimate preparation to generated, checked bill.');
  console.log('Practice bill: http://localhost:5176/billing/'+result.billId);
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await db.pool.end();});
