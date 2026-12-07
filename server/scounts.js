const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
c.connect().then(async () => {
  const ids = await c.query(`select "EstimateID" from "EstimateHeader" where "NameOfWork"='MB CRUD Test' or "NameOfWork" like 'Exec Chain %'`);
  const idList = ids.rows.map(r => r.EstimateID);
  console.log('targets:', idList.join(','));
  const tbl = (await c.query(`
    select table_name from information_schema.columns
    where table_schema='public' and column_name='EstimateID'`)).rows.map(r => r.table_name);
  for (const t of tbl) {
    const r = await c.query(`select count(*)::int as n, min("EstimateID")::int as lo, max("EstimateID")::int as hi from "${t}" where "EstimateID" = any($1)`, [idList]);
    console.log(`${t}: ${r.rows[0].n} rows`);
  }
  const allFks = await c.query(`
    select conrelid::regclass::text as child, confrelid::regclass::text as parent
    from pg_constraint where contype='f' order by parent`);
  console.table(allFks.rows);
  await c.end();
}).catch(e => { console.error(e.message); process.exit(1); });