const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const enabled = /^hmwssb_procurement_lab_test_\d+$/.test(process.env.HMWSSB_ISOLATED_TEST_DB || '');

describe('Practice-only mandatory contract sequence', { skip: !enabled }, () => {
  const db = require('../config/db');
  const jwt = require('jsonwebtoken');
  const app = require('../app');
  const { createFixture } = require('./practice-contract-fixtures.cjs');
  let server, base, fixture, grants;
  const token = actor => jwt.sign({ UserID: actor.UserID, Designation: actor.Designation }, process.env.JWT_SECRET, { expiresIn:'10m' });
  async function request(path, actor, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + path, { method, headers:{ Authorization:'Bearer '+token(actor),'Content-Type':'application/json' }, ...(body ? {body:JSON.stringify(body)} : {}) });
    const json = await response.json();
    return { status:response.status, data:json.data, error:json.error?.message };
  }
  const act = (f, action, actor = f.director, extra = {}) => request(`/api/lab/tenders/${f.id}/actions/${action}`, actor, {reference:'UNOFFICIAL-TEST-'+action,...extra});
  const events = async f => (await db.query('SELECT * FROM "PracticeContractEvent" WHERE "PublicationID"=$1 ORDER BY "OccurredAt"',[f.id])).rows;
  before(async () => {
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening',resolve));
    base = 'http://127.0.0.1:'+server.address().port;
    grants = (await db.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows;
    fixture = await createFixture();
  });
  after(async () => {
    assert.deepEqual((await db.query('SELECT * FROM "RolePermission" ORDER BY "RoleID","PermissionID"')).rows,grants,'No existing role grants change');
    server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await db.pool.end();
  });
  it('rejects all skipped stages before award without creating evidence', async () => {
    for (const action of ['loa','work-order','agreement','assign-engineer']) assert.equal((await act(fixture,action)).status,409,action);
    assert.equal((await act(fixture,'commence',fixture.engineer)).status,409);
    assert.equal((await events(fixture)).length,0);
  });
  it('rejects an unqualified role for every issuance action', async () => {
    for (const action of ['award','loa','work-order','agreement','assign-engineer']) assert.equal((await act(fixture,action,fixture.officer)).status,403,action);
  });
  it('requires persisted L1 and mandatory document references', async () => {
    const f = await createFixture();
    await db.query('UPDATE "Tender" SET "Status"=\'FinancialEvaluation\' WHERE "TenderID"=$1',[f.tender]);
    assert.equal((await act(f,'award')).status,409);
    assert.equal((await act(fixture,'award',fixture.director,{reference:''})).status,400);
    assert.equal((await events(f)).length,0);
  });
  it('serializes duplicate award requests and records actor/time/reference once', async () => {
    const results = await Promise.all([act(fixture,'award'),act(fixture,'award')]);
    assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
    const rows = await events(fixture); assert.equal(rows.length,1); assert.equal(rows[0].ActorID,fixture.director.UserID);
    assert.equal(rows[0].Reference,'UNOFFICIAL-TEST-award'); assert.ok(rows[0].OccurredAt instanceof Date); assert.equal(rows[0].Sha256.length,64);
  });
  it('requires LOA before work order and work order before agreement', async () => {
    assert.equal((await act(fixture,'work-order')).status,409);
    assert.equal((await act(fixture,'agreement')).status,409);
    assert.equal((await act(fixture,'loa')).status,200);
    assert.equal((await act(fixture,'agreement')).status,409);
    const concurrent = await Promise.all([act(fixture,'work-order'),act(fixture,'work-order')]);
    assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
    assert.equal((await act(fixture,'commence',fixture.engineer)).status,409);
    const est = (await db.query('SELECT "Status" FROM "EstimateHeader" WHERE "EstimateID"=$1',[fixture.estimate])).rows[0];
    assert.equal(est.Status,'TSApproved','Work order never starts physical work');
  });
  it('blocks every legacy issuance/start route and practice agency edits', async () => {
    for (const action of ['select-agency','start-work','create-award','issue-work-order','record-agreement']) {
      const result = await request(`/api/workflow/${fixture.estimate}/${action}`,fixture.director,{}); assert.equal(result.status,409,action);
    }
    assert.equal((await request(`/api/loa/tender/${fixture.tender}/generate`,fixture.director,{})).status,409);
    assert.equal((await request(`/api/tender/${fixture.tender}`,fixture.director)).status,409);
    const agency = (await db.query('SELECT "AgencyID" FROM "Agency" WHERE "TenderID"=$1',[fixture.tender])).rows[0];
    assert.equal((await request(`/api/agency/${agency.AgencyID}`,fixture.director,{StartDate:'2026-12-07'},'PUT')).status,409);
  });
  it('prevents SQL-level bypass of the practice state and ledger', async () => {
    await assert.rejects(db.query('UPDATE "Tender" SET "AgreementExecutedAt"=clock_timestamp() WHERE "TenderID"=$1',[fixture.tender]),{code:'23514'});
    await assert.rejects(db.query('UPDATE "EstimateHeader" SET "Status"=\'WorkStarted\' WHERE "EstimateID"=$1',[fixture.estimate]),{code:'23514'});
    await assert.rejects(db.query('DELETE FROM "PracticeContractEvent" WHERE "PublicationID"=$1',[fixture.id]),{code:'23514'});
    await assert.rejects(db.query(`INSERT INTO "WorkProgress" ("EstimateID","Stage","Percentage") VALUES ($1,'Synthetic test',25)`,[fixture.estimate]),{code:'23514'});
  });
  it('requires agreement and active Site Engineer assignment before commencement', async () => {
    assert.equal((await act(fixture,'assign-engineer',fixture.director,{engineerId:fixture.engineer.UserID})).status,409);
    assert.equal((await act(fixture,'agreement')).status,200);
    assert.equal((await act(fixture,'commence',fixture.engineer)).status,409);
    assert.equal((await act(fixture,'assign-engineer',fixture.director,{engineerId:fixture.director.UserID})).status,400);
    assert.equal((await act(fixture,'assign-engineer',fixture.director,{engineerId:fixture.engineer.UserID})).status,200);
    assert.equal((await request('/api/progress',fixture.engineer,{EstimateID:fixture.estimate,Stage:'Synthetic test',Percentage:25})).status,409);
    assert.equal((await request('/api/measurement',fixture.engineer,{EstimateID:fixture.estimate,Description:'Synthetic test',CurrentQty:1})).status,409);
    const other=(await db.query(`INSERT INTO "Users" ("Username","PasswordHash","Name","Designation") VALUES ($1,'not-a-login-hash','Fictional unassigned engineer','SiteEngineer') RETURNING "UserID","Designation"`,['lab-unassigned-'+fixture.id])).rows[0];
    assert.equal((await act(fixture,'commence',other)).status,403);
    await db.query('UPDATE "Users" SET "IsActive"=FALSE WHERE "UserID"=$1',[fixture.engineer.UserID]);
    try { assert.equal((await act(fixture,'commence',fixture.engineer)).status,403); }
    finally { await db.query('UPDATE "Users" SET "IsActive"=TRUE WHERE "UserID"=$1',[fixture.engineer.UserID]); }
    assert.equal((await act(fixture,'commence',fixture.director)).status,403);
    const concurrent = await Promise.all([act(fixture,'commence',fixture.engineer),act(fixture,'commence',fixture.engineer)]);
    assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
    assert.deepEqual((await events(fixture)).map(e=>e.Stage),['AWARD','LOA','WORK_ORDER','AGREEMENT','ASSIGN_ENGINEER','COMMENCE']);
    assert.equal((await db.query('SELECT "Status" FROM "EstimateHeader" WHERE "EstimateID"=$1',[fixture.estimate])).rows[0].Status,'WorkStarted');
  });
  it('returns truthful completed/current/pending/blocked stages and permission explanations', async () => {
    const f = await createFixture();
    let result = await request(`/api/lab/tenders/${f.id}`,f.director);
    assert.equal(result.status,200); assert.equal(result.data.timeline[1].available,true);
    assert.equal(result.data.timeline[3].available,false); assert.match(result.data.timeline[3].reason,/LOA Issued/);
    result = await request(`/api/lab/tenders/${f.id}`,f.officer);
    assert.equal(result.data.timeline[1].available,false); assert.match(result.data.timeline[1].reason,/Director/);
  });
  it('rejects all other existing roles at award without expanding any permission', async () => {
    const f=await createFixture();
    for(const actor of f.users.filter(u=>u.Designation!=='DirectorOfAdministration')) {
      assert.equal((await act(f,'award',actor)).status,403,actor.Designation);
    }
    assert.equal((await events(f)).length,0);
  });
  it('checks active account and current grants after waiting for the publication lock', async () => {
    const f=await createFixture(),lock=await db.getClient();
    await lock.query('BEGIN');
    await lock.query('SELECT 1 FROM "Tender" WHERE "TenderID"=$1 FOR UPDATE',[f.tender]);
    const pending=act(f,'award');
    // Wait until the action is blocked on the tender, then revoke the account.
    for(let i=0;i<100;i++) {
      const waits=await db.query(`SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE '%FOR UPDATE OF t,p%'`);
      if(waits.rows.length)break;
      if(i===99)throw new Error('Action did not reach transaction lock');
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    await db.query('UPDATE "Users" SET "IsActive"=FALSE WHERE "UserID"=$1',[f.director.UserID]);
    try {
      await lock.query('COMMIT');
      assert.equal((await pending).status,403);
      assert.equal((await events(f)).length,0);
    } finally {
      await lock.query('ROLLBACK');lock.release();
      await db.query('UPDATE "Users" SET "IsActive"=TRUE WHERE "UserID"=$1',[f.director.UserID]);
    }
  });
  it('retains issued immutable references in downloadable unofficial PDF records', async () => {
    const response = await fetch(`${base}/api/lab/tenders/${fixture.id}/contracts/WORK_ORDER/pdf`,{headers:{Authorization:'Bearer '+token(fixture.director)}});
    assert.equal(response.status,200); assert.match(response.headers.get('content-disposition'),/LAB-WORK_ORDER/);
    const bytes = Buffer.from(await response.arrayBuffer()); assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM "PracticeAudit" WHERE "EntityID"=$1',[fixture.id])).rows[0].n,6);
  });
});
