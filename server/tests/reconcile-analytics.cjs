const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const db = require('../config/db');
const analytics = require('../controllers/analyticsController');

async function invoke(handler, user, query = {}) {
  let body;
  const res = { statusCode:200, setHeader() {}, status(code) { this.statusCode=code;return this; }, json(value) { body=value; }, send(value) { body=value; } };
  await handler({ user,query }, res, error => { throw error; });
  assert.equal(res.statusCode,200);
  return body;
}

(async()=>{
  const user=(await db.query('SELECT "UserID","Designation","IsActive" FROM "Users" WHERE "Designation"=\'Administrator\' AND "IsActive" IS NOT FALSE LIMIT 1')).rows[0];
  assert.ok(user);
  user.Permissions=(await db.query('SELECT p."PermissionKey" FROM "Role" r JOIN "RolePermission" rp USING("RoleID") JOIN "Permission" p USING("PermissionID") WHERE r."RoleName"=$1 AND r."IsActive"',[user.Designation])).rows.map(row=>row.PermissionKey);
  assert.ok(user.Permissions.includes('reports.view'));
  const started=performance.now();
  const summary=await invoke(analytics.summary,user);
  const elapsed=performance.now()-started;
  const truth=(await db.query(`SELECT COUNT(*)::int total,COUNT(*) FILTER(WHERE "Status" IN ('Submitted','DGM_Approved','GM_Recommended','CGM_Submitted','DOP_Approved','ED_Approved'))::int pending,COUNT(*) FILTER(WHERE "Status"='Reverted')::int reverted FROM "EstimateHeader"`)).rows[0];
  const totalValue=(await db.query('SELECT SUM("GrandTotal") AS value FROM "Abstract"')).rows[0].value || '0';
  assert.equal(summary.kpis.total,truth.total);
  assert.equal(summary.kpis.pending,truth.pending);
  assert.equal(summary.kpis.reverted,truth.reverted);
  assert.equal(Number(summary.kpis.totalValue),Number(totalValue));
  assert.equal(summary.statuses.reduce((n,row)=>n+row.count,0),truth.total);
  assert.equal(summary.monthly.reduce((n,row)=>n+row.count,0),truth.total);
  const drills=[];
  for(const [metric,expected] of [['total',summary.kpis.total],['pending',summary.kpis.pending],['historical-approved',summary.kpis.historicallyApproved],['reverted',summary.kpis.reverted],['overdue',summary.kpis.overdue]]){
    const records=await invoke(analytics.records,user,{metric});
    assert.equal(records.total,expected);drills.push({metric,expected,actual:records.total});
  }
  const advancedStates=Object.fromEntries(Object.entries(summary.modules).map(([key,value])=>[key,value.state]));
  const orphanAbstracts=Number((await db.query('SELECT COUNT(*) AS count FROM "Abstract" a LEFT JOIN "EstimateHeader" e ON e."EstimateID"=a."EstimateID" WHERE e."EstimateID" IS NULL')).rows[0].count);
  const testRecords=Number((await db.query('SELECT COUNT(*) AS count FROM "EstimateHeader" WHERE "WorkID" LIKE \'REPORT-SEC-%\'')).rows[0].count);
  assert.equal(orphanAbstracts,0);assert.equal(testRecords,0);
  const evidence={ asOf:summary.asOf,source:'Current local PostgreSQL database; no writes',permissionRole:user.Designation,counts:summary.kpis,totalValue,approvedValueCoverage:summary.kpis.approvedValueCoverage,monthly:summary.monthly,statuses:summary.statuses,coverage:summary.coverage,drills,advancedStates,orphanAbstracts,testRecords,summaryDurationMs:Number(elapsed.toFixed(2)),loadTested:false };
  const output=path.resolve(__dirname,'../../artifacts/reports-analytics/reconciliation.json');
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(evidence,null,2));
  console.log(JSON.stringify(evidence));
})().catch(error=>{console.error(error.message);process.exitCode=1}).finally(()=>db.pool.end());
