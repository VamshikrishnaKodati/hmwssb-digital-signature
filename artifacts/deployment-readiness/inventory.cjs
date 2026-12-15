const fs=require('node:fs');
require('../../server/node_modules/dotenv').config({path:'server/.env'});
const {Client}=require('../../server/node_modules/pg');
(async()=>{
 const client=new Client({connectionString:process.env.DATABASE_URL});await client.connect();
 try{
  const counts={};
  for(const table of ['EstimateHeader','Tender','Billing','RolePermission']){
   const exists=await client.query('SELECT to_regclass($1) AS name',['"'+table+'"']);
   if(exists.rows[0].name)counts[table]=(await client.query('SELECT COUNT(*)::int AS count FROM "'+table+'"')).rows[0].count;
  }
  const evidence={readOnly:true,counts};fs.writeFileSync('artifacts/deployment-readiness/source-inventory.json',JSON.stringify(evidence,null,2));console.log(evidence);
 }finally{await client.end();}
})().catch(()=>{console.error('Read-only inventory failed');process.exitCode=1;});
