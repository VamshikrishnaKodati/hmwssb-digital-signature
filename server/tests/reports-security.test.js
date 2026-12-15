const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const express = require('express');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function load(file, mocks) {
  const filename = path.resolve(__dirname, '..', file);
  const actualRequire = createRequire(filename);
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    module, exports: module.exports, require: name => Object.hasOwn(mocks, name) ? mocks[name] : actualRequire(name),
    process, console, Buffer, __dirname: path.dirname(filename), setTimeout, clearTimeout,
  }, { filename });
  return module.exports;
}
const response = () => ({
  statusCode: 200, headers: {},
  status(value) { this.statusCode = value; return this; },
  setHeader(key, value) { this.headers[key] = value; },
  json(value) { this.body = value; return this; },
  send(value) { this.body = value; return this; },
});
const nextError = error => { throw error; };
const handlers = {
  'estimate-register': 'estimateRegister', pending: 'pendingEstimates', approved: 'approvedEstimates',
  tender: 'tenderReport', agency: 'agencyReport', 'work-progress': 'workProgressReport',
  billing: 'billingReport', 'estimate-movement': 'estimateMovementReport',
};

test('report/export permission checks fail closed for missing, disabled and unavailable accounts', async t => {
  for (const [name, rows, failure] of [
    ['missing account', []], ['disabled account', [{ Allowed: true, IsActive: false }]],
    ['missing grant', [{ Allowed: false, IsActive: true }]], ['database failure', [], true],
  ]) await t.test(name, async () => {
    const access = load('middleware/reportAccess.js', { '../config/db': { query: async () => {
      if (failure) throw new Error('Synthetic database outage');
      return { rows };
    } } });
    const res = response();
    let reached = false;
    let error;
    await access.requireCurrentPermission('reports.view')({ user: { UserID: 1 } }, res, e => { if (e) error = e; else reached = true; });
    assert.equal(reached, false);
    if (failure) { assert.equal(res.statusCode, 503); assert.equal(error, undefined); } else assert.equal(res.statusCode, 403);
  });
  await t.test('revoked permission is re-read on the next request', async () => {
    let allowed = true;
    const access = load('middleware/reportAccess.js', { '../config/db': { query: async () => ({ rows: [{ UserID: 1, Designation: 'Administrator', IsActive: true, RoleActive:true, Allowed: allowed }] }) } });
    const middleware = access.requireCurrentPermission('reports.view');
    let reached = false;
    await middleware({ user: { UserID: 1 } }, response(), () => { reached = true; });
    assert.equal(reached, true);
    allowed = false;
    const denied = response();
    await middleware({ user: { UserID: 1 } }, denied, () => assert.fail('Revoked access must not reach reports'));
    assert.equal(denied.statusCode, 403);
  });
});

