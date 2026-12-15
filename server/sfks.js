const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/hmwssb' });
c.connect().then(async () => {
  const cols = await c.query(`
    select table_name, column_name from information_schema.columns
    where table_schema='public' and column_name in ('EstimateID','EstimateName','ToEstimateID','FromEstimateID','EstimateRef') order by table_name`);
  console.table(cols.rows);
  const fks = await c.query(`
    select conrelid::regclass as tbl, a.attname as col, confrelid::regclass as reftbl
    from pg_constraint con
    join lateral unnest(con.conkey) with ordinality k(attnum, ord) on true
    join lateral unnest(con.confkey) with ordinality fk(attnum, ord) on true
    join pg_attribute a on a.attnum=k.attnum and a.attrelid=con.conrelid
    where con.contype='f' and con.confrelid='EstimateHeader'::regclass`);
  console.table(fks.rows);
  await c.end();
}).catch(e => { console.error(e.message); process.exit(1); });