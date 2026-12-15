const {describe,it,before,after}=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
const {productionErrors}=require('../utils/runtimeConfig');

describe('Production deployment configuration',()=>{
  it('fails closed for omitted configuration, test mode and weak signing configuration without exposing values',()=>{
    const errors=productionErrors({NODE_ENV:'production',JWT_SECRET:'change-this-test-value',CORS_ORIGINS:'http://example.invalid',PROCUREMENT_LAB_ENABLED:'true'});
    assert.ok(errors.some(e=>e.includes('DATABASE_URL')));assert.ok(errors.some(e=>e.includes('HTTPS')));assert.ok(errors.some(e=>e.includes('synthetic')));
    assert.ok(!errors.join().includes('change-this-test-value'));
  });
  it('accepts complete production configuration and leaves development behavior compatible',()=>{
    assert.deepEqual(productionErrors({NODE_ENV:'production',DATABASE_URL:'postgresql://database/wms',JWT_SECRET:'test-configuration-only-long-value-123456789',CORS_ORIGINS:'https://wms.example.invalid',SMTP_HOST:'smtp.example.invalid',SMTP_USER:'test',SMTP_PASS:'not-a-real-password',SMTP_FROM:'wms@example.invalid',TRUST_PROXY:'1'}),[]);
    assert.deepEqual(productionErrors({NODE_ENV:'test'}),[]);
  });
  it('resets expired login lockouts without immediately locking the next attempt',t=>{
    const security=require('../utils/security');
    t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-08T00:00:00Z')});
    for(let i=0;i<5;i++)security.recordLoginAttempt('lockout-window-test','127.0.0.21',false);
    assert.equal(security.checkLoginRateLimit('lockout-window-test','127.0.0.21').allowed,false);
    t.mock.timers.tick(security.LOCKOUT_MS+1);
    assert.equal(security.checkLoginRateLimit('lockout-window-test','127.0.0.21').attempts,0);
    security.recordLoginAttempt('lockout-window-test','127.0.0.21',false);
    assert.equal(security.checkLoginRateLimit('lockout-window-test','127.0.0.21').allowed,true);
  });
  it('retains actual workbook export/read and local MIME generation with patched dependencies',async()=>{
    const Excel=require('exceljs'),wb=new Excel.Workbook();wb.addWorksheet('Amounts').addRows([['Reference','Amount'],['WMS-ACCEPTANCE',30516]]);
    const bytes=await wb.xlsx.writeBuffer(),read=new Excel.Workbook();await read.xlsx.load(bytes);
    assert.equal(read.getWorksheet('Amounts').getCell('B2').value,30516);
    const transport=require('nodemailer').createTransport({streamTransport:true,buffer:true});
    const mail=await transport.sendMail({from:'sender@example.invalid',to:'recipient@example.invalid',subject:'Local release acceptance',text:'Offline MIME acceptance only'});
    assert.ok(Buffer.isBuffer(mail.message));assert.match(mail.message.toString(),/recipient@example.invalid/);
  });
});

