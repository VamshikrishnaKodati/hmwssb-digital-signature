// Rehearse the complete schema and initial account in an empty disposable DB.
// Does not seed or change any existing WMS database or production credentials.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
require('dotenv').config({path:path.resolve(__dirname,'../.env'),quiet:true});
const {Client}=require('pg');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/deployment-readiness');
const source=new URL(process.env.DATABASE_URL),name='hmwssb_release_test_'+Date.now();
const target=new URL(source);target.pathname='/'+name;
const env={...process.env,DATABASE_URL:target.href,NODE_ENV:'test'};
const evidence={isolated:true,tests:[]};
function run(args,overrides={}){return spawnSync(process.execPath,args,{cwd:root,env:{...env,...overrides},windowsHide:true,encoding:'utf8',timeout:90000});}
(async()=>{
  fs.mkdirSync(out,{recursive:true});const admin=new Client({connectionString:source.href});await admin.connect();let created=false,probe;
  try{
    await admin.query(`CREATE DATABASE "${name}"`);created=true;
    const first=run(['db/migrate.mjs']);fs.writeFileSync(path.join(out,'fresh-migration.log'),first.stdout+first.stderr);if(first.status!==0)throw Error('Fresh schema migration failed; see rehearsal log');
    const repeat=run(['db/migrate.mjs']);if(repeat.status!==0)throw Error('Repeated migration failed');
    probe=new Client({connectionString:target.href});await probe.connect();
    const migrations=Number((await probe.query('SELECT count(*) AS n FROM "_migrations" WHERE "Checksum" IS NOT NULL')).rows[0].n);
    evidence.tests.push({name:'fresh schema and checksum tracking',migrations,passed:migrations>0});
    const originalChecksums=(await probe.query('SELECT "Name","Checksum" FROM "_migrations" ORDER BY "Name"')).rows;
    await probe.query('UPDATE "_migrations" SET "Checksum"=\'invalid-test-digest\' WHERE "Name"=$1',[originalChecksums[0].Name]);
    const changed=run(['db/migrate.mjs']);if(changed.status===0)throw Error('Checksum mismatch was not rejected');
    await probe.query('UPDATE "_migrations" SET "Checksum"=$1 WHERE "Name"=$2',[originalChecksums[0].Checksum,originalChecksums[0].Name]);
    evidence.tests.push({name:'applied migration checksum mismatch rejected',passed:true});
    const initial=(await probe.query('SELECT count(*) AS n FROM "Users" WHERE "IsActive"=TRUE')).rows[0].n;
    if(Number(initial)!==0)throw Error('Fresh migrations unexpectedly created active staff accounts');
    const bootstrap=run(['server/scripts/bootstrap-admin.cjs'],{NODE_ENV:'production',BOOTSTRAP_ADMIN_USERNAME:'release-acceptance-admin',BOOTSTRAP_ADMIN_NAME:'Release Acceptance',BOOTSTRAP_ADMIN_EMAIL:'release@example.invalid',BOOTSTRAP_ADMIN_PASSWORD:'TestOnly-'+crypto.randomBytes(24).toString('hex')});
    if(bootstrap.status!==0)throw Error('Administrator bootstrap failed');
    const denied=run(['server/scripts/bootstrap-admin.cjs'],{NODE_ENV:'production',BOOTSTRAP_ADMIN_USERNAME:'release-second-admin',BOOTSTRAP_ADMIN_NAME:'Release Acceptance',BOOTSTRAP_ADMIN_EMAIL:'release@example.invalid',BOOTSTRAP_ADMIN_PASSWORD:'TestOnly-'+crypto.randomBytes(24).toString('hex')});
    if(denied.status===0)throw Error('Existing users were not protected from bootstrap');
    const accounts=Number((await probe.query('SELECT count(*) AS n FROM "Users" WHERE "IsActive"=TRUE')).rows[0].n);
    evidence.tests.push({name:'one initial administrator; repeated bootstrap rejected',accounts,passed:accounts===1});
    const businesses=(await probe.query('SELECT (SELECT count(*)::int FROM "EstimateHeader") AS estimates,(SELECT count(*)::int FROM "Tender") AS tenders,(SELECT count(*)::int FROM "Billing") AS bills')).rows[0];
    if(Object.values(businesses).some(n=>n!==0))throw Error('Unexpected business seed data');
    evidence.tests.push({name:'no demonstration business data seeded',counts:businesses,passed:true});
  }finally{
    if(probe)await probe.end();if(created){if(!/^hmwssb_release_test_\d+$/.test(name))throw Error('Unsafe rehearsal cleanup refused');await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);}await admin.end();
    evidence.cleanedUp=true;fs.writeFileSync(path.join(out,'fresh-release-results.json'),JSON.stringify(evidence,null,2));
  }
  console.log(JSON.stringify(evidence));
})().catch(error=>{console.error(error.message);process.exitCode=1;});
