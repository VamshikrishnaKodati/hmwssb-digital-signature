const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const db=require('../config/db');
const {guard}=require('./practice-contract-fixtures.cjs');
const {journey}=require('./practice-journey.cjs');
const {practicePDF}=require('../utils/labDocuments');
(async()=>{
  guard();const j=await journey('http://127.0.0.1:5002');
  const title='Fictional browser procurement '+crypto.randomUUID().slice(0,8);
  const p=await j.publish(await j.draft(title),90000);
  const dir=process.env.HMWSSB_E2E_FIXTURE_DIR;fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'synthetic-evidence.pdf'),await practicePDF('Synthetic browser evidence','LAB-BROWSER',{purpose:'Fictional registration and two-envelope offer only'}));
  fs.writeFileSync(path.join(dir,'practice-portal.json'),JSON.stringify({id:p.id,eid:p.eid,title,reference:p.reference,close:p.close,engineerId:j.staff.site_engineer.user.UserID,email:'fictional-browser-'+crypto.randomUUID()+'@practice.test',company:'Fictional Browser Waterworks',password:'practice-fictional-only'}),{mode:0o600});
  console.log('Real API estimate approvals and open practice publication ready for browser journey');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.pool.end());