describe('Current staff identity for every protected module',{skip:!process.env.HMWSSB_ISOLATED_TEST_DB},()=>{
  const db=require('../config/db');let server,base,user,token,admin;
  const get=async(route,auth=token)=>fetch(base+'/api'+route,{headers:{Authorization:'Bearer '+auth}});
  before(async()=>{server=require('../app').listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;user=(await db.query('SELECT "UserID","Designation" FROM "Users" WHERE "Designation"=\'Manager\' AND "IsActive"=TRUE ORDER BY "UserID" LIMIT 1')).rows[0];admin=(await db.query('SELECT "UserID","Designation" FROM "Users" WHERE "Designation"=\'SoRAdmin\' AND "IsActive"=TRUE ORDER BY "UserID" LIMIT 1')).rows[0];token=jwt.sign(user,process.env.JWT_SECRET,{expiresIn:'5m'});});
  after(async()=>{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await db.pool.end();});
  it('denies deactivated accounts immediately on existing authenticated routes',async()=>{
    assert.equal((await get('/notifications')).status,200);
    try{await db.query('UPDATE "Users" SET "IsActive"=FALSE WHERE "UserID"=$1',[user.UserID]);assert.equal((await get('/notifications')).status,403);assert.equal((await get('/estimates')).status,403);}
    finally{await db.query('UPDATE "Users" SET "IsActive"=TRUE WHERE "UserID"=$1',[user.UserID]);}
  });
  it('rejects stale and forged role claims without expanding role grants',async()=>{
    const forged=jwt.sign({...user,Designation:'SoRAdmin'},process.env.JWT_SECRET,{expiresIn:'5m'});assert.equal((await get('/roles',forged)).status,403);
    const issued=jwt.sign(admin,process.env.JWT_SECRET,{expiresIn:'5m'});
    try{await db.query('UPDATE "Users" SET "Designation"=\'Manager\' WHERE "UserID"=$1',[admin.UserID]);assert.equal((await get('/roles',issued)).status,403);}
    finally{await db.query('UPDATE "Users" SET "Designation"=\'SoRAdmin\' WHERE "UserID"=$1',[admin.UserID]);}
  });
  it('rejects inactive staff roles and external audiences',async()=>{
    try{await db.query('UPDATE "Role" SET "IsActive"=FALSE WHERE "RoleName"=\'Manager\'');assert.equal((await get('/notifications')).status,403);}
    finally{await db.query('UPDATE "Role" SET "IsActive"=TRUE WHERE "RoleName"=\'Manager\'');}
    assert.equal((await get('/notifications',jwt.sign({...user,aud:'contractor'},process.env.JWT_SECRET,{expiresIn:'5m'}))).status,401);
  });
  it('honors revoked grants despite a previously loaded process cache',async()=>{
    const rbac=require('../middleware/rbac');await rbac.loadPermissions();
    const grant=(await db.query(`SELECT rp."RoleID",rp."PermissionID" FROM "RolePermission" rp JOIN "Role" r ON r."RoleID"=rp."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" WHERE r."RoleName"='Manager' AND p."PermissionKey"='estimate.create'`)).rows[0];
    assert.ok(grant);
    try{
      await db.query('DELETE FROM "RolePermission" WHERE "RoleID"=$1 AND "PermissionID"=$2',[grant.RoleID,grant.PermissionID]);
      assert.equal(await rbac.checkPermission('Manager','estimate.create'),false);
      const profile=await (await get('/auth/profile')).json();assert.equal(profile.data.Permissions.includes('estimate.create'),false);
      const denied=await fetch(base+'/api/estimates',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});
      assert.equal(denied.status,403);
    }finally{await db.query('INSERT INTO "RolePermission" ("RoleID","PermissionID") VALUES ($1,$2) ON CONFLICT DO NOTHING',[grant.RoleID,grant.PermissionID]);rbac.invalidateCache();}
  });
  it('fails closed when the permission database is unavailable',async()=>{
    const rbac=require('../middleware/rbac'),original=db.query;db.query=async()=>{throw Error('Isolated authorization outage');};
    try{
      for(const middleware of [rbac.requirePermission('estimate.create'),rbac.requireAnyPermission('estimate.create')]){
        const res={statusCode:200,status(code){this.statusCode=code;return this;},json(){return this;}};
        await middleware({user},res,()=>assert.fail('Authorization outage must not reach a handler'));assert.equal(res.statusCode,503);
      }
      assert.equal(await rbac.checkPermission('Manager','estimate.create'),false);
    }finally{db.query=original;}
  });
  it('reports readiness separately from liveness and returns consistent client errors',async()=>{
    assert.equal((await fetch(base+'/api/health/ready')).status,200);
    const app=require('../app');app.locals.draining=true;
    try{assert.equal((await fetch(base+'/api/health/ready')).status,503);assert.equal((await fetch(base+'/api/health/live')).status,200);}
    finally{app.locals.draining=false;}
    const forbidden=await fetch(base+'/api/health/live',{headers:{Origin:'https://untrusted.example.invalid'}});assert.equal(forbidden.status,403);assert.equal((await forbidden.json()).success,false);
    const malformed=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});assert.equal(malformed.status,400);assert.equal((await malformed.json()).success,false);
    const invalid=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:{invalid:true},password:'test'})});assert.equal(invalid.status,400);
    const missing=await fetch(base+'/api/no-such-route');assert.equal(missing.status,404);assert.equal((await missing.json()).success,false);
  });
  it('keeps production contractor review and bidding disabled regardless of the legacy flag',async()=>{
    const previous=process.env.NODE_ENV;process.env.NODE_ENV='production';
    try{assert.equal((await fetch(base+'/api/contractor/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,503);}
    finally{process.env.NODE_ENV=previous;}
  });
});
