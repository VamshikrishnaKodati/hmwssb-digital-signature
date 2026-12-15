const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const db = require('../config/db');

const NOTICE = 'Unofficial training portal - not a government procurement service';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const uuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value));
const has = (user, permission) => user.Permissions?.includes(permission);
const cookie = token => `wms_lab_session=${token}; HttpOnly; SameSite=Strict; Path=/api/contractor; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

async function enabled(req, res, next) {
  if(process.env.NODE_ENV==='production')return res.status(503).json({error:'Production contractor registration, review and external bidding are not enabled'});
  if (process.env.PROCUREMENT_LAB_ENABLED !== 'true') return res.status(503).json({ error: 'Procurement Lab is disabled on this WMS service' });
  try {
    const result = await db.query('SELECT current_database() AS name, "Mode" FROM "PracticeEnvironment" WHERE "ID"=1');
    if (!/^hmwssb_procurement_lab(?:_test_\d+)?$/.test(result.rows[0]?.name || '') || result.rows[0]?.Mode !== 'SYNTHETIC_ONLY')
      return res.status(503).json({ error: 'A separate synthetic-only practice database is required' });
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    next();
  } catch (_) { res.status(503).json({ error: 'Practice environment is unavailable' }); }
}

function origin(req, res, next) {
  const allowed = (process.env.PROCUREMENT_LAB_ORIGINS || 'http://localhost:5176').split(',');
  if (req.headers.origin && !allowed.includes(req.headers.origin)) return res.status(403).json({ error: 'Untrusted practice origin' });
  next();
}

const attempts = new Map();
function limit(req, res, next) {
  const key = `${req.ip}:${req.path}`; const now = Date.now();
  if (attempts.size > 5000) for (const [k,v] of attempts) if (v.until < now) attempts.delete(k);
  const item = attempts.get(key);
  if (!item || item.until < now) attempts.set(key,{count:1,until:now+900000});
  else if (++item.count > 30) return res.status(429).json({ error:'Too many attempts. Try again in 15 minutes.' });
  next();
}

async function account(req, res, next) {
  try {
    const token = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('wms_lab_session='))?.slice(16);
    if (!token || !/^lab_[a-f0-9]{64}$/.test(token)) return res.status(401).json({ error:'Contractor sign-in required' });
    const row = (await db.query(`SELECT a.*,s."CsrfHash" FROM "PracticeSession" s JOIN "PracticeAccount" a ON a."AccountID"=s."AccountID"
      WHERE s."TokenHash"=$1 AND s."ExpiresAt">clock_timestamp() AND a."IsActive"=TRUE`,[hash(token)])).rows[0];
    if (!row) return res.status(401).json({ error:'Contractor session expired or disabled' });
    if (!['GET','HEAD'].includes(req.method) && hash(String(req.headers['x-lab-csrf'] || '')) !== row.CsrfHash)
      return res.status(403).json({ error:'Invalid contractor request token' });
    req.contractor=row; req.labTokenHash=hash(token); next();
  } catch (error) { next(error); }
}

async function transaction(action) {
  const client = await db.getClient();
  try { await client.query('BEGIN'); const value=await action(client); await client.query('COMMIT'); return value; }
  catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}
async function audit(client, kind, actor, action, entity, details={}) {
  await client.query('INSERT INTO "PracticeAudit" ("ActorKind","ActorID","Action","EntityID","Details") VALUES ($1,$2,$3,$4,$5)',[kind,String(actor),action,String(entity),JSON.stringify(details)]);
}
async function publication(client, id, lock=false) {
  if (!uuid(id)) fail(404,'Practice tender not found');
  const row=(await client.query(`SELECT p.*,t."Status",t."CurrentOwner",t."EvaluationAuthorityID",t."EstimateID" FROM "PracticePublication" p
    JOIN "Tender" t ON t."TenderID"=p."TenderID" AND t."ProcurementChannel"='PRACTICE'
    WHERE p."PublicationID"=$1${lock ? ' FOR UPDATE OF t,p' : ''}`,[id])).rows[0];
  if (!row) fail(404,'Practice tender not found');
  return row;
}
async function reviewerScope(user, region, client=db) {
  return has(user,'contractor.review') && user.Designation==='TenderOfficer' && (await client.query('SELECT 1 FROM "PracticeReviewerScope" WHERE "UserID"=$1 AND "RegionID"=$2',[user.UserID,region])).rows.length>0;
}
function summary(a) { return { accountId:a.AccountID,email:a.Email,companyName:a.CompanyName,organizationId:a.RegionID,emailVerified:Boolean(a.VerifiedAt),decision:a.Decision,version:a.Version,active:a.IsActive }; }
function receipt(s) { return {receiptId:s.ReceiptID,submissionId:s.SubmissionID,publicationId:s.PublicationID,publicationVersion:s.Version,acceptedAt:s.AcceptedAt,manifest:s.Manifest,trainingNotice:NOTICE}; }
function testMail(email, token) {
  const dir=process.env.PROCUREMENT_LAB_MAILBOX;
  if (!dir) fail(503,'Local test mailbox is not configured');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  fs.writeFileSync(path.join(dir,`${crypto.randomUUID()}.json`),JSON.stringify({to:email,url:`${process.env.PROCUREMENT_LAB_PUBLIC_URL || 'http://localhost:5176'}/procurement-lab/verify?token=${token}`,purpose:'Practice email verification'}),{mode:0o600});
}
function wrap(fn) { return async(req,res,next)=>{try {await fn(req,res);}catch(error){if(error.status)res.status(error.status).json({error:error.message});else if(error.code==='23505')res.status(409).json({error:'A conflicting practice record already exists'});else next(error);}}; }

module.exports={db,NOTICE,hash,fail,uuid,has,cookie,enabled,origin,limit,account,transaction,audit,publication,reviewerScope,summary,receipt,testMail,wrap};
