const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Client} = require('pg');
const {configure,guard} = require('./procurement-lab-env.cjs');
const {database,temp,sourceDatabase} = configure();
const root = path.resolve(__dirname,'../..');

(async () => {
  fs.mkdirSync(temp,{recursive:true});
  const adminURL=new URL(database.href); adminURL.pathname='/postgres';
  const admin=new Client({connectionString:adminURL.href});
  await admin.connect();
  let created=false;
  try {
    if(!(await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',['hmwssb_procurement_lab'])).rows.length) {
      await admin.query('CREATE DATABASE "hmwssb_procurement_lab"');created=true;
    }
  } finally {await admin.end();}
  const client=new Client({connectionString:database.href});await client.connect();
  try {
    if(created) {
      await client.query(`CREATE TABLE "PracticeEnvironment" ("ID" INTEGER PRIMARY KEY CHECK ("ID"=1),"Mode" TEXT NOT NULL CHECK ("Mode"='SYNTHETIC_ONLY'))`);
      await client.query(`INSERT INTO "PracticeEnvironment" VALUES (1,'SYNTHETIC_ONLY')`);
    }
    await guard(client);
    await client.query('CREATE TABLE IF NOT EXISTS "_migrations" ("Name" TEXT PRIMARY KEY,"AppliedAt" TIMESTAMP DEFAULT now(),"Checksum" TEXT)');
    const applied=new Set((await client.query('SELECT "Name" FROM "_migrations"')).rows.map(r=>r.Name));
    for(const file of fs.readdirSync(path.join(root,'db/migrations')).filter(f=>f.endsWith('.sql')).sort()) {
      if(applied.has(file))continue;
      await client.query(fs.readFileSync(path.join(root,'db/migrations',file),'utf8'));
      await client.query('INSERT INTO "_migrations" ("Name") VALUES ($1)',[file]);
      console.log('Applied practice migration: '+file);
    }
    const users=Number((await client.query('SELECT count(*) AS n FROM "Users"')).rows[0].n);
    const bootstrap=(await client.query(`SELECT (SELECT count(*) FROM "Regions")=0 AND (SELECT count(*) FROM "ItemMaster")=0 AND (SELECT count(*) FROM "Users" WHERE "Username"='director_admin' AND "Designation"='DirectorOfAdministration')=1 AND (SELECT count(*) FROM "PracticeAccount")=0 AS empty`)).rows[0].empty;
    if(!users || (users===1 && bootstrap)) {
      // The legacy seeder truncates tables: run it only in this verified, empty new database.
      const records=Number((await client.query('SELECT count(*) AS n FROM "EstimateHeader"')).rows[0].n);
      if(records)throw new Error('Refusing to seed a practice database containing business records');
      const child=spawnSync(process.execPath,[path.join(root,'db/seeds/seed.js')],{cwd:root,env:process.env,windowsHide:true,encoding:'utf8'});
      if(child.status!==0)throw new Error('Clean practice seed failed: '+(child.stderr||child.stdout).slice(-1000));
      await client.query(`UPDATE "Users" SET "Name"='Practice '||"Designation"||' '||"UserID","Email"="Username"||'@practice.test',"MobileNumber"=NULL`);
      for(const [table,id,label] of [['Regions','RegionID','Corporation'],['Zones','ZoneID','Zone'],['Divisions','DivisionID','Division'],['Circles','CircleID','Circle'],['Wards','WardID','Ward']])
        await client.query(`UPDATE "${table}" SET "Name"='Practice ${label} '||"${id}"`);
      console.log('Created fictional local staff and practice master data; no business records copied');
    }
    // Mirror existing staff policy, rather than accidentally resetting it to older seed defaults.
    const source=new Client({connectionString:sourceDatabase});await source.connect();
    let policy,roles;
    try {
      policy=(await source.query(`SELECT r."RoleName",p."PermissionKey" FROM "RolePermission" rp JOIN "Role" r ON r."RoleID"=rp."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" ORDER BY 1,2`)).rows;
      roles=(await source.query('SELECT "RoleName","IsActive" FROM "Role"')).rows;
    } finally {await source.end();}
    if(policy.some(p=>p.PermissionKey==='contractor.review'&&p.RoleName!=='TenderOfficer'))throw new Error('Source policy conflicts with Tender Officer-only practice review approval');
    const roleNames=new Set((await client.query('SELECT "RoleName" FROM "Role"')).rows.map(r=>r.RoleName));
    const permissionKeys=new Set((await client.query('SELECT "PermissionKey" FROM "Permission"')).rows.map(r=>r.PermissionKey));
    if(policy.some(p=>!roleNames.has(p.RoleName)||!permissionKeys.has(p.PermissionKey)))throw new Error('Existing staff policy has unknown roles/permissions; refusing to guess grants');
    const desired=new Map(policy.map(p=>[p.RoleName+':'+p.PermissionKey,p]));
    desired.set('TenderOfficer:contractor.review',{RoleName:'TenderOfficer',PermissionKey:'contractor.review'});
    const current=(await client.query(`SELECT r."RoleName",p."PermissionKey" FROM "RolePermission" rp JOIN "Role" r ON r."RoleID"=rp."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID"`)).rows;
    const held=new Set(current.map(p=>p.RoleName+':'+p.PermissionKey));
    const removed=current.filter(p=>!desired.has(p.RoleName+':'+p.PermissionKey)),added=[...desired.values()].filter(p=>!held.has(p.RoleName+':'+p.PermissionKey));
    await client.query('BEGIN');
    try {
      for(const p of removed)await client.query(`DELETE FROM "RolePermission" rp USING "Role" r,"Permission" p WHERE rp."RoleID"=r."RoleID" AND rp."PermissionID"=p."PermissionID" AND r."RoleName"=$1 AND p."PermissionKey"=$2`,[p.RoleName,p.PermissionKey]);
      for(const p of added)await client.query(`INSERT INTO "RolePermission" ("RoleID","PermissionID") SELECT r."RoleID",p."PermissionID" FROM "Role" r CROSS JOIN "Permission" p WHERE r."RoleName"=$1 AND p."PermissionKey"=$2 ON CONFLICT DO NOTHING`,[p.RoleName,p.PermissionKey]);
      for(const role of roles)await client.query('UPDATE "Role" SET "IsActive"=$1 WHERE "RoleName"=$2',[role.IsActive,role.RoleName]);
      if(added.length||removed.length)await client.query(`INSERT INTO "PracticeAudit" ("ActorKind","ActorID","Action","EntityID","Details") VALUES ('System','local-setup','STAFF_POLICY_MIRRORED','practice-policy',$1)`,[JSON.stringify({added,removed,source:'Existing WMS staff grants; only approved Tender Officer review is additional'})]);
      await client.query('COMMIT');
    } catch(error){await client.query('ROLLBACK');throw error;}
    await client.query(`INSERT INTO "PracticeReviewerScope" ("UserID","RegionID") SELECT "UserID","RegionID" FROM "Users" WHERE "Designation"='TenderOfficer' AND "IsActive"=TRUE AND "RegionID" IS NOT NULL ON CONFLICT DO NOTHING`);
    console.log('Practice database ready. Existing WMS database was not migrated or seeded.');
  } finally {await client.end();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
