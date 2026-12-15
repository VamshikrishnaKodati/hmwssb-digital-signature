// Fresh deployment only; never seeds demonstration users or business records.
require('dotenv').config();
const bcrypt=require('bcryptjs');
const db=require('../config/db');
async function bootstrap(){
  if(process.env.NODE_ENV!=='production')throw Error('Bootstrap is restricted to production setup');
  const name=process.env.BOOTSTRAP_ADMIN_NAME,username=process.env.BOOTSTRAP_ADMIN_USERNAME,email=process.env.BOOTSTRAP_ADMIN_EMAIL,password=process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if(!name||!username||!email||!password||password.length<16||password.length>72)throw Error('Supply administrator name, username, email and a unique 16-72 character password through the environment');
  const hash=await bcrypt.hash(password,12),client=await db.getClient();
  try{
    await client.query('BEGIN');await client.query('LOCK TABLE "Users" IN EXCLUSIVE MODE');
    const existing=await client.query(`SELECT 1 FROM "Users" WHERE NOT ("Username"='director_admin' AND "Designation"='DirectorOfAdministration' AND "PasswordHash"='$2b$10$defaulthash' AND "IsActive"=FALSE) LIMIT 1`);
    if(existing.rows.length)throw Error('Existing users found; refusing to create or replace an administrator');
    if(!(await client.query('SELECT 1 FROM "Role" WHERE "RoleName"=\'SoRAdmin\' AND "IsActive"=TRUE')).rows.length)throw Error('Apply schema migrations before bootstrap');
    await client.query('INSERT INTO "Users" ("Username","Name","Email","PasswordHash","Designation","IsActive") VALUES ($1,$2,$3,$4,\'SoRAdmin\',TRUE)',[username,name,email,hash]);
    await client.query('COMMIT');console.log('Initial administrator created. No role grants or business records were seeded.');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
bootstrap().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.pool.end());