test('report/export security against PostgreSQL (fixtures rolled back; no grants changed)', {
  skip: process.env.NODE_ENV === 'production',
}, async t => {
  const db = require('../config/db');
  const client = await db.pool.connect();
  let server;
  const queries = [];
  const tx = { query: (sql, params) => { queries.push(sql); return client.query(sql, params); } };
  const permissionSnapshot = async () => JSON.stringify((await client.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows);
  let originalGrants;
  try {
    await client.query('BEGIN');
    originalGrants = await permissionSnapshot();
    const scope = load('services/locationScope.js', { '../config/db': tx });
    const filters = load('utils/reportFilters.js', { '../services/locationScope': scope });
    const reports = load('controllers/reportController.js', { '../config/db': tx, '../utils/reportFilters': filters });
    const access = load('middleware/reportAccess.js', { '../config/db': tx });
    const users = (await client.query('SELECT DISTINCT ON ("Designation") "UserID","Designation","IsActive" FROM "Users" WHERE "IsActive" IS NOT FALSE ORDER BY "Designation","UserID"')).rows;
    const manager = users.find(u => u.Designation === 'Manager');
    const admin = users.find(u => u.Designation === 'Administrator');
    assert.ok(manager && admin, 'Local test accounts must exist');
    const circles = await scope.getAccessibleCircleIds(manager);
    assert.ok(circles.length, 'Manager needs an assigned circle for scope verification');
    const outside = (await client.query('SELECT "CircleID" FROM "Circles" WHERE NOT ("CircleID" = ANY($1::int[])) ORDER BY "CircleID" LIMIT 1', [circles])).rows[0].CircleID;

    // Explicit fixture IDs avoid advancing identity sequences. Synthetic records
    // are visible only inside this transaction and never enter the running app.
    const ids = Array.from({ length: 6 }, (_, i) => 1000000000 + process.pid * 10 + i);
    await client.query('INSERT INTO "Regions" ("RegionID","Name") VALUES ($1,\'Transactional report fixture organization\')',[ids[0]]);
    const fixtureQuery={regionId:String(ids[0])};
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      await client.query(`INSERT INTO "EstimateHeader" ("EstimateID","WorkID","NameOfWork","Status","CreatedBy","CurrentOwner","CircleID","FinancialYear","CreatedDate","RegionID") VALUES ($1,$2,$7,$5,$3,$3,$4,'2026-27',COALESCE($6::timestamp,now()),$8)`, [id, `REPORT-SEC-${process.pid}-${i}`, i % 3 === 2 ? manager.UserID : admin.UserID, i % 3 === 0 ? circles[0] : outside, i < 3 ? 'Submitted' : 'Signed', i === 0 ? '2026-03-31 23:59:59.999999' : i === 1 ? '2026-04-01 00:00:00' : null, i === 2 ? ' \t=1+1' : 'Security test only',ids[0]]);
      await client.query(`INSERT INTO "Abstract" ("EstimateID","CivilTotal","MaterialTotal","CostOfEstimate","GST","LSProvision","GrandTotal") VALUES ($1,10,0,10,0,0,10)`, [id]);
      await client.query(`INSERT INTO "Tender" ("TenderID","EstimateID","TenderNo","Status") VALUES ($1,$1,$2,'TenderDraft')`, [id, `REPORT-SEC-${process.pid}-${i}`]);
      await client.query(`INSERT INTO "Agency" ("AgencyID","EstimateID","TenderID","AgencyName") VALUES ($1,$1,$1,'Security test only')`, [id]);
      await client.query(`INSERT INTO "WorkProgress" ("ProgressID","EstimateID","Percentage","Date") VALUES ($1,$1,25,CURRENT_DATE)`, [id]);
      await client.query(`INSERT INTO "Billing" ("BillID","EstimateID","BillType","BillAmount","NetAmount","Status") VALUES ($1,$1,'RA',10,10,'Draft')`, [id]);
      await client.query(`INSERT INTO "Workflow" ("WorkflowID","EstimateID","FromUserID","ToUserID","Action","Version") VALUES ($1,$1,$2,$2,'Submit',1)`, [id, admin.UserID]);
    }

    const app = express();
    // Test-only identity injection isolates authorization from JWT cryptography.
    // The real middleware still resolves the current account and grants in SQL.
    const auth = { authenticate(req, res, next) {
      const id = Number(req.headers['x-test-user']);
      if (!id) return res.status(401).json({ error: 'Unauthenticated test request' });
      req.user = { UserID: id, Designation: 'Administrator' }; // deliberately stale claim
      next();
    } };
    const nestedClient = { release() {}, query: (sql, params) => sql.startsWith('BEGIN') ? client.query('SAVEPOINT analytics_snapshot') : sql === 'COMMIT' ? client.query('RELEASE SAVEPOINT analytics_snapshot') : sql === 'ROLLBACK' ? client.query('ROLLBACK TO SAVEPOINT analytics_snapshot') : tx.query(sql, params) };
    const analytics = load('controllers/analyticsController.js', { '../config/db': { ...tx, pool: { connect: async () => nestedClient } }, '../utils/reportFilters': filters });
    app.use('/reports', load('routes/reports.js', { '../middleware/auth': auth, '../middleware/reportAccess': access, '../controllers/reportController': reports, '../controllers/analyticsController': analytics }));
    const exportController = load('controllers/exportController.js', { '../config/db': tx, '../services/locationScope': scope, '../utils/reportFilters': filters });
    app.use('/exports', load('routes/exports.js', { '../middleware/auth': auth, '../middleware/reportAccess': access, '../controllers/exportController': exportController }));
    app.use((error, req, res, next) => res.status(500).json({ error: error.message }));
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const request = (url, user) => fetch(base + url, { headers: user ? { 'x-test-user': String(user.UserID) } : {} });

    await t.test('all eight report routes and both export formats reject unauthenticated requests', async () => {
      for (const key of [...Object.keys(handlers), 'analytics', 'analytics/records', 'options']) assert.equal((await request(`/reports/${key}`)).status, 401);
      for (const format of ['pdf', 'excel']) assert.equal((await request(`/exports/1/${format}`)).status, 401);
    });
    await t.test('current database role grants override stale identity claims for every role', async () => {
      for (const user of users) {
        const expected = ['Administrator', 'SoRAdmin'].includes(user.Designation) ? 200 : 403;
        for (const key of [...Object.keys(handlers), 'analytics', 'analytics/records', 'options']) {
          const res = await request(`/reports/${key}`, user);
          assert.equal(res.status, expected, `${user.Designation}: ${key}`);
          assert.equal(res.headers.get('cache-control'), 'no-store');
        }
      }
    });
    await t.test('core counts, monthly/status totals and money reconcile to independent SQL', async () => {
      const result = await request('/reports/analytics', admin);
      const data = await result.json();
      assert.equal(result.status, 200);
      const truth = (await client.query(`SELECT COUNT(*)::int total,COUNT(*) FILTER(WHERE "Status" IN ('Submitted','DGM_Approved','GM_Recommended','CGM_Submitted','DOP_Approved','ED_Approved'))::int pending FROM "EstimateHeader"`)).rows[0];
      assert.equal(data.kpis.total, truth.total);
      assert.equal(data.kpis.pending, truth.pending);
      assert.equal(data.kpis.totalValue, (await client.query('SELECT SUM("GrandTotal") AS value FROM "Abstract"')).rows[0].value);
      assert.equal(data.monthly.reduce((sum, row) => sum + row.count, 0), truth.total);
      assert.equal(data.statuses.reduce((sum, row) => sum + row.count, 0), truth.total);
      assert.equal(data.bottlenecks.reduce((sum, row) => sum + row.count, 0), truth.pending);
      assert.equal(data.ageing.reduce((sum, row) => sum + row.count, 0), truth.pending);
      assert.equal(data.sla.reduce((sum, row) => sum + row.count, 0), truth.pending);
      for (const [metric, expected] of [['total', data.kpis.total], ['pending', data.kpis.pending], ['historical-approved', data.kpis.historicallyApproved], ['reverted', data.kpis.reverted], ['overdue', data.kpis.overdue]]) {
        const records = await (await request(`/reports/analytics/records?metric=${metric}`, admin)).json();
        assert.equal(records.total, expected, metric);
      }
      for (const row of data.monthly) assert.equal((await (await request(`/reports/analytics/records?metric=month&bucket=${row.label}`, admin)).json()).total, row.count);
      for (const row of data.movements) {
        for (const [metric, field] of [['submission-month', 'submissions'], ['approval-month', 'approvals']]) assert.equal((await (await request(`/reports/analytics/records?metric=${metric}&bucket=${row.label}`, admin)).json()).total, row[field]);
      }
    });
    await t.test('analytics, records and CSV share scope and creator-history exceptions under a simulated grant', async () => {
      const query = { circleId: String(outside) };
      const user = { ...manager, Permissions: ['reports.view','estimate.view'] };
      const expected = (await client.query('SELECT "EstimateID" FROM "EstimateHeader" WHERE "CreatedBy"=$1 AND "CircleID"=$2', [manager.UserID,outside])).rows.map(row=>row.EstimateID).sort();
      const summary = response(); await analytics.summary({user,query},summary,nextError);
      const records = response(); await analytics.records({user,query},records,nextError);
      assert.equal(summary.body.kpis.total,expected.length);
      assert.deepEqual(records.body.rows.map(row=>row.EstimateID).sort(),expected);
      const csv = response(); await analytics.records({user,query:{...query,format:'csv'}},csv,nextError);
      assert.match(csv.headers['Content-Type'],/text\/csv/);
      assert.ok(csv.body.includes("' \t=1+1"), 'Formula prefixes including leading whitespace must be escaped');
      assert.ok(!csv.body.includes(`"${ids[1]}"`), 'Other creators outside scope must not enter CSV');
      assert.equal(csv.body.split('\r\n').length, expected.length + 1);
    });
    await t.test('inclusive local end dates and financial-year midnight match SQL records', async () => {
      const march = await (await request('/reports/analytics/records?dateFrom=2026-03-31&dateTo=2026-03-31', admin)).json();
      assert.ok(march.rows.some(row => row.EstimateID === ids[0]));
      assert.ok(!march.rows.some(row => row.EstimateID === ids[1]));
      const april = await (await request('/reports/analytics/records?dateFrom=2026-04-01&dateTo=2026-04-01', admin)).json();
      assert.ok(april.rows.some(row => row.EstimateID === ids[1]));
      assert.ok(!april.rows.some(row => row.EstimateID === ids[0]));
      for (const query of ['dateFrom=2026-02-30', 'dateBasis=forged', 'circleId=1%20OR%20TRUE', 'page=0', 'pageSize=1000']) assert.equal((await request('/reports/analytics/records?' + query, admin)).status, 400);
    });
    await t.test('module restrictions expose no amounts; authorized empty modules stay empty without invented records', async () => {
      const limited = await (await request('/reports/analytics', users.find(u => u.Designation === 'SoRAdmin'))).json();
      for (const key of ['tender','agency','progress','billing','finance']) {
        assert.equal(limited.modules[key].state, 'unavailable');
        assert.equal(limited.modules[key].count, undefined);
      }
      const res = response();
      // Test-only permission fixture; no RolePermission rows are changed.
      await analytics.summary({ user: { ...admin, Permissions: ['work.progress','bill.create','finance.inward'] }, query: fixtureQuery }, res, nextError);
      assert.equal(res.body.modules.progress.portfolioPercentage, null);
      assert.equal(res.body.modules.billing.distribution.reduce((sum, row) => sum + Number(row.net), 0), 60);
      assert.equal(res.body.modules.finance.state, 'empty');
      assert.equal(res.body.modules.finance.payments.length, 0);
    });
    await t.test('multiple payments do not multiply bill values; paise and missing progress dates remain accurate', async () => {
      await client.query('SAVEPOINT advanced_fixture');
      try {
        await client.query('UPDATE "Billing" SET "ApprovedAmount"=10 WHERE "BillID"=$1', [ids[0]]);
        await client.query('INSERT INTO "BillingPayments" ("PaymentID","BillID","PaymentAmount","PaymentDate") VALUES ($1,$1,2.05,CURRENT_DATE),($2,$1,3.10,CURRENT_DATE)', [ids[0],ids[1]]);
        await client.query(`INSERT INTO "FinanceWorkflow" ("FinanceID","BillID","EstimateID","InwardNumber","Amount","Status","InwardDate","ApprovedDate","SlaStartedAt","SlaDueAt","SlaStatus") VALUES ($1,$1,$1,$2,10,'Approved',now()-INTERVAL '1 hour',now(),now(),now()+INTERVAL '1 hour','Normal')`, [ids[0], 'REPORT-SEC-'+process.pid]);
        await client.query('UPDATE "WorkProgress" SET "Date"=NULL WHERE "EstimateID"=ANY($1)', [ids]);
        const res = response();
        await analytics.summary({ user: { ...admin, Permissions: ['work.progress','bill.create','finance.inward'] }, query: fixtureQuery }, res, nextError);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.modules.finance.payments[0].amount, '5.15');
        assert.equal(Number(res.body.modules.finance.outstanding.amount), 4.85);
        assert.equal(res.body.modules.finance.outstanding.covered, 1);
        assert.equal(res.body.modules.billing.distribution.reduce((sum, row) => sum + Number(row.net), 0), 60);
        assert.equal(res.body.modules.progress.state, 'unavailable');
        assert.equal(res.body.modules.progress.latest.length, 0);
        assert.equal(res.body.modules.progress.coverage.entries, 6);
        assert.equal(res.body.modules.finance.processing.sampleCount, 1);
        assert.equal(res.body.modules.finance.processing.meanMinutes, 60);
        assert.equal(res.body.modules.finance.currentSla.tracked, 1, 'Finance stage timestamps must align with the timer even on a UTC host');
      } finally { await client.query('ROLLBACK TO SAVEPOINT advanced_fixture'); }
    });
    await t.test('each role needs its existing estimate.view grant for either document format', async () => {
      for (const user of users) {
        const allowed = (await client.query(`SELECT 1 FROM "Role" r JOIN "RolePermission" rp ON rp."RoleID"=r."RoleID" JOIN "Permission" p ON p."PermissionID"=rp."PermissionID" WHERE r."RoleName"=$1 AND r."IsActive" AND p."PermissionKey"='estimate.view'`, [user.Designation])).rows.length > 0;
        for (const format of ['pdf', 'excel']) assert.equal((await request(`/exports/0/${format}`, user)).status, allowed ? 400 : 403, `${user.Designation}: ${format}`);
      }
    });
    for (const [key, handler] of Object.entries(handlers)) await t.test(`${key}: scope and creator history survive forged filter parameters`, async () => {
      const res = response();
      await reports[handler]({ user: manager, query: { circleId: outside, createdBy: admin.UserID, scope: 'all' } }, res, nextError);
      const returned = res.body.filter(row => ids.includes(row.EstimateID)).map(row => row.EstimateID).sort();
      const expected = key === 'pending' ? [ids[2]] : key === 'approved' ? [ids[5]] : [ids[2], ids[5]];
      assert.deepEqual(returned, expected.sort());
    });
    await t.test('assigned-circle PDF and Excel exports work without reports.view', async () => {
      for (const format of ['pdf', 'excel']) assert.equal((await request(`/exports/${ids[0]}/${format}`, manager)).status, 200);
    });
    await t.test('all four geographic roles use active assignments; no assignment exposes only creator history', async () => {
      for (const role of ['Manager', 'DGM', 'GM', 'CGM']) {
        const user = users.find(u => u.Designation === role);
        assert.ok(user);
        const allowed = await scope.getAccessibleCircleIds(user);
        const expected = (await client.query('SELECT "EstimateID" FROM "EstimateHeader" WHERE "CircleID"=ANY($1::int[]) OR "CreatedBy"=$2', [allowed, user.UserID])).rows.map(r => r.EstimateID).sort();
        const res = response();
        await reports.estimateRegister({ user, query: {} }, res, nextError);
        assert.deepEqual(res.body.map(r => r.EstimateID).sort(), expected);
      }
      await client.query('UPDATE "ManagerCircleAssignment" SET "IsActive"=false WHERE "UserID"=$1', [manager.UserID]);
      const res = response();
      await reports.estimateRegister({ user: manager, query: {} }, res, nextError);
      assert.ok(res.body.some(r => r.EstimateID === ids[2]));
      assert.ok(res.body.every(r => r.CreatedBy === manager.UserID));
      // The test transaction is rolled back; no real assignment is changed.
    });
    await t.test('DOP remains board-wide at the scope layer but gains no report permission', async () => {
      const dop = users.find(u => u.Designation === 'DOP');
      const res = response();
      await reports.estimateRegister({ user: dop, query: {} }, res, nextError);
      const total = Number((await client.query('SELECT COUNT(*) AS n FROM "EstimateHeader"')).rows[0].n);
      assert.equal(res.body.length, total);
      assert.equal((await request('/reports/estimate-register', dop)).status, 403);
      for (const format of ['pdf', 'excel']) assert.equal((await request(`/exports/${ids[1]}/${format}`, dop)).status, 200);
    });
    await t.test('creator historical PDF and Excel access survives removal of location assignments', async () => {
      for (const format of ['pdf', 'excel']) assert.equal((await request(`/exports/${ids[2]}/${format}`, manager)).status, 200);
    });
    await t.test('parameterized report filters cannot expand authorized data', async () => {
      const res = response();
      await reports.estimateRegister({ user: manager, query: { status: "Submitted' OR TRUE --", dateFrom: '2000-01-01', dateTo: '2100-01-01' } }, res, nextError);
      assert.equal(res.statusCode, 400);
    });
    await t.test('out-of-scope exports load no child records or document generators', async () => {
      // Use an existing positive-ID estimate outside this manager's creator access.
      const other = (await client.query('SELECT "EstimateID" FROM "EstimateHeader" WHERE "EstimateID">0 AND "CreatedBy"<>$1 LIMIT 1', [manager.UserID])).rows[0];
      assert.ok(other);
      for (const format of ['pdf', 'excel']) {
        queries.length = 0;
        const res = await request(`/exports/${other.EstimateID}/${format}`, manager);
        assert.equal(res.status, 403);
        assert.ok(!queries.some(sql => /FROM "EstimateDetails"|FROM "Abstract"|FROM "Workflow"/.test(sql)));
      }
    });
    await t.test('disabled account and role change take effect without a new session', async () => {
      await client.query('SAVEPOINT access_changes');
      await client.query('UPDATE "Users" SET "IsActive"=false WHERE "UserID"=$1', [admin.UserID]);
      assert.equal((await request('/reports/estimate-register', admin)).status, 403);
      assert.equal((await request('/exports/1/pdf', admin)).status, 403);
      await client.query('ROLLBACK TO SAVEPOINT access_changes');
      await client.query('UPDATE "Users" SET "Designation"=\'Manager\' WHERE "UserID"=$1', [admin.UserID]);
      assert.equal((await request('/reports/estimate-register', admin)).status, 403);
      await client.query('ROLLBACK TO SAVEPOINT access_changes');
      assert.equal((await request('/reports/estimate-register', admin)).status, 200);
    });
    await t.test('malformed and missing export IDs are rejected without document loading', async () => {
      for (const format of ['pdf', 'excel']) {
        for (const id of ['abc', '0', '-1', '2147483648']) assert.equal((await request(`/exports/${id}/${format}`, admin)).status, 400);
        assert.equal((await request(`/exports/2147483647/${format}`, admin)).status, 404);
      }
    });
    await t.test('authorized PDF and Excel keep their existing formats and filename headers', async () => {
      const id = (await client.query('SELECT "EstimateID" FROM "EstimateHeader" WHERE "EstimateID">0 ORDER BY "EstimateID" LIMIT 1')).rows[0].EstimateID;
      for (const format of ['pdf', 'excel']) {
        const res = await request(`/exports/${id}/${format}`, admin);
        assert.equal(res.status, 200);
        assert.match(res.headers.get('content-disposition'), /attachment; filename=/);
        const bytes = Buffer.from(await res.arrayBuffer());
        assert.equal(bytes.subarray(0, format === 'pdf' ? 4 : 2).toString(), format === 'pdf' ? '%PDF' : 'PK');
      }
    });
    assert.equal(await permissionSnapshot(), originalGrants, 'No role permissions may be changed');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    try {
      await client.query('ROLLBACK');
      if (originalGrants) assert.equal(await permissionSnapshot(), originalGrants);
    } finally {
      client.release();
      await db.pool.end();
    }
  }
});
