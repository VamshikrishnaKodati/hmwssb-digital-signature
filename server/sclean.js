const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
c.connect().then(async () => {
  await c.query('begin');
  try {
    const ids = (await c.query(`
      select "EstimateID" from "EstimateHeader"
      where "NameOfWork"='MB CRUD Test' or "NameOfWork" like 'Exec Chain %'`)).rows.map(r => r.EstimateID);
    for (const t of ['Abstract', 'MeasurementBook', 'EstimateDetails', 'EstimateHeader']) {
      const r = await c.query(`delete from "${t}" where "EstimateID" = any($1)`, [ids]);
      console.log(`${t}: deleted ${r.rowCount}`);
    }
    await c.query('commit');
    const left = await c.query(`select count(*)::int as c from "EstimateHeader" where "NameOfWork"='MB CRUD Test' or "NameOfWork" like 'Exec Chain %'`);
    console.log('remaining test estimates:', left.rows[0].c);
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
  await c.end();
}).catch(e => { console.error(e.message); process.exit(1); });