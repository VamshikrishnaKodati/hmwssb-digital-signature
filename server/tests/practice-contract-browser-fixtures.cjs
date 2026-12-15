const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { createFixture } = require('./practice-contract-fixtures.cjs');
(async () => {
  const fixture = await createFixture();
  const sessions = {};
  for (const actor of [fixture.director,fixture.officer,fixture.engineer]) {
    const user = (await db.query('SELECT "UserID","Username","Name","Designation","IsActive" FROM "Users" WHERE "UserID"=$1',[actor.UserID])).rows[0];
    user.Permissions = (await db.query(`SELECT p."PermissionKey" FROM "Role" r JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" WHERE r."RoleName"=$1 AND r."IsActive"=TRUE`,[actor.Designation])).rows.map(r=>r.PermissionKey);
    sessions[actor.Designation] = {user,token:jwt.sign(actor,process.env.JWT_SECRET,{expiresIn:'20m'})};
  }
  fs.mkdirSync(process.env.HMWSSB_E2E_FIXTURE_DIR,{recursive:true});
  fs.writeFileSync(path.join(process.env.HMWSSB_E2E_FIXTURE_DIR,'practice-contract.json'),JSON.stringify({id:fixture.id,engineerId:fixture.engineer.UserID,sessions}),{mode:0o600});
  console.log('Synthetic contract browser fixture created in disposable environment');
})().catch(error => { console.error(error.message); process.exitCode=1; }).finally(()=>db.pool.end());
